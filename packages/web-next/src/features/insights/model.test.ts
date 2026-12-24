import { describe, expect, it } from 'vitest'

import { insightsUrl, viewIn } from './address'
import {
  NO_TAG,
  POST_MEASURES,
  daysIn,
  engagementRate,
  engagementsOf,
  exitRate,
  followersAt,
  followersGained,
  isDay,
  percent,
  periodOf,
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
  it('puts a post without the count last', () => {
    const [a, b, c] = [post({ metrics: { saves: 1 } }), post({}), post({ metrics: { saves: 5 } })]
    expect(sorted([a, b, c], 'saves')).toEqual([c, a, b])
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
})

describe('stories', () => {
  // Three stories as BrandWatch prints them: 21.62%, 18.45% and 18.24%.
  const seen = [
    [444, 96, 0.2162],
    [103, 19, 0.1845],
    [170, 31, 0.1824],
  ] as const
  it('count exits over the people reached, as BrandWatch does', () => {
    for (const [reach, exits, rate] of seen)
      expect(exitRate([post({ kind: 'story', metrics: { reach, exits } })])).toBeCloseTo(rate, 4)
    expect(exitRate([story('09:00', 100)])).toBeUndefined()
  })
  it('sort by it too', () => {
    const posts = seen.map(([reach, exits]) =>
      post({ kind: 'story', day: '2026-10-01', metrics: { reach, exits } }),
    )
    expect(sorted(posts, 'exits').map((p) => p.metrics.reach)).toEqual([444, 103, 170])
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

  it('does not call a sum a rise where the time before lacks the counts', () => {
    const thin = [
      ...posts,
      post({ day: '2026-09-26', metrics: { likes: 50 } }),
      post({ day: '2026-09-27', metrics: { likes: 50 } }),
    ]
    const scene = sceneOf(list({ posts: thin }), period, { tag: null, show: 'posts' })
    expect(figureOf(reach, scene)).toEqual({ measure: reach, now: 300 })
  })

  it('says nothing of a fall as small as the posts not counted yet', () => {
    const ten = (day: string, known: number) =>
      Array.from({ length: 10 }, (_, i) => post({ day, metrics: i < known ? { reach: 1000 } : {} }))
    const all = [...ten('2026-10-05', 9), ...ten('2026-09-25', 10)]
    const scene = sceneOf(list({ posts: all }), period, { tag: null, show: 'posts' })
    expect(figureOf(reach, scene)).toEqual({ measure: reach, now: 9000 })
  })

  it('keeps the time before for a brand that posted nothing now, so a total shows the fall', () => {
    const quiet = list({ posts: [post({ day: period.before.from })] })
    const scene = sceneOf(quiet, period, { tag: null, show: 'posts' })
    expect(scene.posts).toHaveLength(0)
    expect(scene.postsBefore).toHaveLength(1)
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
