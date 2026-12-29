/**
 * What the Insights cards say: the period's posts beside the average of the posts from the dates
 * it is compared with. Every average is fair across lengths of time: a rate is all engagements
 * over all reach, a count is per post, and how often the brand posts is per week (or per day).
 */
import {
  CHANNELS,
  NO_TAG,
  average,
  engagementRate,
  engagementsOf,
  exitRate,
  followersAt,
  metric,
  percent,
  short,
  showOf,
  sinceOf,
  tagged,
  wholeSince,
  wordOf,
  within,
  type Channel,
  type InsightDay,
  type InsightLabel,
  type InsightList,
  type InsightPost,
  type Show,
  type Since,
} from './model'
import { daysIn, type By, type Span } from './periods'

export type GaugeId = 'rate' | 'reach' | 'views' | 'engagements' | 'likes' | 'exits' | 'pace'

/** One way to tell how posts did. */
export interface Gauge {
  id: GaugeId
  /** Its name over many posts: "Reach per post". */
  label: string
  /** Its name on one post: "Reach". */
  one: string
  /** The answer when it is above, below and about the average. */
  words: [above: string, below: string, same: string]
  say: (n: number) => string
  /** Less of it is better: people who leave. */
  lower?: boolean
  /** Over some posts; absent for how often, which needs the days too (`paceOf`). */
  of?: (posts: InsightPost[]) => number | undefined
}

/** "Reach is above average", "Views are above average". */
const answers = (what: string, verb: 'is' | 'are'): Gauge['words'] => [
  `${what} ${verb} above average`,
  `${what} ${verb} below average`,
  `${what} ${verb} about average`,
]
const RATE: Gauge = {
  id: 'rate',
  label: 'Engagement rate',
  one: 'Engagement rate',
  words: answers('Engagement', 'is'),
  say: percent,
  of: engagementRate,
}
/** A count, as what one post had of it on average. */
const each = (
  id: GaugeId,
  one: string,
  verb: 'is' | 'are',
  of: (p: InsightPost) => number | undefined,
  noun: 'post' | 'reel' | 'story' = 'post',
): Gauge => ({
  id,
  one,
  label: `${one} per ${noun}`,
  words: answers(one, verb),
  say: short,
  of: (posts) => average(posts, of),
})
const EXITS: Gauge = {
  id: 'exits',
  label: 'Exit rate',
  one: 'Exit rate',
  words: [
    'More people leave than average',
    'Fewer people leave than average',
    'About as many people leave as on average',
  ],
  say: percent,
  lower: true,
  of: exitRate,
}
const pace = (what: Show, by: By): Gauge => ({
  id: 'pace',
  label: `${what[0]!.toUpperCase()}${what.slice(1)} per ${by === 'day' ? 'day' : 'week'}`,
  one: 'How often',
  words: [
    `More ${what} than average`,
    `Fewer ${what} than average`,
    `About as many ${what} as on average`,
  ],
  say: (n) => (n >= 100 || (n > 0 && n < 0.05) ? short(n) : n.toFixed(1)),
})

/**
 * The numbers the page can be read by, those its platforms give. Without reach there is no rate:
 * what people did on a post then comes first.
 */
export function gaugesFor(shows: Show[], by: By, posts: InsightPost[]): Gauge[] {
  const word = wordOf(shows)
  const noun = word === 'stories' ? 'story' : word === 'reels' ? 'reel' : 'post'
  const REACH = each('reach', 'Reach', 'is', metric('reach'), noun)
  const VIEWS = each('views', 'Views', 'are', metric('views'), noun)
  const ENGAGEMENTS = each('engagements', 'Engagements', 'are', engagementsOf, noun)
  const LIKES = each('likes', 'Likes', 'are', metric('likes'), noun)
  const blind = posts.length > 0 && engagementRate(posts) === undefined
  const all =
    word === 'stories'
      ? [REACH, VIEWS, EXITS]
      : blind
        ? [ENGAGEMENTS, REACH, VIEWS, LIKES]
        : [RATE, REACH, VIEWS, ENGAGEMENTS, LIKES]
  // Before anything went out there is no telling what the platforms give: the usual ones stand.
  const given = all.filter((g, i) => i === 0 || posts.length === 0 || g.of!(posts) !== undefined)
  return [...given, pace(word, by)]
}

/** The part of a span a channel's posts are known for. */
function known(s: Span, since: string | undefined): Span | undefined {
  if (!since || since > s.to) return undefined
  return since > s.from ? { from: since, to: s.to } : s
}

/**
 * How many went out in a week (or a day), each channel over the days it is known for, so one
 * whose record starts late is not read as one that posted less. Less than a week counts as one:
 * two posts on a Monday are two this week, not fourteen.
 */
export function paceOf(
  posts: InsightPost[],
  span: Span,
  since: Since,
  channels: Channel[],
  by: By,
): number | undefined {
  let sum: number | undefined
  const unit = by === 'day' ? 1 : 7
  for (const c of channels) {
    const days = known(span, since[c])
    if (!days) continue
    const n = within(posts, days).filter((p) => p.channel === c).length
    sum = (sum ?? 0) + (n / Math.max(daysIn(days), unit)) * unit
  }
  return sum
}

export interface Board {
  by: By
  /** The period's days that have passed. */
  period: Span
  /** The dates compared with, from the first day all channels are known; undefined where none is. */
  versus?: Span
  /** Whether a person turned the comparison off: nothing then says that there is none. */
  alone: boolean
  /** What is shown, in one word. */
  show: Show
  posts: InsightPost[]
  /** The posts the average is taken over. */
  usual: InsightPost[]
  /** The same two before the tag filter: what the tags are compared by. */
  everyTag: InsightPost[]
  usualEveryTag: InsightPost[]
  /** All that is loaded, through the filters: what the chart is drawn from. */
  all: InsightPost[]
  days: InsightDay[]
  labels: InsightLabel[]
  since: Since
  /** The first day anything is known for, on the channels shown. */
  first?: string
  /** The channels with any of these posts or stories. */
  channels: Channel[]
  /** The channel shown alone. */
  on?: Channel
  /**
   * The channels with posts now whose record covers too little of the dates compared with. Their
   * posts are shown but not judged: an account connected last month would otherwise read as a
   * change in how all the posts do.
   */
  left: Channel[]
}

/**
 * The platforms a brand can be read by, always in the same order and the same for all dates. One in
 * the address that has nothing here keeps its own place too.
 */
export function platformsOf(list: InsightList, shows: Show[], on?: Channel) {
  const since = sinceOf(list, shows)
  return CHANNELS.filter((c) => c === on || since[c] !== undefined)
}

/** The posts the page is judged by: those of the channels that can be compared. */
export const judged = (b: Pick<Board, 'left'>, posts: InsightPost[]) =>
  b.left.length === 0 ? posts : posts.filter((p) => !b.left.includes(p.channel))

/** The posts one post is put beside: its own platform's, and none where that cannot be compared. */
export const usualFor = (b: Board, p: InsightPost) =>
  b.left.includes(p.channel) ? [] : b.usual.filter((u) => u.channel === p.channel)

export function boardOf(
  list: InsightList,
  {
    by,
    period,
    versus,
    on,
    show,
    tag,
    alone = false,
  }: {
    by: By
    period: Span
    versus?: Span
    on?: Channel
    show: Show[]
    tag: string | null
    alone?: boolean
  },
): Board {
  const kind = list.posts.filter((p) => show.includes(showOf(p)))
  const mine = on ? kind.filter((p) => p.channel === on) : kind
  const since = sinceOf(list, show)
  /** What an average may start from. */
  const whole = wholeSince(list, show)
  const first = on ? since[on] : Object.values(since).sort()[0]
  const everyTag = within(mine, period)
  const channels = CHANNELS.filter((c) => kind.some((p) => p.channel === c))
  // The days compared with that any channel with posts is known for.
  const starts = channels.flatMap((c) => whole[c] ?? []).sort()
  const recorded = versus && known(versus, on ? whole[on] : (starts[0] ?? first))
  // Half of the dates compared with is enough of a record.
  const fair = channels.filter((c) => {
    const days = recorded && known(recorded, whole[c])
    return days && daysIn(days) * 2 >= daysIn(recorded)
  })
  const left =
    on || fair.length === 0
      ? []
      : channels.filter((c) => !fair.includes(c) && everyTag.some((p) => p.channel === c))
  // The average is over the days all of those share: a second account that joins half way would
  // otherwise change what the average is made of, and read as a change in the posts.
  const shared = on ? [] : fair.flatMap((c) => whole[c] ?? []).sort()
  const against = recorded && known(recorded, shared.at(-1) ?? recorded.from)
  const usualEveryTag = against ? within(mine, against) : []
  return {
    by,
    period,
    versus: against,
    alone,
    show: wordOf(show),
    everyTag,
    usualEveryTag,
    posts: tagged(everyTag, tag, list.labels),
    usual: tagged(usualEveryTag, tag, list.labels),
    all: tagged(mine, tag, list.labels),
    days: on ? list.days.filter((d) => d.channel === on) : list.days,
    labels: list.labels,
    since,
    first,
    channels,
    on,
    left,
  }
}

const counted = (b: Board) => (b.on ? [b.on] : b.channels.filter((c) => !b.left.includes(c)))

/** A gauge over the board's own channels and days. */
export function read(g: Gauge, b: Board, posts: InsightPost[], span: Span | undefined) {
  if (g.of) return g.of(judged(b, posts))
  if (!span) return undefined
  return paceOf(posts, span, b.since, counted(b), b.by)
}

/** Whether a span is too short, on any channel, to say how many go out in a week. */
export function brief(b: Board, span: Span | undefined) {
  if (b.by === 'day') return false
  return counted(b).some((c) => {
    const days = span && known(span, b.since[c])
    return !!days && daysIn(days) < 7
  })
}

// ── Against the average ──────────────────────────────────────────────────────────────────────

export interface Against {
  side: 'above' | 'below' | 'same'
  /** Good news, bad news, or neither. */
  tone: 'good' | 'bad' | 'even'
  ratio: number
}

/** Nearer than this to the average is the average: posts vary more than that by chance. */
const SAME = 0.05

export function against(
  g: Pick<Gauge, 'lower'>,
  now: number | undefined,
  usual: number | undefined,
): Against | undefined {
  if (now === undefined || !usual) return undefined
  const ratio = now / usual
  if (Math.abs(ratio - 1) < SAME) return { side: 'same', tone: 'even', ratio }
  const above = ratio > 1
  return { side: above ? 'above' : 'below', tone: above === !g.lower ? 'good' : 'bad', ratio }
}

/** A gauge now, on average, and the one against the other. */
export function stand(g: Gauge, b: Board) {
  const now = read(g, b, b.posts, b.period)
  const usual = !g.of && brief(b, b.versus) ? undefined : read(g, b, b.usual, b.versus)
  // A week that has only begun has not posted less than a whole one.
  const early = !g.of && brief(b, b.period)
  return { now, usual, a: early ? undefined : against(g, now, usual) }
}

/** "1.8× average", "42% below average", "Average". */
export function ratioWords({ side, ratio }: Against): string {
  if (side === 'same') return 'Average'
  if (side === 'below') return `${Math.round((1 - ratio) * 100)}% below average`
  if (ratio >= 10) return 'Over 10× average'
  return ratio < 1.2
    ? `${Math.round((ratio - 1) * 100)}% above average`
    : `${ratio.toFixed(1).replace(/\.0$/, '')}× average`
}

/** The answer in words: "Engagement is above average". */
export const answer = (g: Gauge, a: Against) =>
  g.words[a.side === 'above' ? 0 : a.side === 'below' ? 1 : 2]

// ── Posts, tags and accounts ─────────────────────────────────────────────────────────────────

export type Order = 'best' | 'worst' | 'newest'

/** The posts by how they did; one with no number is always last. */
export function ranked(posts: InsightPost[], g: Gauge, order: Order = 'best'): InsightPost[] {
  if (order === 'newest') return [...posts].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  const down = (order === 'best') === !g.lower
  return posts
    .map((p) => ({ p, n: g.of?.([p]) }))
    .sort((a, b) =>
      a.n === undefined || b.n === undefined
        ? Number(a.n === undefined) - Number(b.n === undefined)
        : down
          ? b.n - a.n
          : a.n - b.n,
    )
    .map((x) => x.p)
}

export interface TagRow {
  /** The tag, or null for the posts with none. */
  label: InsightLabel | null
  id: string
  count: number
  /** How many of them the value is taken over. */
  over: number
  value: number | undefined
}

/** Each tag on the period's posts, the best first; the posts with none come last. */
export function tagRows(b: Board, g: Gauge): TagRow[] {
  const rows = b.labels
    .map((label): TagRow => {
      return rowOf(b, g, label, tagged(b.everyTag, label.id, b.labels))
    })
    .filter((r) => r.count > 0)
    .sort((x, y) => {
      if (x.value === undefined || y.value === undefined)
        return Number(x.value === undefined) - Number(y.value === undefined)
      return g.lower ? x.value - y.value : y.value - x.value
    })
  const bare = tagged(b.everyTag, NO_TAG, b.labels)
  return bare.length > 0 ? [...rows, rowOf(b, g, null, bare)] : rows
}

function rowOf(b: Board, g: Gauge, label: InsightLabel | null, posts: InsightPost[]): TagRow {
  const over = judged(b, posts)
  return {
    label,
    id: label?.id ?? NO_TAG,
    count: posts.length,
    over: over.length,
    value: g.of?.(over),
  }
}

/** One account beside its own average, with its followers at the end of the period. */
export function accountRows(b: Board, g: Gauge) {
  return b.channels.map((channel) => {
    const of = (posts: InsightPost[]) => posts.filter((p) => p.channel === channel)
    return {
      channel,
      ...stand(g, {
        ...b,
        on: channel,
        left: [],
        versus: b.versus && known(b.versus, b.since[channel]),
        posts: of(b.posts),
        usual: of(b.usual),
      }),
      followers: followersAt(
        b.days.filter((d) => d.channel === channel),
        b.period,
      ),
    }
  })
}
