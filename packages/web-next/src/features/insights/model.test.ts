import { describe, expect, it } from 'vitest'

import { insightsUrl, viewIn } from './address'
import {
  NO_TAG,
  POST_MEASURES,
  daysIn,
  engagementRate,
  engagementsOf,
  followersAt,
  followersGained,
  isDay,
  keptOf,
  keptOver,
  largestDrop,
  percent,
  periodOf,
  runsOf,
  runsWith,
  series,
  short,
  sorted,
  spanLabel,
  tagMix,
  tagged,
  type InsightLabel,
  type InsightList,
  type InsightPost,
  type Metrics,
} from './model'
import { figureOf } from './parts'
import { sceneOf } from './scene'

let n = 0
const post = (p: Partial<InsightPost>): InsightPost => ({
  at: `${p.day ?? '2026-10-01'}T${p.time ?? '12:00'}:00+08:00`,
  channel: 'ig',
  key: `k${n++}`,
  kind: 'photo',
  day: '2026-10-01',
  time: '12:00',
  caption: '',
  permalink: null,
  cover: null,
  metrics: {},
  measuredAt: null,
  labels: [],
  ...p,
})
const story = (time: string, reach?: number, day = '2026-10-01') =>
  post({ kind: 'story', time, day, metrics: reach === undefined ? {} : { reach } })
const label = (id: string, group = ''): InsightLabel => ({ id, group, name: id, colour: null })
const list = (l: Partial<InsightList>): InsightList => ({
  posts: [],
  days: [],
  labels: [],
  since: { posts: { ig: '2025-01-01' }, stories: { ig: '2025-01-01' } },
  ...l,
})

describe('periods', () => {
  const today = '2026-10-06' // a Tuesday
  it('ends the last seven days today, and compares with the seven before', () => {
    expect(periodOf('7d', today)).toMatchObject({
      from: '2026-09-30',
      to: '2026-10-06',
      before: { from: '2026-09-23', to: '2026-09-29' },
    })
  })
  it('takes last week from Monday to Sunday', () => {
    expect(periodOf('last-week', today)).toMatchObject({ from: '2026-09-28', to: '2026-10-04' })
  })
  it('compares the month so far with the same days of the month before', () => {
    expect(periodOf('month', today)).toMatchObject({
      from: '2026-10-01',
      before: { from: '2026-09-01', to: '2026-09-06' },
    })
    // 31 March has no 31 February: the month before is all of February, and not a day of March.
    expect(periodOf('month', '2026-03-31').before).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })
  it('compares last month with the whole month before it, over a new year too', () => {
    expect(periodOf('last-month', '2026-01-10')).toMatchObject({
      from: '2025-12-01',
      to: '2025-12-31',
      before: { from: '2025-11-01', to: '2025-11-30' },
    })
  })
  it('puts two days set by hand in order, and never asks for more than the core gives', () => {
    expect(periodOf('custom', today, { from: '2026-09-10', to: '2026-09-01' })).toMatchObject({
      from: '2026-09-01',
      to: '2026-09-10',
    })
    for (const p of [
      periodOf('custom', today, { from: '2020-01-01', to: today }),
      periodOf('year', today),
    ])
      expect(daysIn({ from: p.before.from, to: p.to })).toBeLessThanOrEqual(800)
  })
  it('names a span once per month and year', () => {
    expect(spanLabel({ from: '2026-10-01', to: '2026-10-06' })).toBe('1 – 6 Oct')
    expect(spanLabel({ from: '2026-09-28', to: '2026-10-04' })).toBe('28 Sep – 4 Oct')
    expect(spanLabel({ from: '2025-12-28', to: '2026-01-03' })).toBe('28 Dec 2025 – 3 Jan 2026')
  })
  it('knows a real day', () => {
    expect(isDay('2026-02-28')).toBe(true)
    expect(isDay('2026-02-31')).toBe(false)
    expect(isDay('nope')).toBe(false)
  })
})

describe('the engagement rate', () => {
  it('takes the platform’s own total, else the four actions it gave', () => {
    expect(engagementsOf(post({ metrics: { engagements: 9, likes: 100 } }))).toBe(9)
    expect(engagementsOf(post({ metrics: { likes: 4, saves: 2 } }))).toBe(6)
    expect(engagementsOf(post({ metrics: { reach: 100 } }))).toBeUndefined()
  })
  it('is all engagements over all reach, leaving out a post that lacks either', () => {
    expect(
      engagementRate([
        post({ metrics: { likes: 10, reach: 100 } }),
        post({ metrics: { likes: 10, reach: 900 } }),
        post({ metrics: { likes: 5000 } }),
        post({ metrics: { reach: 5000 } }),
      ]),
    ).toBeCloseTo(0.02)
    expect(engagementRate([post({ metrics: { likes: 3 } })])).toBeUndefined()
  })
})

describe('tags', () => {
  const posts = [
    post({ labels: ['food'], metrics: { likes: 10, reach: 100 } }),
    post({ labels: ['food', 'staff'], metrics: { likes: 30, reach: 100 } }),
    post({}),
    post({}),
  ]
  it('splits the posts, the most used first and the posts with none last', () => {
    const rows = tagMix(posts, [label('staff'), label('food'), label('unused')])
    expect(rows.map((r) => [r.label?.id ?? null, r.count, r.share])).toEqual([
      ['food', 2, 0.5],
      ['staff', 1, 0.25],
      [null, 2, 0.5],
    ])
    expect(rows[0]!.rate).toBeCloseTo(0.2)
  })
  it('keeps the tags of one group together', () => {
    const rows = tagMix(
      [post({ labels: ['a', 'b'] }), post({ labels: ['a', 'b'] }), post({ labels: ['a', 'c'] })],
      [label('a', 'Topic'), label('b', 'Campaign'), label('c', 'Topic')],
    )
    expect(rows.map((r) => r.label!.id)).toEqual(['a', 'c', 'b'])
  })
  it('averages the reach over the ones that have one', () => {
    const rows = tagMix(
      [post({ labels: ['a'], metrics: { reach: 1000 } }), post({ labels: ['a'] })],
      [label('a')],
    )
    expect(rows[0]!.reach).toBe(1000)
  })
  it('filters by one tag, or by none', () => {
    expect(tagged(posts, 'staff')).toHaveLength(1)
    expect(tagged(posts, NO_TAG)).toHaveLength(2)
    expect(tagged(posts, null)).toHaveLength(4)
  })
})

describe('sorting', () => {
  it('puts a post without the count last, both ways round', () => {
    const [a, b, c] = [post({ metrics: { saves: 1 } }), post({}), post({ metrics: { saves: 5 } })]
    expect(sorted([a, b, c], 'saves')).toEqual([c, a, b])
    expect(sorted([a, b, c], 'saves', true)).toEqual([a, c, b])
  })
})

describe('the chart', () => {
  const posts = POST_MEASURES.find((m) => m.id === 'posts')!
  it('steps by day, by week, then by month, and covers the period exactly', () => {
    for (const [from, to, steps] of [
      ['2026-10-01', '2026-10-06', 6],
      ['2026-07-09', '2026-10-06', 14], // Thu – Sun, 12 weeks, Mon – Tue
      ['2025-10-07', '2026-10-06', 13],
    ] as const) {
      const out = series(posts, [], [], { from, to })
      expect(out).toHaveLength(steps)
      expect([out[0]!.from, out.at(-1)!.to]).toEqual([from, to])
    }
  })
  it('counts each post in one step only', () => {
    const all = [
      post({ day: '2026-07-12' }),
      post({ day: '2026-07-13' }),
      post({ day: '2026-10-06' }),
    ]
    const out = series(posts, all, [], { from: '2026-07-09', to: '2026-10-06' })
    expect(out.map((s) => s.count).reduce((a, b) => a + b)).toBe(3)
    expect(out.slice(0, 2).map((s) => s.count)).toEqual([1, 1])
  })
})

describe('followers', () => {
  it('adds up each channel’s last known count', () => {
    const day = (channel: 'ig' | 'fb', d: string, followers?: number) => ({
      channel,
      day: d,
      metrics: (followers === undefined ? {} : { followers }) as Metrics,
    })
    const days = [
      day('ig', '2026-10-01', 100),
      day('ig', '2026-10-02', 110),
      day('ig', '2026-10-03'),
      day('fb', '2026-10-01', 40),
    ]
    expect(followersAt(days, { from: '2026-10-01', to: '2026-10-06' })).toBe(150)
    expect(followersAt(days, { from: '2026-10-05', to: '2026-10-06' })).toBeUndefined()
  })
})

describe('followers gained', () => {
  it('leaves out a channel whose count starts or ends between the two spans', () => {
    const on = (channel: 'ig' | 'fb', day: string, followers: number) => ({
      channel,
      day,
      metrics: { followers },
    })
    const days = [
      on('ig', '2026-09-20', 10_000),
      on('fb', '2026-09-20', 8000),
      on('ig', '2026-10-02', 10_100),
    ]
    const now = { from: '2026-10-01', to: '2026-10-06' }
    const before = { from: '2026-09-15', to: '2026-09-30' }
    expect(followersGained(days, now, before)).toBe(100)
    expect(followersGained(days.slice(1, 2), now, before)).toBeUndefined()
  })
  it('stand in the chart until the next count', () => {
    const followers = POST_MEASURES.find((m) => m.id === 'followers')!
    const days = [{ channel: 'ig' as const, day: '2026-10-01', metrics: { followers: 100 } }]
    expect(
      series(followers, [], days, { from: '2026-10-01', to: '2026-10-03' }).map((s) => s.value),
    ).toEqual([100, 100, 100])
  })
})

describe('a day’s stories', () => {
  it('keep their order inside one minute, whatever order they came in', () => {
    const at = (s: string, reach: number) => ({
      ...story('09:00', reach),
      at: `2026-10-01T01:00:${s}Z`,
    })
    const [run] = runsOf([at('40', 400), at('20', 700), at('05', 1000)])
    expect(run!.frames.map((f) => f.metrics.reach)).toEqual([1000, 700, 400])
  })
  it('show whole for a tag, since the tagged ones alone do not say who stayed', () => {
    const all = [story('09:00', 100), story('10:00', 80), story('11:00', 40)]
    const [run] = runsWith(all, [all[1]!])
    expect(run!.frames).toHaveLength(3)
    expect(runsWith(all, [])).toEqual([])
  })
  it('run in the order they went out, the newest day first', () => {
    const runs = runsOf([
      story('12:00', 80),
      story('09:00', 100),
      story('10:00', 50, '2026-10-02'),
      post({}),
    ])
    expect(runs.map((r) => [r.day, r.frames.map((f) => f.time)])).toEqual([
      ['2026-10-02', ['10:00']],
      ['2026-10-01', ['09:00', '12:00']],
    ])
  })
  it('say how many stayed to the last, and where most left', () => {
    const [run] = runsOf([story('09:00', 100), story('10:00', 90), story('11:00', 60)])
    expect(keptOf(run!)).toBeCloseTo(0.6)
    expect(largestDrop(run!)).toBe(1)
  })
  it('say nothing of a single story or an unknown reach, and never more than all', () => {
    expect(keptOf(runsOf([story('09:00', 100)])[0]!)).toBeUndefined()
    const unknown = runsOf([story('09:00'), story('10:00', 5)])[0]!
    expect(keptOf(unknown)).toBeUndefined()
    expect(largestDrop(unknown)).toBeUndefined()
    const grew = runsOf([story('09:00', 100), story('10:00', 300)])
    expect(keptOf(grew[0]!)).toBe(1)
    expect(largestDrop(grew[0]!)).toBeUndefined()
    expect(keptOver([...grew, ...runsOf([story('09:00', 100), story('10:00', 50)])])).toBeCloseTo(
      0.75,
    )
  })
})

describe('what is on show', () => {
  const period = periodOf('7d', '2026-10-06')
  const posts = [
    post({ day: '2026-10-05', metrics: { reach: 300 } }),
    post({ day: '2026-09-25', metrics: { reach: 100 } }),
    story('09:00', 50, '2026-10-05'),
  ]
  const reach = POST_MEASURES.find((m) => m.id === 'reach')!
  it('counts posts and stories apart', () => {
    const at = { tag: null, on: undefined }
    expect(sceneOf(list({ posts }), period, { ...at, show: 'posts' }).posts).toHaveLength(1)
    expect(sceneOf(list({ posts }), period, { ...at, show: 'stories' }).posts).toHaveLength(1)
  })
  it('compares only with a time that is known in full', () => {
    const at = { tag: null, show: 'posts' as const }
    expect(figureOf(reach, sceneOf(list({ posts }), period, at)).move).toEqual({
      up: true,
      text: '200%',
      good: true,
    })
    // The history starts inside the time before: a rise would only be the start of the record.
    const young = list({ posts, since: { posts: { ig: '2026-09-25' }, stories: {} } })
    expect(figureOf(reach, sceneOf(young, period, at))).toEqual({ measure: reach, now: 300 })
    // Another channel's long history says nothing of this one's.
    const tiktok = list({
      posts: posts.map((p) => ({ ...p, channel: 'tt' as const })),
      since: { posts: { ig: '2025-01-01', tt: '2026-09-25' }, stories: {} },
    })
    expect(sceneOf(tiktok, period, at).postsBefore).toBeUndefined()
  })
})

describe('words', () => {
  it('shorten a number without hiding a thousand', () => {
    expect([480, 4210, 12_000, 18_420, 999_960, 2_240_000].map(short)).toEqual([
      '480',
      '4,210',
      '12k',
      '18.4k',
      '1m',
      '2.2m',
    ])
  })
  it('give a small rate its tenth', () => {
    expect([0.0523, 0.684].map(percent)).toEqual(['5.2%', '68%'])
  })
})

describe('the address', () => {
  it('leaves the defaults out and comes back the same', () => {
    expect(insightsUrl({ period: 'month', show: 'posts' })).toBe('/insights')
    for (const v of [
      { period: 'last-week', show: 'stories', on: 'ig' },
      { period: 'custom', from: '2026-09-01', to: '2026-09-10', show: 'posts', on: undefined },
    ] as const)
      expect(viewIn(new URLSearchParams(insightsUrl(v).split('?')[1]))).toEqual(v)
  })
  it('drops what it does not know', () => {
    expect(
      viewIn(new URLSearchParams('period=x&on=yt&show=z&from=2026-02-31&to=2026-03-01')),
    ).toEqual({ period: 'month', on: undefined, show: 'posts' })
  })
})
