import {
  CHANNELS,
  isStory,
  tagged,
  within,
  type Channel,
  type InsightDay,
  type InsightLabel,
  type InsightList,
  type InsightPost,
  type Period,
} from './model'

/** What the page shows now: one brand's posts or stories in the period, through the filters. */
export interface Scene {
  period: Period
  posts: InsightPost[]
  /** The same filters over the time before; undefined where that time is not known in full. */
  postsBefore?: InsightPost[]
  /** The period's posts before the tag filter: what the split across tags is taken over. */
  everyTag: InsightPost[]
  everyTagBefore: InsightPost[]
  days: InsightDay[]
  labels: InsightLabel[]
  /** The channels with any of these posts or stories, over both spans. */
  channels: Channel[]
}

export function sceneOf(
  list: InsightList,
  period: Period,
  { on, show, tag }: { on?: Channel; show: 'posts' | 'stories'; tag: string | null },
): Scene {
  const kind = list.posts.filter((p) => isStory(p) === (show === 'stories'))
  const mine = on ? kind.filter((p) => p.channel === on) : kind
  // Half-known time would call every number a rise: with less history than that, nothing is said.
  // Each channel on show has to reach back that far, or its start would read as a rise.
  const since = list.since[show]
  const everyTag = within(mine, period)
  const everyTagBefore = within(mine, period.before)
  const full = [...new Set(everyTag.map((p) => p.channel))].every(
    (c) => (since[c] ?? period.to) <= period.before.from,
  )
  return {
    period,
    everyTag,
    posts: tagged(everyTag, tag),
    everyTagBefore,
    ...(everyTag.length > 0 && full && { postsBefore: tagged(everyTagBefore, tag) }),
    days: on ? list.days.filter((d) => d.channel === on) : list.days,
    labels: list.labels,
    channels: CHANNELS.filter((c) => kind.some((p) => p.channel === c)),
  }
}
