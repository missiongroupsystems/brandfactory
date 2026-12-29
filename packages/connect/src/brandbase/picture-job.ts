import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { PACK } from './accounts'
import { allReadersOf, type Discovery, discovery, type Reader } from './discovery'
import { type MetaApp, MetaError, MetaReconnect } from './meta'
import { type Due as Account, pictureCopier, recordRead } from './picture-copy'

/**
 * Profile pictures by themselves (docs/completions/creator-pictures-phases-1-to-1.md): every
 * half minute, the Instagram accounts that have none yet are read through Business Discovery and
 * their pictures copied into our files (`picture-copy.ts`): the roster's, the brands' saved
 * collaborators and the people a post just saved names (`influencer.picture_due` with `linked`).
 * Each is read again after 30 days.
 *
 * An account is read through an Instagram account of its own company, linked by our own Meta app.
 * A company with none is not asked for: its accounts wait, and are read once a brand links one.
 * Only a business or creator account answers; anyone else keeps their initials.
 *
 * Meta's hourly limit (about 200 calls an account) is shared with the brand's Inbox and the other
 * jobs: this one makes at most `SHARE` an hour through an account, and none while every job
 * together made `BUSY`. At a rate limit every job on that account waits an hour (`discovery.ts`).
 * A read that fails for a moment is tried again after some minutes, then left for 30 days. It
 * runs as one principal, so the pack's walls decide whom it reaches. The log holds counts only.
 */

export const EVERY_MS = 30_000
/** The accounts one run reads. */
export const LIMIT = 10
/** The calls an hour this job may make through one account. */
export const SHARE = 60
/** The calls an hour of every job through one account past which this one waits. */
export const BUSY = 120
const GAP_MS = 2_000
/** A read that failed is tried again after this long, this many times in all. */
const AGAIN_MS = 5 * 60_000
const TRIES = 3
/** A sign-in Meta refused is not used again for this long, unless it is renewed. */
const HOUR_MS = 60 * 60_000
/** After a run that failed whole (no such move yet, no database), none for this long. */
const REST_MS = 10 * 60_000
/** Due accounts asked for: more than a run reads, so one that waits holds up no other. */
const ASKED = 200
const USERNAME = /^[a-z0-9._]{1,30}$/
const RATE_LIMITED = new Set([4, 17, 32, 613, 80002])
/** Meta's code for "Cannot find User" on Business Discovery: a personal account, or none. */
const NOT_FOUND = 110
/** Meta's codes for a permission the sign-in lacks: the reader's fault, not the account's. */
const denied = (code: number | null) =>
  code !== null && (code === 3 || code === 10 || (code >= 200 && code <= 299))

type Due = Account & { orgId: string }

/** What one run did, in counts. */
export interface PictureJobRun {
  due: number
  pictures: number
  /** Meta answered and showed no picture we take. */
  noPicture: number
  /** Not a business or creator account, or no such user. */
  notFound: number
  failed: number
  /** Left to a later run: a limit, or a sign-in to renew. */
  later: number
}

export interface PictureJobOptions {
  /** For tests: the picture reads and the storage writes. */
  fetch?: typeof fetch
  sleep?: (ms: number) => Promise<void>
  gapMs?: number
  limit?: number
  share?: number
  discovery?: Discovery
}

export function pictureJob(
  core: CoreDeps,
  meta: MetaApp,
  config: { as: string },
  opts: PictureJobOptions = {},
) {
  const copy = pictureCopier(opts.fetch ?? fetch)
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const gapMs = opts.gapMs ?? GAP_MS
  const limit = opts.limit ?? LIMIT
  const share = opts.share ?? SHARE
  const calls = opts.discovery ?? discovery
  const now = () => core.now().getTime()
  let running = false
  let restUntil = 0
  /** Reads that failed for a moment, by company and handle. */
  const tried = new Map<string, { times: number; until: number }>()
  /** Sign-ins Meta refused, by token: a renewed one is another. */
  const refused = new Map<string, number>()

  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as: config.as, internal: true, pack: PACK, op, input })

  /** The company's account to read through that made the fewest calls, or none for now. */
  const pick = (readers: Reader[]) =>
    readers
      .filter((r) => (refused.get(r.token) ?? 0) <= now() && calls.used(r.igId) < BUSY)
      .sort((a, b) => calls.used(a.igId) - calls.used(b.igId))
      .find((r) => calls.take(r.igId, share, 'picture job'))

  async function run(): Promise<PictureJobRun> {
    const counts = { due: 0, pictures: 0, noPicture: 0, notFound: 0, failed: 0, later: 0 }
    for (const [key, t] of tried) if (t.until + HOUR_MS < now()) tried.delete(key)
    for (const [token, until] of refused) if (until <= now()) refused.delete(token)
    const all = (await move('influencer.picture_due', { limit: ASKED, linked: true })) as Due[]
    const due = all.filter(
      (d) => USERNAME.test(d.handle) && (tried.get(`${d.orgId} ${d.handle}`)?.until ?? 0) <= now(),
    )
    counts.due = due.length
    if (due.length === 0) return counts
    const from = await allReadersOf(move, meta, new Set(due.map((d) => d.orgId)))
    let read = 0
    for (const { orgId, ...account } of due) {
      if (read === limit) break
      const reader = pick(from.get(orgId) ?? [])
      if (!reader) {
        counts.later++
        continue
      }
      if (read > 0) await sleep(gapMs)
      read++
      const key = `${orgId} ${account.handle}`
      let followers: number | null = null
      let name: unknown = null
      try {
        const got = await meta.graph<{
          business_discovery?: {
            name?: unknown
            profile_picture_url?: unknown
            followers_count?: unknown
          }
        }>(`/${reader.igId}`, {
          fields: `business_discovery.username(${account.handle}){name,profile_picture_url,followers_count}`,
          access_token: reader.token,
        })
        const found = got.business_discovery
        name = found?.name
        if (Number.isInteger(found?.followers_count)) followers = found!.followers_count as number
        const src =
          typeof found?.profile_picture_url === 'string'
            ? await copy(move, account, found.profile_picture_url)
            : null
        await recordRead(move, account, src, followers, name)
        tried.delete(key)
        if (src) counts.pictures++
        else counts.noPicture++
      } catch (err) {
        if (err instanceof MetaReconnect || (err instanceof MetaError && denied(err.code))) {
          refused.set(reader.token, now() + HOUR_MS)
          counts.later++
          continue
        }
        if (err instanceof MetaError && err.code !== null && RATE_LIMITED.has(err.code)) {
          calls.pause(reader.igId, err.code)
          counts.later++
          continue
        }
        // Meta's own answer that there is nothing to read; else a failure that may pass.
        const none = err instanceof MetaError && err.code === NOT_FOUND
        if (none) counts.notFound++
        else counts.failed++
        const times = (tried.get(key)?.times ?? 0) + 1
        tried.set(key, { times, until: now() + AGAIN_MS })
        if (none || times >= TRIES) {
          // Read again in 30 days; what Meta did say is kept, and a picture kept before stays.
          await recordRead(move, account, null, followers, name).then(
            () => tried.delete(key),
            () => undefined,
          )
        }
      }
    }
    return counts
  }

  return {
    /** One run, unless one is on its way or the last failed whole (then null). */
    async once(): Promise<PictureJobRun | null> {
      if (running || restUntil > now()) return null
      running = true
      try {
        const counts = await run()
        const { due: _due, later: _later, ...did } = counts
        if (Object.values(did).some(Boolean)) console.info('picture job:', JSON.stringify(counts))
        return counts
      } catch (err) {
        restUntil = now() + REST_MS
        console.error('picture job: the run failed', (err as Error).message)
        return null
      } finally {
        running = false
      }
    },
  }
}

/** The loop. Answers a stop. */
export function startPictures(job: ReturnType<typeof pictureJob>) {
  const timer = setInterval(() => void job.once(), EVERY_MS)
  timer.unref()
  return () => clearInterval(timer)
}
