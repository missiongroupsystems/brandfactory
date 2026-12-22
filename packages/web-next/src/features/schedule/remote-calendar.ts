import { contentFor, type BrandId } from '@/data/brands'
import type { CalendarEvent, Day, FeedMark, Post, StoryMark, Week } from '@/data/demo'
import { addDays, slotOf, todayDate, weekdayOf } from '@/lib/dates'
import { srcOf } from '@/lib/remote-days'
import { type BrandState } from '@/lib/remote'

import { blankWeek, mondaysBetween, monthOfWeek, monthSpan } from './month'

/**
 * The calendar as the server stores it, in the demo's shapes: a run of weeks from two months
 * before today's month to six months after it, stretched to hold every dated post, idea and
 * shoot, filled with the brand's posts and idea tiles. The demo's October weeks keep their city
 * events; other weeks get the holidays. The company's own events, from Mission Events, go on the
 * "Our events" row.
 */

interface ServerMedia {
  src: string
  kind: 'photo' | 'video'
  duration?: string
  /** The file a photo was cut from, which Facebook takes instead (pack 1.20.0). */
  source?: string
}

export interface ServerPost {
  id: string
  format: Post['format']
  hook: string
  day: string | null
  time: string | null
  channels: NonNullable<Post['channels']>
  media: ServerMedia[]
  fromIdea: Post['fromIdea'] | null
  stage: Post['stage']
  /** `permalink`: where Make said the post is on that account (pack 1.13.1). */
  jobs: { channel: string; status: string; error: string | null; permalink?: string | null }[]
  caption: string
  draft: Record<string, unknown>
  metrics?: Post['metrics'] | null
  permalink?: string | null
  measuredAt?: string | null
  expiresAt?: string | null
  /** When the read-back last synced an imported post (pack 1.13.0); never set on a post Brand Base made. */
  syncedAt?: string | null
  /** Each account's latest reading (pack 1.13.1); absent from an older core. */
  readings?: Post['readings']
  /** One more on each change the server stores (`post.current_version`). */
  version?: number
}

interface ServerIdea {
  id: string
  format: Post['format']
  hook: string
  day: string | null
  why: string | null
  status: 'suggested' | 'idea'
  postId: string | null
}

/** One of the company's own events, as `brand.state` answers it: days in the brand's zone. */
export interface ServerEvent {
  id: string
  name: string
  status: 'tentative' | 'confirmed' | 'completed'
  day: string
  lastDay: string
  guestCount: number | null
}

/**
 * The events on one week's "Our events" row, each cut to the week: an event over Sunday night
 * shows in both weeks. The guests follow the name, as the demo's did; a tentative one says so.
 */
export function ourEvents(events: ServerEvent[], monday: string): CalendarEvent[] {
  const sunday = addDays(monday, 6)
  return events
    .filter((e) => e.day <= sunday && e.lastDay >= monday)
    .map((e) => {
      const first = e.day < monday ? monday : e.day
      const last = e.lastDay > sunday ? sunday : e.lastDay
      const text = [e.name, e.guestCount ? String(e.guestCount) : null].filter(Boolean).join(' · ')
      return {
        layer: 'ours',
        text: e.status === 'tentative' ? `${text} (tentative)` : text,
        col: weekdayOf(first) + 1,
        span: weekdayOf(last) - weekdayOf(first) + 1,
        eventId: e.id,
      }
    })
}

/**
 * The accounts a post went out on: those whose job is live, in its own order; with no job (an
 * imported post, or one marked posted by hand), all its accounts.
 */
export function wentOf(p: ServerPost): NonNullable<Post['channels']> {
  if (p.jobs.length === 0) return p.stage === 'posted' ? p.channels : []
  const live = new Set(p.jobs.filter((j) => j.status === 'live').map((j) => j.channel))
  return p.channels.filter((c) => live.has(c))
}

/**
 * Each account's latest reading, with the address Make answered when it posted standing in for a
 * reading's own until the read-back gives one. None when there is neither.
 */
export function readingsOf(p: ServerPost): Post['readings'] {
  const out: NonNullable<Post['readings']> = { ...p.readings }
  for (const j of p.jobs) {
    if (j.status !== 'live' || !j.permalink || (j.channel !== 'ig' && j.channel !== 'fb')) continue
    out[j.channel] = { ...out[j.channel], permalink: out[j.channel]?.permalink ?? j.permalink }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function postOf(p: ServerPost): Post {
  const failed = p.jobs.find((j) => j.status === 'failed')
  const waiting = p.jobs
    .filter((j) => j.status === 'scheduled')
    .map((j) => j.channel as NonNullable<Post['waiting']>[number])
  // A live job's error is a note, not a failure: the post went out.
  const notes = p.jobs.flatMap((j) => (j.status === 'live' && j.error ? [j.error] : []))
  const sends: NonNullable<Post['sends']> = Object.fromEntries(
    p.jobs.map((j) => [j.channel, { status: j.status, ...(j.error && { error: j.error }) }]),
  )
  return {
    id: p.id,
    format: p.format,
    hook: p.hook,
    images: p.media.map(srcOf),
    ...(p.media[0]?.duration && { duration: p.media[0].duration }),
    stage: p.stage,
    ...slotOf(p.day, p.time),
    ...(p.channels.length > 0 && { channels: p.channels }),
    ...(p.fromIdea && { fromIdea: p.fromIdea }),
    ...(p.metrics && { metrics: p.metrics }),
    ...(p.permalink && { permalink: p.permalink }),
    ...(p.measuredAt && { measuredAt: p.measuredAt }),
    ...(p.expiresAt && { expiresAt: p.expiresAt }),
    ...(readingsOf(p) && { readings: readingsOf(p) }),
    ...(p.stage === 'posted' && { wentOn: wentOf(p) }),
    ...(failed && {
      error: failed.error ?? 'It did not go out.',
      failedOn: failed.channel as Post['failedOn'],
    }),
    ...(waiting.length > 0 && { waiting }),
    ...(notes.length > 0 && { notes }),
    ...(p.jobs.length > 0 && { sends }),
  }
}

/** What the composer saved with each post: its caption and the rest of its draft. */
export type Saved = Record<
  string,
  {
    caption: string
    draft: Record<string, unknown>
    /** Each saved file that names a source, by its src as the post's `images` read it. */
    sources?: Record<string, string>
    /** The post's version on the server: a save may name it, and is refused once it moved on. */
    version?: number
  }
>

export function calendarOf(
  brandId: BrandId,
  state: BrandState,
): { posts: Post[]; weeks: Week[]; saved: Saved } {
  const all = state.posts as ServerPost[]
  const ideas = state.ideas as ServerIdea[]
  const today: string = state.today ?? todayDate()
  // Stories already out are a count in the story row, as in the demo, not posts of their own.
  const outStory = (p: ServerPost) => p.format === 'story' && p.stage === 'posted'
  const posts = all.filter((p) => !outStory(p)).map(postOf)

  const dated = [
    ...all.map((p) => p.day),
    ...ideas.map((i) => i.day),
    ...((state.shoots ?? []) as Array<{ day: string | null }>).map((s) => s.day),
  ]
    .filter((d): d is string => Boolean(d))
    .sort()
  const span = monthSpan(2, 6, today)
  // Whole months: a month cut from the run has every week its title names.
  const from = dated[0] && dated[0] < span.from ? monthOfWeek(dated[0]).from : span.from
  const to = dated.at(-1) && dated.at(-1)! > span.to ? monthOfWeek(dated.at(-1)!).to : span.to
  const skeleton = contentFor(brandId).weeks

  // A run of weeks holds hundreds of days: each day's posts and ideas are found by date.
  const postsOn = groupBy(all, (p) => p.day)
  const ideasOn = groupBy(
    ideas.filter((i) => !i.postId),
    (i) => i.day,
  )

  function fill(day: Day): Day {
    const here = postsOn.get(day.date) ?? []
    const tiles = ideasOn.get(day.date) ?? []
    const feed: FeedMark[] = [
      ...here
        .filter((p) => p.format !== 'story')
        .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
        .map((p) => ({ kind: 'post' as const, postId: p.id })),
      ...tiles
        .filter((i) => i.format !== 'story')
        .map((i) => ({
          kind: 'idea' as const,
          format: i.format as Exclude<Post['format'], 'story'>,
          hook: i.hook,
          why: i.why ?? '',
          ...(i.status === 'suggested' && { suggested: true }),
        })),
    ]
    const stories = here.filter((p) => p.format === 'story')
    const out = stories.filter(outStory)
    const planned = stories.find((p) => !outStory(p))
    const storyIdea = tiles.some((i) => i.format === 'story')
    const story: StoryMark =
      out.length > 0
        ? {
            kind: 'posted',
            image: srcOf(out[0]!.media[0] ?? { src: '', kind: 'photo' }),
            count: out.length,
          }
        : planned
          ? { kind: 'post', postId: planned.id }
          : storyIdea
            ? { kind: 'idea' }
            : { kind: 'open', draftsReady: false }
    return {
      ...day,
      story,
      ...(feed.length > 0 && { feed: feed.length === 1 ? feed[0] : feed }),
    }
  }

  // Every brand on the core shares the city's events and holidays, never a demo brand's own, even
  // one whose id a demo brand shares. Its own events are the company's, from the server.
  const own = (state.events ?? []) as ServerEvent[]
  const weeks = mondaysBetween(from, to).map((monday): Week => {
    const blank = blankWeek(monday, today)
    const demo = skeleton.find((w) => w.days[0]!.date === monday)
    const shared = demo?.events.filter((e) => e.layer === 'city' || e.layer === 'holiday')
    return {
      ...blank,
      ...(demo && { label: demo.label }),
      events: [...(shared ?? blank.events), ...ourEvents(own, monday)],
      days: blank.days.map(fill),
    }
  })
  const saved: Saved = Object.fromEntries(
    all.map((p) => {
      const named = (p.media ?? []).flatMap((m) =>
        typeof m.source === 'string' ? [[srcOf(m), m.source] as const] : [],
      )
      return [
        p.id,
        {
          caption: p.caption,
          draft: p.draft,
          ...(named.length > 0 && { sources: Object.fromEntries(named) }),
          ...(typeof p.version === 'number' && { version: p.version }),
        },
      ]
    }),
  )
  return { posts, weeks, saved }
}

/** When the brand's posts did best, as Insights draws it: the best time, five dayparts, seven days. */
export interface PostingTimes {
  /** The best daypart's time, "HH:MM". */
  best: string
  /** A weight for 09:00, 12:00, 15:00, 18:00 and 21:00; the best is 1. */
  hours: number[]
  /** A weight for each weekday, Monday first; the best is 1. */
  days: number[]
}

/** Fewer posts with numbers than this say nothing about when to post. */
const ENOUGH_POSTS = 20
/** A daypart or a weekday with fewer posts than this keeps the average. */
const ENOUGH_IN_BUCKET = 3
const DAYPARTS = ['09:00', '12:00', '15:00', '18:00', '21:00']

/**
 * The nearest of the five dayparts (09, 12, 15, 18, 21). The small hours after midnight are the
 * night before's evening, nearest 21:00, not the next morning.
 */
const daypart = (hour: number) =>
  hour < 6 ? 4 : Math.min(4, Math.max(0, Math.round((hour - 9) / 3)))

/**
 * When to post, from the brand's posts that went out with numbers (the imported Instagram and
 * TikTok posts): each post's likes, comments, shares and saves, grouped by the daypart nearest its
 * hour and by its weekday. A daypart or weekday with fewer than three posts keeps the average; the
 * others move from the average toward their own, more so the more posts they have. Views only
 * break a tie for the best daypart. Undefined with fewer than twenty such posts.
 */
export function postingTimes(serverPosts: unknown[]): PostingTimes | undefined {
  const scored = (serverPosts as ServerPost[]).flatMap((p) =>
    p.stage === 'posted' && p.metrics && p.day && p.time
      ? [
          {
            part: daypart(Number(p.time.slice(0, 2))),
            weekday: weekdayOf(p.day),
            engagement:
              (p.metrics.likes ?? 0) +
              (p.metrics.comments ?? 0) +
              (p.metrics.shares ?? 0) +
              (p.metrics.saves ?? 0),
            views: p.metrics.views ?? 0,
          },
        ]
      : [],
  )
  if (scored.length < ENOUGH_POSTS) return undefined
  const hours = weights(scored, (s) => s.part, DAYPARTS.length)
  const days = weights(scored, (s) => s.weekday, 7)
  const best = hours.reduce((b, h, i) => {
    if (!h.counted) return b
    if (b < 0 || h.value > hours[b]!.value) return i
    return h.value === hours[b]!.value && h.views > hours[b]!.views ? i : b
  }, -1)
  return {
    best: DAYPARTS[best]!,
    hours: scaled(hours.map((h) => h.value)),
    days: scaled(days.map((d) => d.value)),
  }
}

function weights<T extends { engagement: number; views: number }>(
  scored: T[],
  bucketOf: (s: T) => number,
  size: number,
) {
  const buckets = Array.from({ length: size }, (_, i) => scored.filter((s) => bucketOf(s) === i))
  const enough = (b: T[]) => b.length >= ENOUGH_IN_BUCKET
  const sum = (b: T[], key: 'engagement' | 'views') => b.reduce((n, s) => n + s[key], 0)
  // The average of the counted posts only, so a sparse bucket never outscores the best counted one.
  const counted = buckets.filter(enough).flat()
  const average = sum(counted, 'engagement') / counted.length
  return buckets.map((b) => ({
    counted: enough(b),
    value: enough(b)
      ? (sum(b, 'engagement') + ENOUGH_IN_BUCKET * average) / (b.length + ENOUGH_IN_BUCKET)
      : average,
    views: enough(b) ? sum(b, 'views') / b.length : 0,
  }))
}

/** Each weight over the largest, so the best is 1; all 1 when nothing was engaged with. */
function scaled(values: number[]) {
  const top = Math.max(...values)
  return values.map((v) => (top > 0 ? Math.round((v / top) * 100) / 100 : 1))
}

function groupBy<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const out = new Map<string, T[]>()
  for (const item of items) {
    const k = key(item)
    if (k) out.set(k, [...(out.get(k) ?? []), item])
  }
  return out
}
