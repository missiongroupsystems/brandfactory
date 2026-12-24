/**
 * What the Insights page counts, with no React and no store: the periods, the numbers over a set
 * of posts and the split across tags.
 *
 * Feed posts and stories are counted apart, as the team counts them: a story lives a day and has
 * its own numbers. A count a platform did not give is absent, never 0, so a rate or an average is
 * only ever taken over the posts that have it.
 */
import { MONTH_SHORT, addDays, dayNumber, firstOf, mondayOf, monthOf } from '@/lib/dates'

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
  days: InsightDay[]
  labels: InsightLabel[]
  /**
   * The first day posts, and stories, are known for on each channel. Stories may have been read
   * for less long than posts, and one channel for less long than another.
   */
  since: { posts: Since; stories: Since }
}

// ── Periods ──────────────────────────────────────────────────────────────────────────────────

export type PeriodId = '7d' | 'last-week' | 'month' | 'last-month' | '90d' | 'year' | 'custom'
export const PERIODS: ReadonlyArray<{ id: Exclude<PeriodId, 'custom'>; label: string }> = [
  { id: '7d', label: 'Last 7 days' },
  { id: 'last-week', label: 'Last week' },
  { id: 'month', label: 'This month' },
  { id: 'last-month', label: 'Last month' },
  { id: '90d', label: 'Last 90 days' },
  { id: 'year', label: 'Last 12 months' },
]

export interface Span {
  from: string
  to: string
}

export interface Period extends Span {
  id: PeriodId
  /** The time before it that it is compared with: as long, or the calendar month before. */
  before: Span
}

/** How many days a span holds, both ends in. */
export const daysIn = ({ from, to }: Span) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

/** The span just before one, exactly as long. */
const justBefore = (s: Span): Span => ({
  from: addDays(s.from, -daysIn(s)),
  to: addDays(s.from, -1),
})

/** The longest span a person may choose: with the time before it, still inside the core's 800 days. */
export const MAX_DAYS = 400

const DAY = /^\d{4}-\d{2}-\d{2}$/
/** Whether a string is a real day: "2026-02-31" is not. */
export const isDay = (s: string | null | undefined): s is string =>
  !!s && DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s

export function periodOf(id: PeriodId, today: string, custom?: Partial<Span>): Period {
  const { year, month } = monthOf(today)
  const plain = (from: string, to: string): Period => ({
    id,
    from,
    to,
    before: justBefore({ from, to }),
  })
  switch (id) {
    case '7d':
      return plain(addDays(today, -6), today)
    case 'last-week': {
      const monday = addDays(mondayOf(today), -7)
      return plain(monday, addDays(monday, 6))
    }
    case 'month': {
      // The month so far, beside the same days of the month before (never past that month's end).
      const from = firstOf(year, month)
      const was = firstOf(year, month - 1)
      const end = addDays(was, daysIn({ from, to: today }) - 1)
      const last = addDays(from, -1)
      return { id, from, to: today, before: { from: was, to: end > last ? last : end } }
    }
    case 'last-month':
      return {
        id,
        from: firstOf(year, month - 1),
        to: addDays(firstOf(year, month), -1),
        before: { from: firstOf(year, month - 2), to: addDays(firstOf(year, month - 1), -1) },
      }
    case '90d':
      return plain(addDays(today, -89), today)
    case 'year':
      return plain(addDays(today, -364), today)
    case 'custom': {
      let from = isDay(custom?.from) ? custom.from : addDays(today, -29)
      let to = isDay(custom?.to) ? custom.to : today
      if (from > to) [from, to] = [to, from]
      if (daysIn({ from, to }) > MAX_DAYS) from = addDays(to, -(MAX_DAYS - 1))
      return plain(from, to)
    }
  }
}

/** "1 – 6 Oct", "28 Sep – 4 Oct", "1 Nov 2025 – 6 Oct 2026". */
export function spanLabel({ from, to }: Span): string {
  const a = monthOf(from)
  const b = monthOf(to)
  const day = (d: string, year: boolean) => {
    const m = monthOf(d)
    return `${dayNumber(d)} ${MONTH_SHORT[m.month]}${year ? ` ${m.year}` : ''}`
  }
  if (from === to) return day(from, false)
  if (a.year !== b.year) return `${day(from, true)} – ${day(to, true)}`
  if (a.month === b.month) return `${dayNumber(from)} – ${day(to, false)}`
  return `${day(from, false)} – ${day(to, false)}`
}

/** "3 Oct", with its year where that is not the year it is now: "5 Nov 2025". */
export const startLabel = (day: string, today: string) =>
  spanLabel({ from: day, to: day }) +
  (day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`)

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────

const inside = (s: Span) => (x: { day: string }) => x.day >= s.from && x.day <= s.to
export const within = <T extends { day: string }>(xs: T[], s: Span): T[] => xs.filter(inside(s))

export const isStory = (p: InsightPost) => p.kind === 'story'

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
 * a large one), counting only posts that have both.
 */
export function engagementRate(posts: InsightPost[]): number | undefined {
  let did = 0
  let saw = 0
  for (const p of posts) {
    const e = engagementsOf(p)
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

const metric = (name: string) => (p: InsightPost) => p.metrics[name]

function average(posts: InsightPost[], of: (p: InsightPost) => number | undefined) {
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

/**
 * The followers gained from one span to the next, over the channels known in both: one whose
 * count starts or ends between them is no gain and no loss.
 */
export function followersGained(days: InsightDay[], now: Span, before: Span): number | undefined {
  const then = followersOn(days, before)
  const both = [...followersOn(days, now)].filter(([c]) => then.has(c))
  return both.length === 0 ? undefined : both.reduce((n, [c, f]) => n + f - then.get(c)!, 0)
}

export type Unit = 'rate' | 'count'
export type MeasureId =
  | 'rate'
  | 'reach'
  | 'engagements'
  | 'posts'
  | 'followers'
  | 'stories'
  | 'views'
  | 'story-reach'
  | 'exits'
  | 'replies'

export interface Measure {
  id: MeasureId
  label: string
  /** What it counts, for the person who asks. */
  hint: string
  unit: Unit
  /** Shown only when a person asks for more numbers. */
  more?: boolean
  /** A rise that is not good news: exits. */
  lower?: boolean
  /** For a sum: the count it adds up. See `missing`. */
  of?: (p: InsightPost) => number | undefined
  value: (posts: InsightPost[], days: InsightDay[], span: Span) => number | undefined
}

/**
 * The share of posts a sum misses, 0–1: one with no count yet is not in it. A change no larger
 * than that may be only the posts that are not counted.
 */
export const missing = (posts: InsightPost[], of: (p: InsightPost) => number | undefined) =>
  posts.length === 0 ? 0 : posts.filter((p) => of(p) === undefined).length / posts.length

export const POST_MEASURES: Measure[] = [
  {
    id: 'rate',
    label: 'Engagement rate',
    hint: 'Engagements ÷ accounts reached',
    unit: 'rate',
    value: engagementRate,
  },
  {
    id: 'reach',
    label: 'Reach',
    hint: 'Accounts reached, each post added up',
    unit: 'count',
    of: metric('reach'),
    value: (posts) => total(posts, metric('reach')),
  },
  {
    id: 'engagements',
    label: 'Engagements',
    hint: 'Likes, comments, shares and saves',
    more: true,
    unit: 'count',
    of: engagementsOf,
    value: (posts) => total(posts, engagementsOf),
  },
  {
    id: 'posts',
    label: 'Posts',
    hint: 'Posts and reels, no stories',
    unit: 'count',
    value: (posts) => posts.length,
  },
  {
    id: 'followers',
    label: 'Followers',
    hint: 'At the end of the period',
    more: true,
    unit: 'count',
    value: (_posts, days, span) => followersAt(days, span),
  },
]

export const STORY_MEASURES: Measure[] = [
  {
    id: 'story-reach',
    label: 'Average reach',
    hint: 'Accounts reached by a story',
    unit: 'count',
    value: (posts) => average(posts, metric('reach')),
  },
  {
    id: 'views',
    label: 'Views',
    hint: 'Every time a story was seen',
    more: true,
    unit: 'count',
    of: metric('views'),
    value: (posts) => total(posts, metric('views')),
  },
  {
    id: 'replies',
    label: 'Replies',
    hint: 'Messages sent from a story',
    more: true,
    unit: 'count',
    of: metric('replies'),
    value: (posts) => total(posts, metric('replies')),
  },
  {
    id: 'exits',
    label: 'Exit rate',
    hint: 'Exits ÷ accounts reached',
    unit: 'rate',
    lower: true,
    value: exitRate,
  },
  {
    id: 'stories',
    label: 'Stories',
    hint: 'Each frame counts once',
    unit: 'count',
    value: (posts) => posts.length,
  },
]

/**
 * How a number moved against the time before, as a fraction (0.12 is up 12%); undefined where
 * there is nothing to compare with.
 */
export function change(now: number | undefined, before: number | undefined): number | undefined {
  if (now === undefined || !before) return undefined
  return (now - before) / before
}

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

/** The filter's name for posts with no tag. */
export const NO_TAG = 'none'

export interface TagShare {
  /** The tag, or null for the posts with none. */
  label: InsightLabel | null
  count: number
  /** Of all the posts, 0–1. A post with two tags is in both, so the shares may pass 1 together. */
  share: number
  rate: number | undefined
  /** What one of them reached on average, over those with a known reach. */
  reach: number | undefined
}

/**
 * The posts split across tags, the most used first; the posts with no tag come last. Where the
 * tags have groups, each group stays together, the group with the most used tag first.
 */
export function tagMix(posts: InsightPost[], labels: InsightLabel[]): TagShare[] {
  const row = (label: InsightLabel | null, mine: InsightPost[]): TagShare => ({
    label,
    count: mine.length,
    share: posts.length === 0 ? 0 : mine.length / posts.length,
    rate: engagementRate(mine),
    reach: average(mine, metric('reach')),
  })
  const known = new Set(labels.map((l) => l.id))
  const flat = labels
    .map((l) =>
      row(
        l,
        posts.filter((p) => p.labels.includes(l.id)),
      ),
    )
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count || a.label!.name.localeCompare(b.label!.name))
  const groups = [...new Set(flat.map((r) => r.label!.group))]
  const rows = groups.flatMap((g) => flat.filter((r) => r.label!.group === g))
  const bare = posts.filter((p) => !p.labels.some((id) => known.has(id)))
  return bare.length > 0 ? [...rows, row(null, bare)] : rows
}

export const tagged = (posts: InsightPost[], tag: string | null): InsightPost[] =>
  tag === null
    ? posts
    : posts.filter((p) => (tag === NO_TAG ? p.labels.length === 0 : p.labels.includes(tag)))

// ── Sorting ──────────────────────────────────────────────────────────────────────────────────

export type SortKey =
  | 'date'
  | 'rate'
  | 'reach'
  | 'likes'
  | 'comments'
  | 'shares'
  | 'saves'
  | 'exits'

const sortValue = (p: InsightPost, by: SortKey): number | undefined =>
  by === 'date'
    ? Date.parse(p.at)
    : by === 'rate'
      ? engagementRate([p])
      : by === 'exits'
        ? exitRate([p])
        : p.metrics[by]

/** Largest (or latest) first; a post without the count is always last. */
export function sorted(posts: InsightPost[], by: SortKey): InsightPost[] {
  return [...posts].sort((a, b) => {
    const x = sortValue(a, by)
    const y = sortValue(b, by)
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1
    return y - x
  })
}

// ── Words ────────────────────────────────────────────────────────────────────────────────────

/** 18420 → "18.4k"; 480 → "480". */
export function short(n: number): string {
  if (n >= 999_950) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`
  if (n >= 10_000 || (n >= 1000 && n % 1000 === 0))
    return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return Math.round(n).toLocaleString('en-SG')
}

/** 0.0523 → "5.2%". A whole number of percent past 20, where a tenth says nothing. */
export function percent(r: number): string {
  const p = r * 100
  return `${p >= 20 ? Math.round(p) : p.toFixed(1)}%`
}

/** A measure's value as it is printed; a dash where the platform gave none. */
export const said = (n: number | undefined, unit: Unit): string =>
  n === undefined ? '–' : unit === 'rate' ? percent(n) : short(n)
