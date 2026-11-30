import { bound } from './accounts'
import { type MetaApp } from './meta'

/**
 * Business Discovery's calls, per Instagram account the server reads others through, in this
 * process: the picture run (roster-pictures.ts), the tag job's bios (creator-tags.ts) and the
 * monthly stats (creator-stats.ts) all count here. Meta counts them against that account's hourly
 * limit (about 200 calls), which the brand's own reads (the Inbox, the Feed) share, so:
 *
 * - a job that meets Meta's rate limit pauses every job on that account for an hour (`pause`);
 * - a job may hold a share of the account's calls in the last hour (`take` with a cap), so the
 *   brand's own reads keep the rest.
 *
 * The counts live in the process: Fly runs one machine, and a restart starts them at zero.
 */

const HOUR_MS = 60 * 60_000

export interface Discovery {
  /** False while a rate limit on the account holds; otherwise counts one call. */
  note(igId: string): boolean
  /** Counts one call if the account is not paused and has fewer than `cap` calls this hour. */
  take(igId: string, cap: number): boolean
  /** Meta answered with a rate limit: no job reads through the account for an hour. */
  pause(igId: string): void
  paused(igId: string): boolean
  /** The account's calls in the last hour, from every job. */
  used(igId: string): number
  /** Forgets every count and pause, for tests. */
  reset(): void
}

export function discoveryCounter(now: () => number = Date.now): Discovery {
  const calls = new Map<string, number[]>()
  const until = new Map<string, number>()
  const recent = (igId: string) => {
    const from = now() - HOUR_MS
    const list = (calls.get(igId) ?? []).filter((t) => t > from)
    calls.set(igId, list)
    return list
  }
  const paused = (igId: string) => (until.get(igId) ?? 0) > now()
  return {
    note(igId) {
      if (paused(igId)) return false
      recent(igId).push(now())
      return true
    },
    take(igId, cap) {
      if (paused(igId) || recent(igId).length >= cap) return false
      recent(igId).push(now())
      return true
    },
    pause(igId) {
      until.set(igId, now() + HOUR_MS)
    },
    paused,
    used: (igId) => recent(igId).length,
    reset() {
      calls.clear()
      until.clear()
    },
  }
}

/** The server's one counter. */
export const discovery = discoveryCounter()

/**
 * For each company of `orgs`, an Instagram account of one of its brands linked through our own
 * Meta app, and its open token: the account Business Discovery reads others through. `move` calls
 * the pack as the job's principal, whose walls decide which brands it sees.
 */
export async function readersOf(
  move: (op: string, input: Record<string, unknown>) => Promise<unknown>,
  meta: MetaApp | undefined,
  orgs: Set<string>,
): Promise<Map<string, { igId: string; token: string }>> {
  const out = new Map<string, { igId: string; token: string }>()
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
    if (a.platform !== 'instagram' || !org || !orgs.has(org) || out.has(org)) continue
    try {
      out.set(org, {
        igId: a.accountId,
        token: meta.openToken(a.tokens, bound('instagram', a.brand, a.accountId)),
      })
    } catch {
      // Its token no longer opens: the company's next account, if any.
    }
  }
  return out
}
