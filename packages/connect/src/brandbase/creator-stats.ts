import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { PACK } from './accounts'
import { type Discovery, discovery, readersOf } from './discovery'
import { type MetaApp, MetaError, MetaReconnect } from './meta'

/**
 * Creator stats (docs/completions/creators-database-phases-1-to-4.md): each month, the followers
 * and the engagement rate of every Instagram account on the roster, through Business Discovery
 * from an Instagram account of the creator's own company linked by our own Meta app. The rate is
 * the mean of likes plus comments over the account's last 12 posts, as a percent of its
 * followers. TikTok and Xiaohongshu have no such read: people set those by hand or by an import.
 *
 * A run, every hour, works on at most `limit` accounts due (`influencer.stats_due`: never set or not
 * for 30 days, not tried for 7 days), one Graph call each, `gapMs` apart. The job holds at most
 * `share` calls an hour of each reader account (discovery.ts), so the picture run, the tag job's
 * bios and the brand's own Inbox keep the rest of Meta's hourly limit; at Meta's rate limit every
 * job on that account waits an hour. It runs as one principal (`STATS_AS`, else `TAGS_AS`, else
 * `META_WEBHOOK_AS`), so the pack's walls decide whom it reaches. The log holds counts only.
 */

export const EVERY_MS = 60 * 60_000
export const DEFAULT_LIMIT = 25
/** The calls an hour this job may make through one account, of about 200. */
export const SHARE = 40
/** The posts the rate is read from. */
export const MEDIA = 12
const GAP_MS = 3_000
const USERNAME = /^[a-z0-9._]{1,30}$/
/** Meta's code for "Cannot find User" on Business Discovery. */
const NOT_FOUND = 110
const RATE_LIMITED = new Set([4, 17, 32, 613, 80002])

export interface StatsConfig {
  /** The principal the job runs as. */
  as: string
}

/** The job's settings, or undefined when it is off (`CREATOR_STATS=off`, or no principal). */
export function statsFromEnv(env: NodeJS.ProcessEnv = process.env): StatsConfig | undefined {
  if (env.CREATOR_STATS === 'off') return undefined
  const as = env.STATS_AS || env.TAGS_AS || env.META_WEBHOOK_AS
  if (!as) {
    console.warn('creator stats: off, STATS_AS (or TAGS_AS, or META_WEBHOOK_AS) is not set')
    return undefined
  }
  return { as }
}

type Media = { like_count?: unknown; comments_count?: unknown }

/**
 * The engagement rate in percent, two decimals: the mean of likes plus comments over the posts
 * whose likes Meta shows, over the followers. Null with no followers or no such post.
 */
export function engagementOf(followers: number, media: Media[]): number | null {
  const counted = media.filter(
    (m) => typeof m.like_count === 'number' && Number.isFinite(m.like_count) && m.like_count >= 0,
  )
  if (!(followers > 0) || counted.length === 0) return null
  const total = counted.reduce(
    (sum, m) =>
      sum +
      (m.like_count as number) +
      (typeof m.comments_count === 'number' && m.comments_count > 0 ? m.comments_count : 0),
    0,
  )
  const rate = Math.round(((total / counted.length / followers) * 100 + Number.EPSILON) * 100) / 100
  return Math.min(rate, 999)
}

/** What one run did, in counts. */
export interface StatsRun {
  due: number
  read: number
  /** Not a business or creator account, or no such user: tried again in 7 days. */
  notFound: number
  /** No reader for the company: no brand of it has Instagram linked through our Meta app. */
  noReader: number
  failed: number
  /** Accounts left to the next run: a rate limit, the job's share, or a sign-in to renew. */
  later: number
}

interface Due {
  id: string
  orgId: string
  handle: string
}

export interface StatsOptions {
  sleep?: (ms: number) => Promise<void>
  gapMs?: number
  limit?: number
  share?: number
  discovery?: Discovery
}

export function creatorStats(
  core: CoreDeps,
  meta: MetaApp | undefined,
  config: StatsConfig,
  opts: StatsOptions = {},
) {
  const sleep = opts.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)))
  const gapMs = opts.gapMs ?? GAP_MS
  const limit = opts.limit ?? DEFAULT_LIMIT
  const share = opts.share ?? SHARE
  const calls = opts.discovery ?? discovery
  let running = false

  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as: config.as, internal: true, pack: PACK, op, input })

  async function run(): Promise<StatsRun> {
    const counts: StatsRun = { due: 0, read: 0, notFound: 0, noReader: 0, failed: 0, later: 0 }
    if (!meta) return counts
    // More than a run works on: a company whose reads wait cannot fill the run for the others.
    const due = (await move('influencer.stats_due', { limit: Math.min(limit * 4, 100) })) as Due[]
    counts.due = due.length
    if (due.length === 0) return counts
    const from = await readersOf(move, meta, new Set(due.map((d) => d.orgId)))
    /** Companies whose reads wait for the next run: a rate limit, the share, a sign-in. */
    const waiting = new Set<string>()
    /** Companies whose reader's sign-in must be renewed: none of their accounts is read. */
    const signedOut = new Set<string>()
    let called = false
    let worked = 0
    for (const d of due) {
      if (worked === limit) break
      const reader = from.get(d.orgId)
      if (!reader) {
        // Tried, so the company's accounts do not fill every run; read once a brand is linked.
        await move('influencer.stats_set', { id: d.id, handle: d.handle, found: false }).catch(
          () => undefined,
        )
        counts.noReader++
        continue
      }
      if (!USERNAME.test(d.handle)) continue
      if (signedOut.has(d.orgId)) {
        await move('influencer.stats_set', { id: d.id, handle: d.handle, found: false }).catch(
          () => undefined,
        )
        counts.later++
        continue
      }
      if (waiting.has(d.orgId) || !calls.take(reader.igId, share, 'stats')) {
        waiting.add(d.orgId)
        counts.later++
        continue
      }
      if (called) await sleep(gapMs)
      called = true
      worked++
      try {
        const got = await meta.graph<{
          business_discovery?: { followers_count?: unknown; media?: { data?: Media[] } }
        }>(`/${reader.igId}`, {
          fields: `business_discovery.username(${d.handle}){followers_count,media.limit(${MEDIA}){like_count,comments_count}}`,
          access_token: reader.token,
        })
        const bd = got.business_discovery
        const followers =
          typeof bd?.followers_count === 'number' && Number.isInteger(bd.followers_count)
            ? bd.followers_count
            : null
        const media = Array.isArray(bd?.media?.data) ? bd.media.data : []
        await move('influencer.stats_set', {
          id: d.id,
          handle: d.handle,
          found: followers !== null,
          followers,
          engagement: followers === null ? null : engagementOf(followers, media),
        })
        if (followers === null) counts.notFound++
        else counts.read++
      } catch (err) {
        if (err instanceof MetaReconnect) {
          // The sign-in must be renewed, which may take days: the company's accounts wait 7 days.
          signedOut.add(d.orgId)
          counts.later++
          await move('influencer.stats_set', { id: d.id, handle: d.handle, found: false }).catch(
            () => undefined,
          )
          continue
        }
        if (err instanceof MetaError && err.code !== null && RATE_LIMITED.has(err.code)) {
          calls.pause(reader.igId, err.code)
          waiting.add(d.orgId)
          counts.later++
          continue
        }
        if (
          err instanceof MetaError &&
          (err.code === NOT_FOUND || (err.code !== null && !err.transient))
        ) {
          counts.notFound++
        } else {
          counts.failed++
        }
        // Tried: it waits 7 days, so one account cannot hold up the rest.
        await move('influencer.stats_set', { id: d.id, handle: d.handle, found: false }).catch(
          () => undefined,
        )
      }
    }
    return counts
  }

  return {
    /** One run, unless one is on its way (then null). */
    async once(): Promise<StatsRun | null> {
      if (running) return null
      running = true
      try {
        const counts = await run()
        if (counts.due > 0) console.info('creator stats:', JSON.stringify(counts))
        return counts
      } catch (err) {
        console.error('creator stats: the run failed', (err as Error).message)
        return null
      } finally {
        running = false
      }
    },
  }
}

/** The loop: a first run soon after the start, then one every hour. Answers a stop. */
export function startCreatorStats(job: ReturnType<typeof creatorStats>) {
  const first = setTimeout(() => void job.once(), 2 * 60_000)
  first.unref()
  const timer = setInterval(() => void job.once(), EVERY_MS)
  timer.unref()
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}
