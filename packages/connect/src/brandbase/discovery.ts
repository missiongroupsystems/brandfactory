import { bound } from './accounts'
import { type MetaApp } from './meta'

/**
 * Business Discovery's calls, per Instagram account the server reads others through, in this
 * process: the picture job and run (picture-job.ts, roster-pictures.ts), the tag job's bios (creator-tags.ts) and the
 * monthly stats (creator-stats.ts) all count here. Meta counts them against that account's hourly
 * limit (about 200 calls), which the brand's own reads (the Inbox, the Feed) share, so:
 *
 * - a job that meets Meta's rate limit pauses every job on that account for an hour (`pause`);
 *   Meta's application limit (code 4) pauses every account;
 * - a job may hold a share of an account's calls in the last hour (`take` with a cap, its own
 *   calls only), so the other jobs and the brand's own reads keep the rest.
 *
 * The counts live in the process: Fly runs one machine, and a restart starts them at zero.
 */

const HOUR_MS = 60 * 60_000
/** Meta's code for its application-wide rate limit: every account waits. */
const APP_LIMIT = 4

export interface Discovery {
  /** False while a rate limit on the account holds; otherwise counts one call of `job`. */
  note(igId: string, job?: string): boolean
  /** Counts one call of `job` if the account is not paused and the job made fewer than `cap`. */
  take(igId: string, cap: number, job?: string): boolean
  /** Meta answered with a rate limit (its code): no job reads through the account for an hour. */
  pause(igId: string, code?: number | null): void
  paused(igId: string): boolean
  /** The account's calls in the last hour, of one job or of every job. */
  used(igId: string, job?: string): number
  /** Forgets every count and pause, for tests. */
  reset(): void
}

export function discoveryCounter(now: () => number = Date.now): Discovery {
  /** Each call's time and job, by account. */
  const calls = new Map<string, Array<{ at: number; job: string }>>()
  const until = new Map<string, number>()
  let everyUntil = 0
  const recent = (igId: string) => {
    const from = now() - HOUR_MS
    const list = (calls.get(igId) ?? []).filter((c) => c.at > from)
    calls.set(igId, list)
    return list
  }
  const paused = (igId: string) => everyUntil > now() || (until.get(igId) ?? 0) > now()
  const used = (igId: string, job?: string) =>
    recent(igId).filter((c) => job === undefined || c.job === job).length
  return {
    note(igId, job = 'other') {
      if (paused(igId)) return false
      recent(igId).push({ at: now(), job })
      return true
    },
    take(igId, cap, job = 'other') {
      if (paused(igId) || used(igId, job) >= cap) return false
      recent(igId).push({ at: now(), job })
      return true
    },
    pause(igId, code) {
      if (code === APP_LIMIT) everyUntil = now() + HOUR_MS
      until.set(igId, now() + HOUR_MS)
    },
    paused,
    used,
    reset() {
      calls.clear()
      until.clear()
      everyUntil = 0
    },
  }
}

/** The server's one counter. */
export const discovery = discoveryCounter()

/** An Instagram account to read others through, and its open token. */
export interface Reader {
  igId: string
  token: string
}

type Move = (op: string, input: Record<string, unknown>) => Promise<unknown>

/**
 * For each company of `orgs`, every Instagram account of its brands linked through our own Meta
 * app whose token opens. `move` calls the pack as the job's principal, whose walls decide which
 * brands it sees.
 */
export async function allReadersOf(
  move: Move,
  meta: MetaApp | undefined,
  orgs: Set<string>,
): Promise<Map<string, Reader[]>> {
  const out = new Map<string, Reader[]>()
  if (!meta || orgs.size === 0) return out
  const brands = (await move('brand.list', {})) as { id: string; orgId: string }[]
  const orgOf = new Map(brands.map((b) => [b.id, b.orgId]))
  const linked = (await move('account.meta_list', {})) as {
    brand: string
    platform: string
    accountId: string
    tokens: string
  }[]
  for (const a of linked) {
    const org = orgOf.get(a.brand)
    if (a.platform !== 'instagram' || !org || !orgs.has(org)) continue
    try {
      const token = meta.openToken(a.tokens, bound('instagram', a.brand, a.accountId))
      out.set(org, [...(out.get(org) ?? []), { igId: a.accountId, token }])
    } catch {
      // Its token no longer opens: the company's others, if any.
    }
  }
  return out
}

/** The first of `allReadersOf`, for each company that has one. */
export async function readersOf(
  move: Move,
  meta: MetaApp | undefined,
  orgs: Set<string>,
): Promise<Map<string, Reader>> {
  const all = await allReadersOf(move, meta, orgs)
  return new Map([...all].map(([org, readers]) => [org, readers[0]!]))
}
