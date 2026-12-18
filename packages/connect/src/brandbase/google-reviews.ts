import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Account, PACK } from './accounts'
import { type GoogleApp, GoogleError, type GoogleReview } from './google'
import { codeOf, googleAccess } from './google-routes'
import { type DraftInput, freeDraft, HOLD_USD, type ReviewDrafter } from './review-drafts'

/**
 * The Google reviews job (docs/completions/google-reviews-plan.md, phase 2). Every 15 minutes it
 * reads the reviews of each location every brand links (one brand may link several outlets), newest change first, and stores the new and the changed
 * (`review.upsert`); it stops at the first page that holds a review stored unchanged, since every
 * older one is too. Then it asks for one AI draft for each new review with no reply.
 *
 * Quota: Google gives an approved project 300 requests a minute for each Business Profile API.
 * The job reads one location at a time, `gapMs` (1 second) between calls, at most 10 pages on a
 * location's first read and 3 after, so a run of 30 locations makes about 60 calls in about a minute.
 * A location Google answers with 429 or a server error waits 15 minutes, doubled each time, at
 * most 6 hours (`review.synced`); the 15-minute loop spreads the retries.
 *
 * It runs as one principal (`REVIEWS_AS`, else `META_WEBHOOK_AS`), so the pack's walls decide
 * whom it reaches. The log holds counts only: never a review's words, a name or a token.
 */
export const EVERY_MS = 15 * 60_000
const GAP_MS = 1_000
export const FIRST_PAGES = 10
export const LATER_PAGES = 3
/** Drafts a run asks for, at most. */
export const DRAFTS_PER_RUN = 10
/** A review whose draft failed waits this long before the job tries again. */
const RETRY_DRAFT_MS = 6 * 60 * 60_000

export interface ReviewsConfig {
  /** The principal the job runs as. */
  as: string
}

/** The job's settings, or undefined when it is off (`GOOGLE_REVIEWS=off`, or no principal). */
export function reviewsFromEnv(env: NodeJS.ProcessEnv = process.env): ReviewsConfig | undefined {
  if (env.GOOGLE_REVIEWS === 'off') return undefined
  const as = env.REVIEWS_AS || env.META_WEBHOOK_AS
  if (!as) {
    console.warn('google reviews: off, REVIEWS_AS (or META_WEBHOOK_AS) is not set')
    return undefined
  }
  return { as }
}

/** A row `account.google_list` answers: one per location a brand links. */
interface Linked {
  brand: string
  accountId: string
  tokens: string
  location: { account: string; id: string; title: string }
  syncedAt: string | null
  nextAt: string | null
  failures: number
}

/** What one run did, in counts. */
export interface ReviewsRun {
  brands: number
  /** The locations those brands link; one brand may link several. */
  locations: number
  read: number
  /** Brands put off by an earlier failure. */
  waiting: number
  added: number
  changed: number
  /** Reviews Google gave that the pack cannot keep (no stars). */
  skipped: number
  failed: number
  drafted: number
  /** What stopped some drafts in the run: a cap, or OpenRouter or the ledger down. */
  stopped: 'budget' | 'down' | null
}

export interface ReviewsOptions {
  sleep?: (ms: number) => Promise<void>
  gapMs?: number
}

export function reviewsJob(
  core: CoreDeps,
  google: GoogleApp,
  config: ReviewsConfig,
  drafter: ReviewDrafter | undefined,
  opts: ReviewsOptions = {},
) {
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const gapMs = opts.gapMs ?? GAP_MS
  const who = { authorization: undefined, as: config.as }
  const access = googleAccess(core, google)
  let running = false
  /** Reviews whose draft failed, with when they may be tried again. */
  const tried = new Map<string, number>()
  let called = false

  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as: config.as, internal: true, pack: PACK, op, input })

  /** Spaces Google calls `gapMs` apart. */
  async function paced<T>(fn: () => Promise<T>) {
    if (called) await sleep(gapMs)
    called = true
    return fn()
  }

  /** One location: its pages until a stored one, then how it ended. */
  async function readOne(row: Linked, counts: ReviewsRun) {
    // As `account.read` answers it: the job's principal reaches the brand.
    const account: Account = {
      accountId: row.accountId,
      username: '',
      tokens: row.tokens,
      details: { locations: [row.location] },
    }
    const base = { brand: row.brand, location: row.location.id }
    try {
      // The job runs as its own principal: `access` keeps a refresh through `account.retoken`.
      const token = await access(who, row.brand, account)
      let page: string | null = null
      let total: number | null = null
      let average: number | null = null
      const most = row.syncedAt ? LATER_PAGES : FIRST_PAGES
      for (let i = 0; i < most; i++) {
        const got = await paced(() => google.reviews(token, row.location, page))
        if (i === 0) {
          total = got.total
          average = got.average
        }
        counts.skipped += got.skipped
        const kept = got.reviews.length
          ? ((await move('review.upsert', {
              ...base,
              items: got.reviews satisfies GoogleReview[],
            })) as {
              new: boolean
            }[])
          : []
        for (const k of kept) {
          if (k.new) counts.added++
          else counts.changed++
        }
        // A review stored unchanged on this page: every older review is stored too. Not on a
        // first read, which may have stopped part way before: it goes on to its last page.
        if ((row.syncedAt && kept.length < got.reviews.length) || !got.next) break
        page = got.next
      }
      await move('review.synced', { ...base, ok: true, error: null, total, average })
      counts.read++
    } catch (err) {
      counts.failed++
      const code = codeOf(err)
      console.error(
        'google reviews: a location did not read',
        code,
        err instanceof GoogleError ? err.status : '',
      )
      await move('review.synced', {
        ...base,
        ok: false,
        error: code,
        total: null,
        average: null,
      }).catch((e: unknown) => console.error('google reviews: not recorded', (e as Error).message))
    }
  }

  async function drafts(counts: ReviewsRun) {
    if (!drafter) return
    const now = core.now().getTime()
    // Reviews whose draft failed a moment ago are left out, so they cannot fill the list.
    // A wait that is over is forgotten: the review is due again, or gone (a reply, a new location).
    for (const [key, until] of tried) if (until <= now) tried.delete(key)
    const skip = [...tried.keys()]
    const due = (await move('review.draft_due', {
      limit: 50,
      skip: skip.slice(0, 500),
    })) as (DraftInput & {
      brand: string
      id: string
    })[]
    let asked = 0
    /** The brands this run found at their share of the day's cap. */
    const spent = new Set<string>()
    let dayOver = false
    for (const d of due) {
      if (asked === DRAFTS_PER_RUN) break
      // A brand at its share, or every brand once the day is at its cap, gets only the drafts that
      // ask no model: a rating with no words that its guide has a template for.
      if ((dayOver || spent.has(d.brand)) && !freeDraft(d)) continue
      const key = `${d.brand}/${d.id}`
      if ((tried.get(key) ?? 0) > now) continue
      asked++
      const out = await drafter.write(d, d.brand, d.id)
      // A person's press is drafting this review now: it gets its draft from that.
      if (out === 'busy') continue
      // The day is down: no other ask can go. A brand at its share (or the day at its cap) leaves
      // the other brands their turn: a rating with no words drafted by its template costs nothing.
      if (out === 'down' || out === 'lost') {
        counts.stopped = 'down'
        break
      }
      if (out === 'budget') {
        counts.stopped = out
        spent.add(d.brand)
        const today = await drafter.spentToday()
        dayOver = today === null || today + HOLD_USD > drafter.dailyUsd
        continue
      }
      if (out === 'malformed' || out === 'unreached') {
        tried.set(key, now + RETRY_DRAFT_MS)
        continue
      }
      try {
        await move('review.draft_add', {
          brand: d.brand,
          id: d.id,
          text: out.text,
          cost: out.cost,
          template: out.template ?? null,
          free: out.free === true,
        })
        counts.drafted++
        tried.delete(key)
      } catch (err) {
        tried.set(key, now + RETRY_DRAFT_MS)
        console.error('google reviews: a draft was not kept', (err as Error).message)
      }
    }
  }

  async function run(): Promise<ReviewsRun> {
    const counts: ReviewsRun = {
      brands: 0,
      locations: 0,
      read: 0,
      waiting: 0,
      added: 0,
      changed: 0,
      skipped: 0,
      failed: 0,
      drafted: 0,
      stopped: null,
    }
    called = false
    const rows = (await move('account.google_list', {})) as Linked[]
    counts.brands = new Set(rows.map((r) => r.brand)).size
    counts.locations = rows.length
    const now = core.now().getTime()
    for (const row of rows) {
      if (row.nextAt && Date.parse(row.nextAt) > now) {
        counts.waiting++
        continue
      }
      await readOne(row, counts)
    }
    await drafts(counts).catch((err: unknown) =>
      console.error('google reviews: drafts failed', (err as Error).message),
    )
    return counts
  }

  return {
    /** How many reviews wait after a failed draft (for tests and the log). */
    get waits() {
      return tried.size
    },
    /** One run, unless one is on its way (then null). */
    async once(): Promise<ReviewsRun | null> {
      if (running) return null
      running = true
      try {
        const counts = await run()
        if (counts.brands > 0) console.info('google reviews:', JSON.stringify(counts))
        return counts
      } catch (err) {
        console.error('google reviews: the run failed', (err as Error).message)
        return null
      } finally {
        running = false
      }
    },
  }
}

/** The loop: a first run soon after the start, then one every 15 minutes. Answers a stop. */
export function startReviews(job: ReturnType<typeof reviewsJob>) {
  const first = setTimeout(() => void job.once(), 60_000)
  first.unref()
  const timer = setInterval(() => void job.once(), EVERY_MS)
  timer.unref()
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}
