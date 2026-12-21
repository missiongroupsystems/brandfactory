import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { type Account, PACK } from './accounts'
import { type GoogleApp, GoogleError, type GoogleReview } from './google'
import { codeOf, googleAccess } from './google-routes'
import {
  type DraftInput,
  type DraftOutcome,
  freeDraft,
  HOLD_USD,
  type ReviewDrafter,
} from './review-drafts'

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
 * From pack 1.42.0 (docs/completions/review-google-link-phases-1-to-1.md) a location is also read
 * in full once more, as on its first read (at most 10 pages, not stopping at a review stored
 * unchanged), so each review it keeps gets its reviewer's photo; and once, the location's link on
 * Google is asked of Business Information (one call, its own quota). A location kept before 1.42.0
 * does both on its next run; after that a run is as before. That run reads at most 10 pages a
 * location, 1 second apart: 30 locations make at most 300 calls in about 5 minutes.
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
  /** Where its reviews open on Google ('' when Google gives none); null before it is asked. */
  link?: string | null
  /** When it was last read in full; null before (pack 1.42.0). */
  fullAt?: string | null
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

/** An internal move of the pack, as the job's principal. */
export type Move = (op: string, input: Record<string, unknown>) => Promise<unknown>

/** A review `review.draft_due` answers: what its draft is written from, with its brand and id. */
export type DueReview = DraftInput & { brand: string; id: string }

/**
 * The reviews due a first draft, newest first, less the ones named in `skip` (brand/id): from the
 * last 30 days, or of any age with `all` (the one-off run; pack 1.39.0).
 */
export const draftDue = (move: Move, skip: string[], all = false, limit = 50) =>
  move('review.draft_due', {
    limit,
    skip: skip.slice(0, 500),
    ...(all && { all: true }),
  }) as Promise<DueReview[]>

/**
 * What came of one review's draft: kept (`drafted`, or `free` for a template with no model), or
 * the drafter's own answer (`busy`, `down`, `budget`), or `failed` (no reply in the answer, a brand
 * the ledger does not reach, or a draft that was not kept).
 */
export type DraftStep = 'drafted' | 'free' | 'busy' | 'down' | 'budget' | 'failed'

/**
 * One review's draft: the drafter writes it (`write`: the job's drafter or a one-off run's) and
 * `review.draft_add` keeps it. The job and the one-off run (`review-drafts-now.ts`) share it.
 */
export async function draftOne(
  move: Move,
  write: (d: DraftInput, brand: string, id: string) => Promise<DraftOutcome>,
  d: DueReview,
): Promise<DraftStep> {
  const out = await write(d, d.brand, d.id)
  if (out === 'busy' || out === 'budget') return out
  if (out === 'down' || out === 'lost') return 'down'
  if (out === 'malformed' || out === 'unreached') return 'failed'
  try {
    await move('review.draft_add', {
      brand: d.brand,
      id: d.id,
      text: out.text,
      cost: out.cost,
      template: out.template ?? null,
      free: out.free === true,
    })
    return out.free === true ? 'free' : 'drafted'
  } catch (err) {
    console.error('google reviews: a draft was not kept', (err as Error).message)
    return 'failed'
  }
}

/**
 * A page of reviews as `review.upsert` takes them: with each reviewer's photo on pack 1.42.0 and
 * after (`newer`), without it before, whose schema refuses any key it does not name.
 */
export function itemsFor(
  reviews: GoogleReview[],
  newer: boolean,
): Array<Omit<GoogleReview, 'photo'>> {
  return newer ? reviews : reviews.map(({ photo: _photo, ...rest }) => rest)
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
    // A pack before 1.42.0 gives no `fullAt` and refuses a review's `photo` (and a link, a full read).
    const newer = row.fullAt !== undefined
    let link: string | undefined
    try {
      // The job runs as its own principal: `access` keeps a refresh through `account.retoken`.
      const token = await access(who, row.brand, account)
      if (row.link === null) link = await linkOne(token, row)
      let page: string | null = null
      let total: number | null = null
      let average: number | null = null
      // A first read, or a location not yet read in full (one kept before pack 1.42.0): every page
      // up to the first read's limit, so each review it keeps gets its photo. A pack before 1.42.0
      // gives no `fullAt`: then only a first read is full.
      const full = !row.syncedAt || row.fullAt === null
      const most = full ? FIRST_PAGES : LATER_PAGES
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
              items: itemsFor(got.reviews, newer),
            })) as {
              new: boolean
            }[])
          : []
        for (const k of kept) {
          if (k.new) counts.added++
          else counts.changed++
        }
        // A review stored unchanged on this page: every older review is stored too. Not on a
        // full read (a first read may have stopped part way before): it goes on to its last page.
        if ((!full && kept.length < got.reviews.length) || !got.next) break
        page = got.next
      }
      await move('review.synced', {
        ...base,
        ok: true,
        error: null,
        total,
        average,
        ...(link !== undefined && { link }),
        ...(newer && { full }),
      })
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
        // A link asked before the failure is kept, so it is not asked again.
        ...(link !== undefined && { link }),
      }).catch((e: unknown) => console.error('google reviews: not recorded', (e as Error).message))
    }
  }

  /**
   * The location's link on Google, asked once. A location Google does not find (404) keeps ''
   * (never asked again), as does an answer with no place id or Maps link; any other failure (a
   * refusal, a limit, a server error, no answer) keeps it unasked (undefined), for the next run.
   * A failure here never stops the read of the reviews.
   */
  async function linkOne(token: string, row: Linked): Promise<string | undefined> {
    try {
      return await paced(() => google.link(token, row.location))
    } catch (err) {
      const status = err instanceof GoogleError ? err.status : 0
      console.error('google reviews: no link for a location', codeOf(err), status || '')
      return status === 404 ? '' : undefined
    }
  }

  async function drafts(counts: ReviewsRun) {
    if (!drafter) return
    const now = core.now().getTime()
    // Reviews whose draft failed a moment ago are left out, so they cannot fill the list.
    // A wait that is over is forgotten: the review is due again, or gone (a reply, a new location).
    for (const [key, until] of tried) if (until <= now) tried.delete(key)
    const due = await draftDue(move, [...tried.keys()])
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
      const step = await draftOne(move, (x, brand, id) => drafter.write(x, brand, id), d)
      // A person's press is drafting this review now: it gets its draft from that.
      if (step === 'busy') continue
      // The day is down: no other ask can go. A brand at its share (or the day at its cap) leaves
      // the other brands their turn: a rating with no words drafted by its template costs nothing.
      if (step === 'down') {
        counts.stopped = 'down'
        break
      }
      if (step === 'budget') {
        counts.stopped = step
        spent.add(d.brand)
        const today = await drafter.spentToday()
        dayOver = today === null || today + HOLD_USD > drafter.dailyUsd
        continue
      }
      if (step === 'failed') {
        tried.set(key, now + RETRY_DRAFT_MS)
        continue
      }
      counts.drafted++
      tried.delete(key)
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
