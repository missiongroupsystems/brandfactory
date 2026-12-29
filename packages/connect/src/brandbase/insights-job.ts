import { randomUUID } from 'node:crypto'
import { Refused } from '@brandfactory/core/src/errors'
import { call, type CoreDeps } from '@brandfactory/core/src/run'
import { Hono } from 'hono'
import { type Account, bound, PACK, readAccount as readAccountOf } from './accounts'
import { type Discovery, discovery } from './discovery'
import { type MetaApp, MetaError, MetaReconnect } from './meta'
import { viaMeta } from './meta-routes'
import { copyPicture } from './readings'

/**
 * The Insights page's readings (docs/completions/insights-phases-1-to-7.md): for each Instagram
 * account a brand links by our own Meta app, its stories, its newest posts and reels and the
 * account's own day, each with its counts, kept by `insight.read`.
 *
 * Stories lead, because Instagram gives a story's counts only for the 24 hours it is up: a run
 * comes every 20 minutes, reads a story once an hour, and once more in its last 25 minutes, so
 * what stays is close to its final count. A post is read each hour for its first three days, then
 * once a day for a month. The job holds at most `SHARE` calls an hour of an account's own, and
 * waits an hour at Meta's rate limit (discovery.ts), so the Inbox and the Feed keep the rest.
 *
 * It runs as one principal (`INSIGHTS_AS`, else `META_WEBHOOK_AS`), whose loadout needs
 * `account.meta_list`, `brand.list`, `insight.read`, `insight.cover` and `media.create`. The log
 * holds counts only.
 */

export const EVERY_MS = 20 * 60_000
/** The calls an hour this job may make through one account, of about 200. */
export const SHARE = 90
/** Of Meta's 200 or so an hour: past this many calls of every job, a press reads nothing. */
const ACCOUNT_MOST = 150
const HOUR = 60 * 60_000
const DAY = 24 * HOUR
/** A story is up this long. */
const STORY_MS = DAY
/** A story with less than this left is read whatever its last read: the next run finds it gone. */
const LAST_CALL_MS = 25 * 60_000
/** Newest posts listed per run. */
const POSTS = 50
/** Covers copied per account per run: each is one small picture, held only while it is copied. */
const COVERS = 60
/** Items in a row Meta did not answer for, after which the account waits for the next run. */
const MISSES = 5
/** On a press of Refresh: what was read in the last few minutes is not read again, */
const JUST_MS = 5 * 60_000
/** and only so many of the newest posts are, so the press is answered soon. */
const PRESSED = 20
/** Reads older than this are forgotten: past a month nothing is read again anyway. */
const FORGET_MS = 40 * DAY
const RATE_LIMITED = new Set([4, 17, 32, 613, 80001, 80002])

export interface InsightsConfig {
  /** The principal the job runs as. */
  as: string
  /** For tests: how covers are read and stored. */
  fetch?: typeof fetch
}

/** The job's settings, or undefined when it is off (`INSIGHTS_JOB=off`, or no principal). */
export function insightsFromEnv(env: NodeJS.ProcessEnv = process.env): InsightsConfig | undefined {
  if (env.INSIGHTS_JOB === 'off') return undefined
  const as = env.INSIGHTS_AS || env.META_WEBHOOK_AS
  if (!as) {
    console.warn('insights: off, INSIGHTS_AS (or META_WEBHOOK_AS) is not set')
    return undefined
  }
  return { as }
}

type Json = Record<string, unknown>
type Metrics = Record<string, number>

interface Media {
  id: string
  caption?: unknown
  media_type?: unknown
  media_product_type?: unknown
  media_url?: unknown
  thumbnail_url?: unknown
  permalink?: unknown
  timestamp?: unknown
  like_count?: unknown
  comments_count?: unknown
}

interface Insight {
  name?: string
  values?: { value?: unknown }[]
  total_value?: {
    value?: unknown
    breakdowns?: { results?: { dimension_values?: string[]; value?: unknown }[] }[]
  }
}

const MEDIA_FIELDS =
  'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count'
const STORY_FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp'

/** Meta's names, and ours: the names BrandWatch's history is imported under. */
const OURS: Record<string, string> = {
  saved: 'saves',
  total_interactions: 'engagements',
  profile_views: 'profile_visits',
  website_clicks: 'link_clicks',
  ig_reels_avg_watch_time: 'avg_watch_ms',
}
/** What a story's viewers did next. Meta writes them in either case. */
const NAVIGATION: Record<string, string> = {
  tap_forward: 'taps_forward',
  tap_back: 'taps_back',
  tap_exit: 'exits',
  swipe_forward: 'next_story',
}
const ASKED = {
  story: 'reach,views,replies,shares,total_interactions,follows,profile_visits',
  reel: 'reach,views,shares,saved,total_interactions,ig_reels_avg_watch_time',
  post: 'reach,views,shares,saved,total_interactions,follows,profile_visits',
  day: 'reach,views,total_interactions,accounts_engaged,profile_views,website_clicks',
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const text = (v: unknown) => (typeof v === 'string' ? v : '')
const https = (v: unknown) => (/^https:\/\//.test(text(v)) ? text(v) : null)
/** "2026-10-05T10:00:00+0000", as Meta writes a time, or null. */
const timeOf = (v: unknown) => {
  const t = Date.parse(text(v))
  return Number.isNaN(t) ? null : t
}

/** The counts in an insights answer, by our names. One Meta left out stays out. */
export function metricsOf(data: Insight[] | undefined): Metrics {
  const out: Metrics = {}
  for (const d of data ?? []) {
    if (!d.name) continue
    if (d.name === 'navigation') {
      for (const r of d.total_value?.breakdowns?.flatMap((b) => b.results ?? []) ?? []) {
        const name = NAVIGATION[text(r.dimension_values?.[0]).toLowerCase()]
        if (name && num(r.value)) out[name] = r.value
      }
      continue
    }
    const value = d.total_value?.value ?? d.values?.[0]?.value
    if (num(value)) out[OURS[d.name] ?? d.name] = value
  }
  return out
}

const kindOf = (m: Media) =>
  m.media_product_type === 'REELS'
    ? 'reel'
    : m.media_type === 'CAROUSEL_ALBUM'
      ? 'carousel'
      : m.media_type === 'VIDEO'
        ? 'video'
        : 'photo'

/** The day an instant falls on in a zone, and when that day starts there. */
export function dayIn(at: Date, zone: string): { day: string; start: number } {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(at)
  const noon = Date.parse(`${day}T00:00:00Z`)
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
      .formatToParts(new Date(noon))
      .map((p) => [p.type, p.value]),
  )
  const there = Date.parse(
    `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`,
  )
  return { day, start: noon - (there - noon) }
}

/** What one run did, in counts. */
export interface InsightsRun {
  accounts: number
  stories: number
  posts: number
  covers: number
  failed: number
  /** Accounts left to the next run: a rate limit, the job's share, or a sign-in to renew. */
  later: number
  /** Of `later`: the accounts whose sign-in is no longer good. */
  signIn: number
  /** Single stories, posts or lists Meta gave no answer for. */
  missed: number
}

interface Linked extends Account {
  brand: string
  platform: string
}

/** This account's reads stop here: the rate limit, the share, or a permission it lacks. */
class Stop extends Error {}
/** This one item is left to the next run: Meta could not answer now. */
class Later extends Error {}

/** Why something failed, for the log: Meta's code and not its words, which may name an account. */
const reason = (err: unknown) =>
  err instanceof MetaReconnect
    ? 'a sign-in to renew'
    : err instanceof MetaError
      ? `Meta ${err.code ?? 'gave no answer'}`
      : (err as Error).message
/** Meta's own trouble, not the item's: no answer it could read, or its codes for "try later". */
const passing = (err: MetaError) =>
  err.transient || err.code === null || err.code === 1 || err.code === 2

export interface InsightsOptions {
  discovery?: Discovery
  share?: number
}

export function insightsJob(
  core: CoreDeps,
  meta: MetaApp,
  config: InsightsConfig,
  opts: InsightsOptions = {},
) {
  const calls = opts.discovery ?? discovery
  const share = opts.share ?? SHARE
  /** When each brand's posts, stories and account were last read: a restart reads them again. */
  const readAt = new Map<string, number>()
  /** The brands a press reads now, or waits to; '' is the round over all of them. */
  const going = new Set<string>()
  let tail: Promise<unknown> = Promise.resolve()

  const move = (op: string, input: Record<string, unknown>) =>
    call(core, { authorization: undefined, as: config.as, internal: true, pack: PACK, op, input })

  async function readAccount(a: Linked, zone: string, run: InsightsRun, pressed = false) {
    // A press has calls of its own, so the timed runs keep theirs: a story's last counts are never
    // read again. It takes none that would leave the Inbox and the Feed too few.
    const may = () =>
      pressed
        ? calls.used(a.accountId) < ACCOUNT_MOST &&
          calls.take(a.accountId, Math.floor(share / 2), 'insights, pressed')
        : calls.take(a.accountId, share, 'insights')
    const fresh = (last: number) => now - last <= (pressed ? JUST_MS : HOUR - 5 * 60_000)
    const token = meta.openToken(a.tokens, bound('instagram', a.brand, a.accountId))
    const now = core.now().getTime()
    const at = new Date(now).toISOString()
    const seen = {
      get: (id: string) => readAt.get(`${a.brand} ${id}`),
      set: (id: string) => readAt.set(`${a.brand} ${id}`, now),
    }
    let covers = COVERS

    const get = async <T>(path: string, params: Record<string, string>) => {
      if (!may()) throw new Stop('share')
      try {
        return await meta.graph<T>(path, { ...params, access_token: token })
      } catch (err) {
        if (err instanceof MetaError && err.code !== null && RATE_LIMITED.has(err.code)) {
          calls.pause(a.accountId, err.code)
          throw new Stop('rate limit')
        }
        // No answer at all (a reset, a timeout), or Meta's own trouble: not this item's fault.
        if (!(err instanceof MetaReconnect) && (!(err instanceof MetaError) || passing(err))) {
          throw new Later(err instanceof MetaError ? reason(err) : 'no answer')
        }
        throw err
      }
    }
    /** An insights read; one Meta refuses for this item alone (too few viewers) is no counts. */
    const counts = async (path: string, params: Record<string, string>) => {
      try {
        return metricsOf((await get<{ data?: Insight[] }>(path, params)).data)
      } catch (err) {
        if (err instanceof MetaReconnect || err instanceof Stop) throw err
        if (err instanceof MetaError) {
          // Code 10 is also "too few viewers"; any other 10 or 200 is a missing permission.
          if ((err.code === 10 || err.code === 200) && !/not enough viewers/i.test(err.message)) {
            throw new Stop('permission')
          }
          if (err.code !== 10 && err.code !== 200) console.warn('insights: no counts,', reason(err))
          return {}
        }
        throw err
      }
    }

    const keep = async (
      items: { media: Media; kind: string; metrics: Metrics }[],
      days: { day: string; metrics: Metrics; readAt: string }[] = [],
      /** False where a part of the counts is still to come: the next run reads it again. */
      whole = true,
    ) => {
      if (items.length === 0 && days.length === 0) return
      const kept = (await move('insight.read', {
        brand: a.brand,
        channel: 'ig',
        account: a.accountId,
        posts: items.map(({ media, kind, metrics }) => ({
          externalId: media.id,
          kind,
          postedAt: new Date(timeOf(media.timestamp)!).toISOString(),
          caption: text(media.caption),
          permalink: https(media.permalink),
          metrics,
          measuredAt: at,
        })),
        days,
      })) as { bare: string[] }
      if (whole) for (const { media } of items) seen.set(media.id)
      // The pictures of the ones with none: a cover that does not copy is tried on the next read.
      const bare = new Set(kept.bare)
      for (const { media } of items) {
        if (!bare.has(keyOf(media)) || covers === 0) continue
        const address =
          https(media.thumbnail_url) ??
          (media.media_type === 'VIDEO' ? null : https(media.media_url))
        if (!address) continue
        covers--
        try {
          const id = `ins-${media.id}-${randomUUID().slice(0, 8)}`
          const src = await copyPicture(move, config.fetch ?? fetch, a.brand, id, media.id, address)
          await move('insight.cover', {
            brand: a.brand,
            channel: 'ig',
            key: keyOf(media),
            cover: `${src}#photo`,
          })
          run.covers++
        } catch (err) {
          console.error('insights: cover not copied,', reason(err))
        }
      }
    }
    /** Reads one item; one Meta cannot answer for now is left to the next run, the rest go on. */
    let missed = 0
    const one = async (read: () => Promise<void>) => {
      try {
        await read()
        missed = 0
      } catch (err) {
        if (!(err instanceof Later)) throw err
        console.warn('insights: left to the next run,', err.message)
        run.missed++
        // Meta is down, not one item: each further try could wait out its whole timeout.
        if (++missed === MISSES) throw new Stop('no answers')
      }
    }

    /** A list Meta cannot give for now is empty: the next run asks again, and the rest go on. */
    const listed = async (path: string, fields: string, limit: number) => {
      let data: Media[] = []
      await one(async () => {
        data = (await get<{ data?: Media[] }>(path, { fields, limit: String(limit) })).data ?? []
      })
      return data.filter((m) => typeof m.id === 'string' && timeOf(m.timestamp) !== null)
    }

    // Stories first: their counts go with them.
    const stories = (await listed(`/${a.accountId}/stories`, STORY_FIELDS, 100)).filter((s) => {
      const last = seen.get(s.id)
      const left = timeOf(s.timestamp)! + STORY_MS - now
      return last === undefined || !fresh(last) || left < LAST_CALL_MS
    })
    for (const story of stories) {
      await one(async () => {
        const metrics = await counts(`/${story.id}/insights`, { metric: ASKED.story })
        let stopped: unknown
        try {
          const next = await counts(`/${story.id}/insights`, {
            metric: 'navigation',
            breakdown: 'story_navigation_action_type',
          })
          Object.assign(metrics, next)
        } catch (err) {
          // What came first is kept: a story may not be there for the next run.
          stopped = err
        }
        await keep([{ media: story, kind: 'story', metrics }], [], !stopped)
        run.stories++
        if (stopped) throw stopped
      })
    }

    // The account's day, once an hour: yesterday too, as Meta settles a day's counts late.
    if (!fresh(seen.get(a.accountId) ?? 0)) {
      await one(async () => {
        const today = dayIn(new Date(now), zone)
        const before = dayIn(new Date(today.start - HOUR), zone)
        const about = await get<{ followers_count?: unknown }>(`/${a.accountId}`, {
          fields: 'followers_count',
        })
        const days = []
        for (const d of [
          { ...today, end: now },
          { ...before, end: today.start - 1000 },
        ]) {
          const metrics = await counts(`/${a.accountId}/insights`, {
            metric: ASKED.day,
            period: 'day',
            metric_type: 'total_value',
            since: String(Math.floor(d.start / 1000)),
            until: String(Math.floor(d.end / 1000)),
          })
          if (d.day === today.day && num(about.followers_count)) {
            metrics.followers = about.followers_count
          }
          if (Object.keys(metrics).length > 0) days.push({ day: d.day, metrics, readAt: at })
        }
        await keep([], days)
        seen.set(a.accountId)
      })
    }

    // The posts: each hour while new, once a day for a month, then left as they are.
    const newest = pressed ? PRESSED : POSTS
    const posts = (await listed(`/${a.accountId}/media`, MEDIA_FIELDS, newest)).filter((m) => {
      const age = now - timeOf(m.timestamp)!
      const last = seen.get(m.id)
      if (last === undefined) return true
      if (pressed) return age < 31 * DAY && !fresh(last)
      return age < 3 * DAY ? !fresh(last) : age < 31 * DAY && now - last > DAY
    })
    for (const m of posts) {
      await one(async () => {
        const kind = kindOf(m)
        const metrics = await counts(`/${m.id}/insights`, {
          metric: kind === 'reel' ? ASKED.reel : ASKED.post,
        })
        if (num(m.like_count)) metrics.likes = m.like_count
        if (num(m.comments_count)) metrics.comments = m.comments_count
        await keep([{ media: m, kind, metrics }])
        run.posts++
      })
    }
  }

  /** One run over every account, or over one brand's when a person asks for it. */
  async function run(only?: string): Promise<InsightsRun> {
    const counts: InsightsRun = {
      accounts: 0,
      stories: 0,
      posts: 0,
      covers: 0,
      failed: 0,
      later: 0,
      signIn: 0,
      missed: 0,
    }
    const old = core.now().getTime() - FORGET_MS
    for (const [id, t] of readAt) if (t < old) readAt.delete(id)
    const linked = ((await move('account.meta_list', {})) as Linked[]).filter(
      (a) => a.platform === 'instagram' && (!only || a.brand === only),
    )
    counts.accounts = linked.length
    if (linked.length === 0) return counts
    const zones = new Map(
      ((await move('brand.list', {})) as Json[]).map((b) => [text(b.id), text(b.timezone)]),
    )
    for (const a of linked) {
      try {
        await readAccount(a, zones.get(a.brand) || 'Asia/Singapore', counts, !!only)
      } catch (err) {
        if (err instanceof MetaReconnect) counts.signIn++
        if (err instanceof Stop || err instanceof MetaReconnect) counts.later++
        else counts.failed++
        // Its reason, never its account.
        console.error('insights: an account stopped,', reason(err))
      }
    }
    return counts
  }

  return {
    /** Whether a run that reads this brand is on its way. */
    running: (brand: string) => going.has('') || going.has(brand),
    /** One run after any other, unless the same one is on its way (then null). */
    async once(only?: string): Promise<InsightsRun | null> {
      const id = only ?? ''
      if (going.has(id)) return null
      going.add(id)
      const before = tail
      let done = () => {}
      tail = new Promise<void>((r) => (done = r))
      await before
      try {
        const counts = await run(only)
        if (counts.accounts > 0) console.info('insights:', JSON.stringify(counts))
        return counts
      } catch (err) {
        console.error('insights: the run failed', (err as Error).message)
        return null
      } finally {
        going.delete(id)
        done()
      }
    },
  }
}

/** An Instagram post's key in the insights, as the pack's `insight_key` makes it. */
function keyOf(m: Media): string {
  const code =
    /^https:\/\/(?:www\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(?:p|reel|tv)\/([A-Za-z0-9_-]{1,40})/.exec(
      text(m.permalink),
    )
  return code?.[1] ?? m.id
}

/**
 * Refresh on the Insights page: reads the brand's Instagram now, at the cost of the account's same
 * share of calls. The person must reach the brand. Answers what became of it: `read`, `busy` (a
 * run is on its way, and brings the same numbers), `later` (Meta's limit, or no answer to some
 * of it), `sign-in` (the brand's sign-in is no longer good) or `failed`; refused where no account is linked by our own Meta app, since nothing can be read.
 */
export function insightsRoutes(core: CoreDeps, job: ReturnType<typeof insightsJob> | undefined) {
  return new Hono().post('/brands/:brand/insights/refresh', async (c) => {
    const brand = c.req.param('brand')
    const who = { authorization: c.req.header('authorization') }
    const account = await readAccountOf(core, who, brand, 'instagram')
    if (!job) throw new Refused(503, 'PLATFORM_OFF', 'Instagram is not read here')
    if (!viaMeta(account)) {
      throw new Refused(409, 'META_NOT_LINKED', 'connect Instagram on Connections first')
    }
    if (job.running(brand)) return c.json({ state: 'busy' })
    const run = await job.once(brand)
    if (!run || run.failed > 0) return c.json({ state: 'failed' })
    if (run.signIn > 0) return c.json({ state: 'sign-in' })
    return c.json({ state: run.later + run.missed > 0 || run.accounts === 0 ? 'later' : 'read' })
  })
}

/** The loop: a first run soon after the start, then one every 20 minutes. Answers a stop. */
export function startInsights(job: ReturnType<typeof insightsJob>) {
  const first = setTimeout(() => void job.once(), 3 * 60_000)
  first.unref()
  const timer = setInterval(() => void job.once(), EVERY_MS)
  timer.unref()
  return () => {
    clearTimeout(first)
    clearInterval(timer)
  }
}
