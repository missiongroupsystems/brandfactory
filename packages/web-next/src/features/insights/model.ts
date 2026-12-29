/**
 * What the Insights page counts, with no React and no store: the numbers over a set of posts and
 * how they are printed. The days are in `periods.ts`, the comparison in `board.ts`.
 *
 * Feed posts and stories are counted apart, as the team counts them: a story lives a day and has
 * its own numbers. A count a platform did not give is absent, never 0, so a rate or an average is
 * only ever taken over the posts that have it.
 */
import type { Span } from './periods'

export type Channel = 'ig' | 'fb' | 'tt' | 'li'
export const CHANNELS: Channel[] = ['ig', 'fb', 'tt', 'li']
export type Kind = 'photo' | 'carousel' | 'reel' | 'video' | 'story' | 'text'
export type Metrics = Record<string, number>

/** One post, reel or story that went out, as `insight.list` answers it. */
export interface InsightPost {
  channel: Channel
  /** Its stable key on its channel: what a tag is attached to. */
  key: string
  kind: Kind
  /** The instant it went out. */
  at: string
  /** That day and time in the brand's zone. */
  day: string
  time: string
  caption: string
  permalink: string | null
  cover: string | null
  metrics: Metrics
  measuredAt: string | null
  labels: string[]
}

export interface InsightDay {
  channel: Channel
  day: string
  metrics: Metrics
}

/** A tag, shared by every brand of the company so brands compare; `group` is '' for none. */
export interface InsightLabel {
  id: string
  group: string
  name: string
  colour: string | null
}

export type Since = Partial<Record<Channel, string>>

export interface InsightList {
  posts: InsightPost[]
  /** The posts a person left out: in no number, and shown only to be put back. */
  hidden?: InsightPost[]
  days: InsightDay[]
  labels: InsightLabel[]
  /**
   * The first day posts, and stories, are known for on each channel. Stories may have been read
   * for less long than posts, and one channel for less long than another.
   */
  since: { posts: Since; stories: Since }
  /** When any of the brand's numbers were last read. Absent from a server older than pack 1.50.0. */
  updatedAt?: string | null
}

/** When the numbers were last read, or one platform's, as far as the list says. */
export const updatedAt = (list: InsightList, on?: Channel): string | undefined =>
  (on ? undefined : list.updatedAt) ??
  [...list.posts, ...(list.hidden ?? [])]
    .filter((p) => !on || p.channel === on)
    .flatMap((p) => p.measuredAt ?? [])
    .sort()
    .at(-1)

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────

const inside = (s: Span) => (x: { day: string }) => x.day >= s.from && x.day <= s.to
export const within = <T extends { day: string }>(xs: T[], s: Span): T[] => xs.filter(inside(s))

export const isStory = (p: InsightPost) => p.kind === 'story'

// ── What is shown ────────────────────────────────────────────────────────────────────────────

/** The three things a brand puts out; the page shows any of them together. */
export type Show = 'posts' | 'reels' | 'stories'
const SHOWS: Show[] = ['posts', 'reels', 'stories']
/** What is in the feed: how the team counts, with a story's numbers apart. */
export const FEED: Show[] = ['posts', 'reels']
/** What a press shows. */
export const SCOPES: ReadonlyArray<{ value: string; label: string }> = [
  { value: FEED.join(), label: 'Feed' },
  { value: 'posts', label: 'Posts' },
  { value: 'reels', label: 'Reels' },
  { value: 'stories', label: 'Stories' },
  { value: SHOWS.join(), label: 'All' },
]
/** What is shown in words, for a report's title: "posts and reels". */
export const showsSay = (shows: Show[]) => shows.join(', ').replace(/, (\w+)$/, ' and $1')

/** The ones named, in their own order; the feed where none is. */
export function showsIn(named: string | null): Show[] {
  const names = (named ?? '').split(',')
  const shows = SHOWS.filter((s) => names.includes(s))
  return shows.length > 0 ? shows : FEED
}

/** A video on TikTok, LinkedIn or Facebook is what a reel is on Instagram. */
export const showOf = (p: InsightPost): Show =>
  isStory(p) ? 'stories' : p.kind === 'reel' || p.kind === 'video' ? 'reels' : 'posts'

/** One word for what is shown: stories or reels alone, or posts for any mix. */
export const wordOf = (shows: Show[]): Show => (shows.length === 1 ? shows[0]! : 'posts')

const STORIES_ONLY = (shows: Show[]) => shows.length === 1 && shows[0] === 'stories'

/** The first day each channel is known for, of what is shown. */
export function sinceOf(list: Pick<InsightList, 'since'>, shows: Show[]): Since {
  const { posts, stories } = list.since
  if (STORIES_ONLY(shows)) return stories
  if (!shows.includes('stories')) return posts
  return pick(posts, stories, (a, b) => (a < b ? a : b))
}

/**
 * The first day all of what is shown is known for: with stories in the mix, days with posts alone
 * would make another average than days with both.
 */
export function wholeSince(list: Pick<InsightList, 'since'>, shows: Show[]): Since {
  const { posts, stories } = list.since
  if (STORIES_ONLY(shows)) return stories
  if (!shows.includes('stories')) return posts
  return pick(posts, stories, (a, b) => (a > b ? a : b))
}

function pick(a: Since, b: Since, of: (x: string, y: string) => string): Since {
  const out: Since = {}
  for (const c of CHANNELS) {
    const x = a[c]
    const y = b[c]
    const day = x && y ? of(x, y) : (x ?? y)
    if (day) out[c] = day
  }
  return out
}

const ACTIONS = ['likes', 'comments', 'shares', 'saves'] as const

/**
 * What people did on a post: the platform's own total where it gives one, else its likes,
 * comments, shares and saves together. Undefined where it gave none of them.
 */
export function engagementsOf(p: InsightPost): number | undefined {
  if (p.metrics.engagements !== undefined) return p.metrics.engagements
  const known = ACTIONS.filter((k) => p.metrics[k] !== undefined)
  return known.length === 0 ? undefined : known.reduce((n, k) => n + p.metrics[k]!, 0)
}

/**
 * The engagement rate, the one place it is worked out: engagements ÷ accounts reached. Over many
 * posts it is all their engagements ÷ all their reach (so a small post does not weigh as much as
 * a large one), counting only posts that have both. BrandWatch's own rate counts reposts, which its
 * engagements leave out: the two together are its `interactions`.
 */
export function engagementRate(posts: InsightPost[]): number | undefined {
  let did = 0
  let saw = 0
  for (const p of posts) {
    const { interactions } = p.metrics
    const own = engagementsOf(p)
    // The platform may have read the post again since: a larger number of its own is the newer one.
    const e = interactions === undefined ? own : Math.max(interactions, own ?? 0)
    if (e === undefined || !p.metrics.reach) continue
    did += e
    saw += p.metrics.reach
  }
  return saw === 0 ? undefined : did / saw
}

/** Of the people a story reached, how many left on it: exits ÷ reach, as BrandWatch counts it. */
export function exitRate(posts: InsightPost[]): number | undefined {
  const both = posts.filter((p) => p.metrics.exits !== undefined && p.metrics.reach)
  const reach = total(both, metric('reach'))
  return reach ? total(both, metric('exits'))! / reach : undefined
}

/** A count added up over the posts that have it; undefined where none has. */
export function total(
  posts: InsightPost[],
  of: (p: InsightPost) => number | undefined,
): number | undefined {
  const known = posts.map(of).filter((n) => n !== undefined)
  return known.length === 0 ? undefined : known.reduce((a, b) => a + b, 0)
}

export const metric = (name: string) => (p: InsightPost) => p.metrics[name]

/** What one of them had on average, over those that have it. */
export function average(posts: InsightPost[], of: (p: InsightPost) => number | undefined) {
  const n = posts.filter((p) => of(p) !== undefined).length
  return n === 0 ? undefined : total(posts, of)! / n
}

/** Each channel's last known followers in a span. */
function followersOn(days: InsightDay[], span: Span): Map<Channel, number> {
  const last = new Map<Channel, InsightDay>()
  for (const d of within(days, span)) {
    if (d.metrics.followers === undefined) continue
    const was = last.get(d.channel)
    if (!was || d.day > was.day) last.set(d.channel, d)
  }
  return new Map([...last].map(([c, d]) => [c, d.metrics.followers!]))
}

/** The followers at the end of a span: each channel's last known count in it, added up. */
export function followersAt(days: InsightDay[], span: Span): number | undefined {
  const on = [...followersOn(days, span).values()]
  return on.length === 0 ? undefined : on.reduce((a, b) => a + b, 0)
}

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

/** The filter's name for posts with no tag. */
export const NO_TAG = 'none'

/** The posts with a tag, or with none of the company's `labels`. */
export const tagged = (
  posts: InsightPost[],
  tag: string | null,
  labels: InsightLabel[],
): InsightPost[] =>
  tag === null
    ? posts
    : posts.filter((p) =>
        tag === NO_TAG ? !labels.some((l) => p.labels.includes(l.id)) : p.labels.includes(tag),
      )

// ── Words ────────────────────────────────────────────────────────────────────────────────────

/** 18420 → "18.4k"; 480 → "480"; an average of 0.2 → "0.2", which is not nothing. */
export function short(n: number): string {
  if (n > 0 && n < 0.05) return '<0.1'
  if (n < 9.95) return n.toFixed(1).replace(/\.0$/, '')
  if (n >= 999_950) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`
  if (n >= 10_000 || (n >= 1000 && n % 1000 === 0))
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return Math.round(n).toLocaleString('en-SG')
}

/** 0.0523 → "5.2%". A whole number of percent past 20, where a tenth says nothing. */
export function percent(r: number): string {
  const p = r * 100
  if (p > 0 && p < 0.05) return '<0.1%'
  return `${p >= 99.95 ? Math.round(p) : p.toFixed(1)}%`
}
