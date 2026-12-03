import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Account, PACK } from './accounts'
import { GoogleError } from './google'
import { CalendarGone, type GoogleCalendarApp } from './google-calendar'
import { codeOf, googleAccess } from './google-routes'

/**
 * The Google Calendar job (docs/completions/google-calendar-plan.md). Every 15 minutes it reads each
 * picked calendar of each brand, one way, into the pack (`gcal.store`):
 *
 * - A full read (no sync token yet, or the last full read is a day old, so the window moves with
 *   the days): the window from 60 days back to 180 days ahead, at most `FULL_PAGES` pages of 250.
 *   Its last page gives the sync token; `gcal.synced` then removes every event it did not see.
 * - Else the changes since the sync token, at most `CHANGE_PAGES` pages; more than that, or 410
 *   GONE from Google, and the calendar is read in full at once.
 *
 * Quota: Google allows 600 requests a minute per user and 10,000 per project. The job reads one
 * calendar at a time, `gapMs` (250 ms) between calls. A calendar Google answers with a limit, a
 * server error or no answer waits 15 minutes, doubled each time, at most 6 hours; any other
 * failure waits 6 hours (`gcal.synced`), and a new sign-in clears the wait.
 *
 * It runs as one principal (`GCAL_AS`, else `REVIEWS_AS`, else `META_WEBHOOK_AS`), so the pack's
 * walls decide whom it reaches. The log holds counts and codes only: never an event's words, a
 * calendar's name or a token.
 */
export const EVERY_MS = 15 * 60_000
const GAP_MS = 250
export const FULL_PAGES = 20
export const CHANGE_PAGES = 10
/** A full read again after this long, so the window follows the days. */
export const FULL_EVERY_MS = 24 * 60 * 60_000

export interface CalendarConfig {
  /** The principal the job runs as. */
  as: string
}

/** The job's settings, or undefined when it is off (`GOOGLE_CALENDAR=off`, or no principal). */
export function calendarFromEnv(env: NodeJS.ProcessEnv = process.env): CalendarConfig | undefined {
  if (env.GOOGLE_CALENDAR === 'off') return undefined
  const as = env.GCAL_AS || env.REVIEWS_AS || env.META_WEBHOOK_AS
  if (!as) {
    console.warn('google calendar: off, GCAL_AS (or REVIEWS_AS, META_WEBHOOK_AS) is not set')
    return undefined
  }
  return { as }
}

/** A row `gcal.list` answers. */
interface Picked {
  brand: string
  calendar: string
  accountId: string
  tokens: string
  syncToken: string | null
  fullAt: string | null
  nextAt: string | null
  failures: number
}

/** What one run did, in counts. */
export interface CalendarRun {
  calendars: number
  read: number
  /** Calendars put off by an earlier failure. */
  waiting: number
  /** Full reads, and of those the ones after Google's 410 or too many changes. */
  full: number
  resets: number
  kept: number
  removed: number
  pruned: number
  /** Events Google gave that the pack cannot keep. */
  skipped: number
  failed: number
}

export interface CalendarOptions {
  sleep?: (ms: number) => Promise<void>
  gapMs?: number
}

/** A read with more pages than its cap: it stops, and nothing is pruned. */
class TooMany extends Error {
  readonly code = 'GCAL_TOO_MANY'
}

export function calendarJob(
  core: CoreDeps,
  gcal: GoogleCalendarApp,
  config: CalendarConfig,
  opts: CalendarOptions = {},
) {
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const gapMs = opts.gapMs ?? GAP_MS
  const who = { authorization: undefined, as: config.as }
  const access = googleAccess(core, gcal, 'gcal')
  let running = false
  let called = false

  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as: config.as, internal: true, pack: PACK, op, input })

  /** Spaces Google calls `gapMs` apart. */
  async function paced<T>(fn: () => Promise<T>) {
    if (called) await sleep(gapMs)
    called = true
    return fn()
  }

  /**
   * Every page of one read, each stored as it comes. The sync token at the end, or null when the
   * brand no longer reads the calendar.
   */
  async function pages(token: string, row: Picked, syncToken: string | null, counts: CalendarRun) {
    let page: string | null = null
    // One window for every page of a read: Google takes a page token with the query it gave it.
    const now = core.now().getTime()
    const most = syncToken ? CHANGE_PAGES : FULL_PAGES
    for (let i = 0; i < most; i++) {
      const got = await paced(() => gcal.events(token, row.calendar, { syncToken, page, now }))
      counts.skipped += got.skipped
      if (got.items.length > 0 || got.gone.length > 0) {
        const stored = (await move('gcal.store', {
          brand: row.brand,
          calendar: row.calendar,
          items: got.items,
          gone: got.gone,
        })) as { calendar: boolean; kept: number; removed: number }
        if (!stored.calendar) return { gone: true as const }
        counts.kept += stored.kept
        counts.removed += stored.removed
      }
      if (!got.next) return { syncToken: got.syncToken }
      page = got.next
    }
    throw new TooMany(`more than ${most} pages`)
  }

  async function readOne(row: Picked, counts: CalendarRun) {
    // As `account.read` answers it: the job's principal reaches the brand.
    const account: Account = {
      accountId: row.accountId,
      username: '',
      tokens: row.tokens,
      details: {},
    }
    const base = { brand: row.brand, calendar: row.calendar }
    let started = core.now().toISOString()
    let full =
      !row.syncToken ||
      !row.fullAt ||
      core.now().getTime() - Date.parse(row.fullAt) >= FULL_EVERY_MS
    try {
      const token = await access(who, row.brand, account)
      let out
      try {
        if (full) counts.full++
        out = await pages(token, row, full ? null : row.syncToken, counts)
      } catch (err) {
        // The token is gone, or the changes are too many to read: read in full, now.
        if (full || !(err instanceof CalendarGone || err instanceof TooMany)) throw err
        counts.resets++
        counts.full++
        full = true
        started = core.now().toISOString()
        out = await pages(token, row, null, counts)
      }
      if ('gone' in out) return
      const done = (await move('gcal.synced', {
        ...base,
        ok: true,
        error: null,
        syncToken: out.syncToken,
        full,
        started,
      })) as { pruned: number }[]
      counts.pruned += done[0]?.pruned ?? 0
      counts.read++
    } catch (err) {
      counts.failed++
      const code = err instanceof TooMany || err instanceof CalendarGone ? err.code : codeOf(err)
      console.error(
        'google calendar: a calendar did not read',
        code,
        err instanceof GoogleError ? err.status : '',
      )
      await move('gcal.synced', {
        ...base,
        ok: false,
        error: code,
        syncToken: null,
        full,
        started,
      }).catch((e: unknown) => console.error('google calendar: not recorded', (e as Error).message))
    }
  }

  async function run(): Promise<CalendarRun> {
    const counts: CalendarRun = {
      calendars: 0,
      read: 0,
      waiting: 0,
      full: 0,
      resets: 0,
      kept: 0,
      removed: 0,
      pruned: 0,
      skipped: 0,
      failed: 0,
    }
    called = false
    const rows = (await move('gcal.list', {})) as Picked[]
    counts.calendars = rows.length
    const now = core.now().getTime()
    for (const row of rows) {
      if (row.nextAt && Date.parse(row.nextAt) > now) {
        counts.waiting++
        continue
      }
      await readOne(row, counts)
    }
    return counts
  }

  return {
    /** One run, unless one is on its way (then null). */
    async once(): Promise<CalendarRun | null> {
      if (running) return null
      running = true
      try {
        const counts = await run()
        if (counts.calendars > 0) console.info('google calendar:', JSON.stringify(counts))
        return counts
      } catch (err) {
        console.error('google calendar: the run failed', (err as Error).message)
        return null
      } finally {
        running = false
      }
    },
  }
}

/** The loop: a first run soon after the start, then one every 15 minutes. Answers a stop. */
export function startCalendar(job: ReturnType<typeof calendarJob>) {
  const first = setTimeout(() => void job.once(), 90_000)
  first.unref()
  const timer = setInterval(() => void job.once(), EVERY_MS)
  timer.unref()
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}
