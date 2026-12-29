import { Refused } from '@brandfactory/core/src/errors'
import { authenticate, call, type CoreDeps } from '@brandfactory/core/src/run'
import { Hono } from 'hono'
import { PACK } from './accounts'
import { draftDue, draftOne, type DueReview, type Move } from './google-reviews'
import { type ReviewDrafter } from './review-drafts'
import { REVIEW_ORG } from './review-org'

/**
 * One run that drafts every review due a first draft at once, of any age (`review.draft_due` with
 * `all`, pack 1.39.0; docs/completions/review-drafts-now-phases-1-to-1.md), for the owner's
 * one-off ask: the reviews job drafts only 10 a run, from the last 30 days. The Production workflow's `review-drafts` task starts it (`POST /reviews/drafts-now`) as
 * the release person, who must own or run a company (not Meta's reviewers' one), and reads `GET /reviews/drafts-now` until it
 * ends.
 *
 * It runs in the server, as the reviews job's principal (`REVIEWS_AS`, else `META_WEBHOOK_AS`: with
 * BrandBase system, every company's reviews), with the job's own drafter:
 * the same DeepSeek model and key, the same lock on a review (a review the job or a person drafts
 * now is `busy`, and skipped) and the same day's count and ledger, so the job and Regenerate see
 * the run's spend after it. The run's cap (`max_usd`, at most `MAX_USD`) holds each request
 * out at the dearest answer so far (at least `HOLD_USD`), and neither the day's cap nor a brand's share stops it. It stops when no review is
 * due, at its cap, or when OpenRouter or the ledger is down. The log and the answers hold counts
 * and dollars only: never a review's words, a name, a brand or an id.
 */
export const MAX_USD = 20
export const DEFAULT_USD = 10
/** Drafts asked at once. */
export const AT_ONCE = 4
/** The most pages of due reviews a run reads: 400 pages of 50 is far past every review there is. */
const MAX_PAGES = 400

export interface DraftsNowRun {
  running: boolean
  startedAt: string | null
  finishedAt: string | null
  /** Drafts the model wrote, kept. */
  drafted: number
  /** Templates for a rating with no words, kept at no cost. */
  free: number
  /** No reply in the answer, a brand the ledger does not reach, or a draft not kept. */
  failed: number
  /** Reviews another draft was on its way for (the job's or a person's). */
  skipped: number
  usd: number
  capUsd: number
  /**
   * Why the run ended: `done` (no review is due), `cap`, `down` (OpenRouter or the ledger), `skips`
   * (more failed and skipped reviews than `review.draft_due` can leave out), `pages`, or `error`.
   */
  stopped: 'done' | 'cap' | 'down' | 'skips' | 'pages' | 'error' | null
}

/** Reads `max_usd`: a dollar amount above 0, at most `MAX_USD`; null when it is not one. */
export function capOf(raw: string | undefined): number | null {
  if (raw === undefined || raw === '') return DEFAULT_USD
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(raw)) return null
  const usd = Number(raw)
  return usd > 0 && usd <= MAX_USD ? usd : null
}

/** The run: pages of due reviews, `AT_ONCE` drafts at a time, until one of its stops. */
export async function draftAllDue(
  move: Move,
  drafter: ReturnType<ReviewDrafter['capped']>,
  state: DraftsNowRun,
) {
  /** Reviews this run will not ask again (failed or busy), as brand/id. */
  const skip = new Set<string>()
  let stop: DraftsNowRun['stopped'] = null
  for (let page = 0; !stop; page++) {
    if (page === MAX_PAGES) {
      stop = 'pages'
      break
    }
    // `review.draft_due` leaves out at most 500: past that, a skipped review comes back for good.
    if (skip.size > 500) {
      stop = 'skips'
      break
    }
    const due = (await draftDue(move, [...skip], true)).filter(
      (d) => !skip.has(`${d.brand}/${d.id}`),
    )
    if (due.length === 0) {
      stop = 'done'
      break
    }
    let next = 0
    const worker = async () => {
      while (!stop && next < due.length) {
        const d: DueReview = due[next++]!
        const step = await draftOne(move, drafter.write, d)
        state.usd = Math.round(drafter.spentUsd * 1e6) / 1e6
        if (step === 'drafted') state.drafted++
        else if (step === 'free') state.free++
        else if (step === 'busy') {
          state.skipped++
          skip.add(`${d.brand}/${d.id}`)
        } else if (step === 'failed') {
          state.failed++
          skip.add(`${d.brand}/${d.id}`)
        } else if (step === 'budget') stop ??= 'cap'
        else stop ??= 'down'
      }
    }
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, due.length) }, worker))
  }
  state.stopped = stop
}

/** The count line, as the log and the workflow print it: numbers and one word only. */
export const runLine = (r: DraftsNowRun) =>
  `drafted=${r.drafted} free=${r.free} failed=${r.failed} skipped=${r.skipped} usd=${r.usd.toFixed(4)} cap=${r.capUsd} stopped=${r.stopped ?? 'running'}`

/**
 * `POST /reviews/drafts-now?max_usd=10` starts a run (202), one at a time; `GET` reads the last.
 * Only a company's owner or admin starts one. Off (503) without the drafts or the job's principal.
 */
export function draftsNowRoutes(core: CoreDeps, setup: { as?: string; drafter?: ReviewDrafter }) {
  let last: DraftsNowRun | null = null
  let current: Promise<void> | null = null

  return new Hono()
    .post('/reviews/drafts-now', async (c) => {
      const authorization = c.req.header('authorization')
      await authenticate(core.auth, authorization)
      const me = (await call(core, {
        authorization,
        pack: PACK,
        op: 'account.me',
        input: {},
      })) as { companies?: { id: string; role: string }[] }
      // The run drafts for every company the job reaches: Meta's reviewers start none.
      const runs = (me.companies ?? []).some(
        (co) => co.id !== REVIEW_ORG && (co.role === 'owner' || co.role === 'admin'),
      )
      if (!runs) {
        throw new Refused(403, 'FORBIDDEN', "only a company's owners and admins start a draft run")
      }
      const { as, drafter } = setup
      if (!as || !drafter) throw new Refused(503, 'DRAFTS_OFF', 'AI drafts are not set up')
      const capUsd = capOf(c.req.query('max_usd'))
      if (capUsd === null) {
        throw new Refused(400, 'VALIDATION', `max_usd: a dollar amount above 0, at most ${MAX_USD}`)
      }
      if (current) throw new Refused(409, 'RUNNING', 'a draft run is on its way')
      const move: Move = (op, input) =>
        call(core, { authorization: undefined, as, internal: true, pack: PACK, op, input })
      const state: DraftsNowRun = {
        running: true,
        startedAt: core.now().toISOString(),
        finishedAt: null,
        drafted: 0,
        free: 0,
        failed: 0,
        skipped: 0,
        usd: 0,
        capUsd,
        stopped: null,
      }
      last = state
      current = draftAllDue(move, drafter.capped(capUsd), state)
        .catch((err: unknown) => {
          state.stopped = 'error'
          // The core's errors carry a code and fixed words, never a review's.
          console.error('review drafts now: the run failed', (err as { code?: unknown }).code ?? '')
        })
        .finally(() => {
          state.running = false
          state.finishedAt = core.now().toISOString()
          current = null
          console.info('review drafts now:', runLine(state))
        })
      return c.json(state, 202)
    })
    .get('/reviews/drafts-now', async (c) => {
      await authenticate(core.auth, c.req.header('authorization'))
      c.header('cache-control', 'no-store')
      return c.json(last ?? { running: false })
    })
}
