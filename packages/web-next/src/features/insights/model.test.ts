import { describe, expect, it } from 'vitest'

import { addDays } from '@/lib/dates'

import { insightsUrl, viewIn, type InsightsView } from './address'
import { layoutIn } from './arrange'
import {
  accountRows,
  against,
  boardOf,
  gaugesFor,
  ranked,
  ratioWords,
  stand,
  tagRows,
  usualFor,
  type Gauge,
} from './board'
import {
  FEED,
  NO_TAG,
  engagementRate,
  engagementsOf,
  exitRate,
  followersAt,
  percent,
  short,
  sinceOf,
  tagged,
  wholeSince,
  type InsightLabel,
  type InsightList,
  type InsightPost,
  type Metrics,
} from './model'
import { countsIn, sheetOf } from './report-model'
import {
  addMonths,
  asPeriod,
  askFrom,
  daysIn,
  isDay,
  oldest,
  reachable,
  row,
  shift,
  spanAt,
  spanLabel,
  spanName,
  versusSpan,
  type Span,
} from './periods'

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
  it('takes a whole day, a week from Monday to Sunday, or a calendar month', () => {
    expect(spanAt('day', today)).toEqual({ from: today, to: today })
    expect(spanAt('week', today)).toEqual({ from: '2026-10-05', to: '2026-10-11' })
    expect(spanAt('month', '2026-02-10')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
  })
  it('steps to the one before or after, whatever their lengths', () => {
    expect(shift('month', spanAt('month', '2026-03-01'), -1)).toEqual(spanAt('month', '2026-02-01'))
    expect(shift('month', spanAt('month', '2025-12-01'), 1)).toEqual(spanAt('month', '2026-01-01'))
    expect(shift('custom', { from: '2026-09-01', to: '2026-09-10' }, -1)).toEqual({
      from: '2026-08-22',
      to: '2026-08-31',
    })
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28')
  })
  it('keeps the oldest month, though it starts before the numbers can', () => {
    expect(row('month', spanAt('month', oldest(today)), today)).toEqual([
      spanAt('month', oldest(today)),
    ])
  })
  it('draws twelve side by side up to the latest, and back to an older one', () => {
    const now = row('month', spanAt('month', '2026-08-01'), today)
    expect(now).toHaveLength(12)
    expect(now.at(-1)).toEqual(spanAt('month', today))
    const then = row('month', spanAt('month', '2025-06-01'), today)
    expect(then.at(-1)).toEqual(spanAt('month', '2025-06-01'))
    // Exactly as far back as the chart is long: still up to the latest.
    expect(row('month', spanAt('month', '2025-11-01'), today).at(-1)).toEqual(
      spanAt('month', today),
    )
  })
  it('compares with the time before, or with dates a person chose, up to today', () => {
    const sep = spanAt('month', '2026-09-01')
    const at = (v: Parameters<typeof versusSpan>[0]) => versusSpan(v, sep, today)
    expect(at('year')).toEqual({ from: '2025-09-01', to: '2026-08-31' })
    expect(at({ from: '2026-01-15', to: '2026-12-15' })).toEqual({ from: '2026-01-15', to: today })
  })
  it('never asks for more than the core gives', () => {
    const floor = oldest(today) // 29 Jul 2024
    expect(daysIn({ from: floor, to: today })).toBe(800)
    // The month the floor is in is cut; one wholly before it, or still to come, is out of reach.
    expect(reachable(spanAt('month', floor), today)).toEqual({ from: floor, to: '2024-07-31' })
    expect(reachable({ from: '2023-01-01', to: '2023-12-31' }, today)).toBeUndefined()
    expect(reachable({ from: '2027-01-01', to: '2027-01-31' }, today)).toBeUndefined()
    // Never back to front near the floor.
    expect(versusSpan('year', spanAt('month', floor), today)).toBeUndefined()
    expect(versusSpan('year', spanAt('month', '2024-08-01'), today)).toEqual({
      from: floor,
      to: '2024-07-31',
    })
  })
  it('asks from one of a few days, so a step back seldom asks again', () => {
    expect(askFrom('2026-05-01', today)).toBe('2026-05-01')
    expect(askFrom('2026-04-30', today)).toBe('2025-05-01')
    expect(askFrom('2025-10-01', today)).toBe('2025-05-01')
    expect(askFrom('2025-04-30', today)).toBe(oldest(today))
    expect(askFrom('2020-01-01', today)).toBe(oldest(today))
  })
  it('knows a month, a week or a day picked on the calendar', () => {
    const at = (from: string, to: string) => asPeriod({ from, to }, today)
    expect(at('2026-08-01', '2026-08-31')).toMatchObject({ by: 'month', at: '2026-08-01' })
    expect(at('2026-10-01', today)).toMatchObject({ by: 'month', at: undefined })
    expect(at('2026-09-07', '2026-09-13')).toMatchObject({ by: 'week', at: '2026-09-07' })
    expect(at('2026-09-07', '2026-09-07')).toMatchObject({ by: 'day', at: '2026-09-07' })
    expect(at('2026-01-14', '2026-09-12')).toMatchObject({ by: 'custom' })
  })
  it('names a span once per month and year', () => {
    expect(spanLabel({ from: '2026-10-01', to: '2026-10-06' })).toBe('1 – 6 Oct')
    expect(spanLabel({ from: '2026-09-28', to: '2026-10-04' })).toBe('28 Sep – 4 Oct')
    expect(spanLabel({ from: '2025-12-28', to: '2026-01-03' })).toBe('28 Dec 2025 – 3 Jan 2026')
    const names: [string, string, string][] = [
      ['2026-09-01', '2026-09-30', 'September 2026'],
      ['2026-01-01', '2026-08-31', 'Jan – Aug 2026'],
      ['2025-09-01', '2026-08-31', 'Sep 2025 – Aug 2026'],
      ['2026-01-15', '2026-08-15', '15 Jan – 15 Aug'],
      ['2025-01-15', '2025-08-15', '15 Jan – 15 Aug 2025'],
      ['2026-10-01', '2026-10-01', 'Thu 1 Oct'],
      // The month's first days are days, not the month.
      ['2026-10-01', today, '1 – 6 Oct'],
      ['2026-01-01', today, 'Jan – Oct 2026'],
    ]
    for (const [from, to, name] of names) expect(spanName({ from, to }, today)).toBe(name)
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
  it('counts reposts where BrandWatch gives them, and leaves its engagements as they are', () => {
    const p = post({ metrics: { engagements: 95, interactions: 100, reach: 1000 } })
    expect(engagementRate([p])).toBeCloseTo(0.1)
    expect(engagementsOf(p)).toBe(95)
    // Read again by the platform after the import: BrandWatch's number is the older one.
    const later = post({ metrics: { engagements: 400, interactions: 20, reach: 5000 } })
    expect(engagementRate([later])).toBeCloseTo(0.08)
  })
})

describe('tags', () => {
  const posts = [
    post({ labels: ['food'], metrics: { likes: 10, reach: 100 } }),
    post({ labels: ['food', 'staff'], metrics: { likes: 30, reach: 100 } }),
    post({}),
    // A tag the company no longer has is no tag.
    post({ labels: ['gone'] }),
  ]
  const labels = [label('food'), label('staff')]
  it('filters by one tag, or by none', () => {
    expect(tagged(posts, 'staff', labels)).toHaveLength(1)
    expect(tagged(posts, NO_TAG, labels)).toHaveLength(2)
    expect(tagged(posts, null, labels)).toHaveLength(4)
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
})

describe('against the average', () => {
  const today = '2026-10-06'
  const period = spanAt('month', '2026-09-01')
  const versus = { from: '2026-06-01', to: '2026-08-31' } // 92 days
  const at = (posts: InsightPost[], more: Partial<InsightList> = {}, v: Span = versus) =>
    boardOf(list({ posts, ...more }), { by: 'month', period, versus: v, show: FEED, tag: null })
  const gauge = (id: string): Gauge => gaugesFor(FEED, 'month', []).find((g) => g.id === id)!
  const seen = (day: string, reach: number, likes = 0, more: Partial<InsightPost> = {}) =>
    post({ day, metrics: { reach, likes }, ...more })

  it('is per post, so a longer range is not a larger average', () => {
    const b = at([
      seen('2026-09-05', 600),
      ...['2026-06-10', '2026-07-10', '2026-08-10'].map((d) => seen(d, 400)),
    ])
    expect(stand(gauge('reach'), b)).toMatchObject({ now: 600, usual: 400 })
    expect(ratioWords(stand(gauge('reach'), b).a!)).toBe('1.5× average')
  })
  it('says how often as a pace, over the days each channel is known for', () => {
    const daily = (from: number, to: number, channel: 'ig' | 'fb') =>
      Array.from({ length: to - from + 1 }, (_, i) =>
        post({ channel, day: `2026-08-${String(from + i).padStart(2, '0')}` }),
      )
    const b = at([...daily(1, 31, 'ig'), ...daily(25, 31, 'fb')], {
      since: { posts: { ig: '2026-08-01', fb: '2026-08-25' }, stories: {} },
    })
    expect(stand(gauge('pace'), b).usual).toBeCloseTo(14)
    expect(b.versus).toEqual({ from: '2026-08-01', to: '2026-08-31' })
  })
  it('does not multiply a week that has only begun, and does not judge it', () => {
    const b = boardOf(list({ posts: [post({ day: '2026-10-05' }), post({ day: '2026-09-29' })] }), {
      by: 'week',
      period: { from: '2026-10-05', to: today },
      versus: { from: '2026-09-28', to: '2026-10-04' },
      show: FEED,
      tag: null,
    })
    expect(stand(gauge('pace'), b)).toEqual({ now: 1, usual: 1, a: undefined })
  })
  const each = (from: string, count: number, channel: 'ig' | 'fb', reach: number) =>
    Array.from({ length: count }, (_, i) =>
      post({ channel, day: addDays(from, i), metrics: { reach, likes: reach / 20 } }),
    )
  it('does not judge by an account whose numbers start too late to compare', () => {
    // Instagram never changes; Facebook, small, is connected on 1 September.
    const b = at([...each('2026-06-01', 122, 'ig', 1000), ...each('2026-09-01', 30, 'fb', 200)], {
      since: { posts: { ig: '2026-06-01', fb: '2026-09-01' }, stories: {} },
    })
    expect(b.left).toEqual(['fb'])
    for (const id of ['rate', 'reach', 'pace']) expect(stand(gauge(id), b).a?.side).toBe('same')
    expect(b.posts).toHaveLength(60)
    expect(usualFor(b, b.posts.find((p) => p.channel === 'fb')!)).toEqual([])
    expect(usualFor(b, b.posts.find((p) => p.channel === 'ig')!)).toHaveLength(92)
  })
  it('takes the average over the days all accounts share', () => {
    // Facebook, small, joins with three quarters of the compared dates still to come.
    const from = '2025-09-01'
    const b = at(
      [...each(from, 395, 'ig', 1000), ...each('2025-12-01', 304, 'fb', 200)],
      { since: { posts: { ig: from, fb: '2025-12-01' }, stories: {} } },
      { from, to: '2026-08-31' },
    )
    expect(b.left).toEqual([])
    // Each post stands beside its own platform's posts, as in the accounts card.
    expect(new Set(usualFor(b, seen('2026-09-05', 1)).map((p) => p.channel))).toEqual(
      new Set(['ig']),
    )
    expect(b.versus).toEqual({ from: '2025-12-01', to: '2026-08-31' })
    for (const id of ['rate', 'reach', 'pace']) expect(stand(gauge(id), b).a?.side).toBe('same')
  })
  it('is not thrown by an account that never posted', () => {
    const b = at([...each('2026-06-01', 122, 'ig', 1000), ...each('2026-09-01', 30, 'fb', 200)], {
      since: { posts: { ig: '2026-06-01', fb: '2026-09-01', tt: '2025-01-01' }, stories: {} },
    })
    expect(b.left).toEqual(['fb'])
  })
  it('does not judge a pace by less than a week', () => {
    const b = at(each('2026-08-01', 61, 'ig', 100), {}, { from: '2026-08-01', to: '2026-08-02' })
    expect(stand(gauge('pace'), b)).toMatchObject({ usual: undefined, a: undefined })
    expect(stand(gauge('reach'), b).a?.side).toBe('same')
  })
  it('compares with nothing before the numbers start', () => {
    const b = at([seen('2026-09-05', 600)], {
      since: { posts: { ig: '2026-09-02' }, stories: {} },
    })
    expect(b.versus).toBeUndefined()
    expect(stand(gauge('reach'), b)).toEqual({ now: 600, usual: undefined, a: undefined })
  })
  it('counts posts and stories apart', () => {
    const both = [seen('2026-09-05', 1), post({ day: '2026-09-05', kind: 'story' })]
    expect(at(both).posts).toHaveLength(1)
  })
  it('calls less of it good news for people who leave', () => {
    expect(against({ lower: true }, 0.08, 0.1)).toMatchObject({ side: 'below', tone: 'good' })
    expect(against({}, 0.08, 0.1)).toMatchObject({ side: 'below', tone: 'bad' })
    expect(against({}, 0.102, 0.1)).toMatchObject({ side: 'same', tone: 'even' })
    expect(against({}, 1, 0)).toBeUndefined()
    const say = (n: number) => ratioWords(against({}, n, 100)!)
    expect([58, 101, 112, 180, 200, 3000].map(say)).toEqual([
      '42% below average',
      'Average',
      '12% above average',
      '1.8× average',
      '2× average',
      'Over 10× average',
    ])
  })
  it('puts the best first, fewest who leave for stories, and one with no number last', () => {
    const [a, b, c] = [seen('2026-09-01', 100, 9), seen('2026-09-02', 100, 1), post({})]
    expect(ranked([c!, b!, a!], gauge('rate'))).toEqual([a, b, c])
    expect(ranked([c!, a!, b!], gauge('rate'), 'worst')).toEqual([b, a, c])
    const exits = gaugesFor(['stories'], 'month', []).find((g) => g.id === 'exits')!
    const left = (n: number) => post({ kind: 'story', metrics: { reach: 100, exits: n } })
    const [few, many] = [left(3), left(30)]
    expect(ranked([many, few], exits)).toEqual([few, many])
  })
  it('puts the tag that does best first and the posts with none last', () => {
    const b = at(
      [
        seen('2026-09-01', 100, 2, { labels: ['food'] }),
        seen('2026-09-02', 100, 2, { labels: ['food'] }),
        seen('2026-09-03', 100, 9, { labels: ['staff'] }),
        seen('2026-09-04', 100, 50),
      ],
      { labels: [label('food'), label('staff'), label('unused')] },
    )
    expect(tagRows(b, gauge('rate')).map((r) => [r.id, r.count])).toEqual([
      ['staff', 1],
      ['food', 2],
      [NO_TAG, 1],
    ])
  })
  it('holds each account to its own average', () => {
    const fb = { channel: 'fb' as const }
    const b = at(
      [
        seen('2026-09-01', 1000),
        seen('2026-08-01', 1000),
        seen('2026-09-01', 200, 0, fb),
        seen('2026-08-01', 100, 0, fb),
      ],
      { since: { posts: { ig: '2025-01-01', fb: '2025-01-01' }, stories: {} } },
    )
    expect(accountRows(b, gauge('reach')).map((r) => [r.channel, r.a!.side])).toEqual([
      ['ig', 'same'],
      ['fb', 'above'],
    ])
  })
  it('reads by engagements where a platform gives no reach', () => {
    const blind = [post({ metrics: { likes: 4 } })]
    expect(gaugesFor(FEED, 'month', blind).map((g) => g.id)).toEqual([
      'engagements',
      'likes',
      'pace',
    ])
  })
})

describe('the cards', () => {
  it('stand in the kept order, with one that is new to it at the end', () => {
    expect(layoutIn('{"order":["topics","gone","best"],"hidden":["best","gone"]}')).toEqual({
      order: ['topics', 'best', 'verdict', 'accounts'],
      hidden: ['best'],
    })
    for (const broken of [null, '', '{', 'null', '{"order":3}'])
      expect(layoutIn(broken)).toEqual({
        order: ['verdict', 'best', 'topics', 'accounts'],
        hidden: [],
      })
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
  it('keep the tenth of a small average, and none on a count', () => {
    expect([0, 0.01, 0.2, 1, 3.44, 9.96, 12.4].map(short)).toEqual([
      '0',
      '<0.1',
      '0.2',
      '1',
      '3.4',
      '10',
      '12',
    ])
  })
  it('give a small rate its tenth', () => {
    expect([0, 0.0002, 0.0523, 0.684].map(percent)).toEqual(['0.0%', '<0.1%', '5.2%', '68.4%'])
  })
})

describe('the address', () => {
  it('leaves the defaults out and comes back the same', () => {
    expect(insightsUrl({ by: 'month', versus: 'year', show: FEED })).toBe('/insights')
    const span = { from: '2026-01-15', to: '2026-08-15' }
    const views: InsightsView[] = [
      { by: 'week', at: '2026-09-07', versus: 'year', show: ['stories'], on: 'ig' },
      { by: 'custom', span, versus: span, show: FEED },
      { by: 'month', versus: 'none', show: ['posts', 'reels', 'stories'] },
      { by: 'month', versus: 'none', show: ['reels'] },
    ]
    for (const v of views)
      expect(viewIn(new URLSearchParams(insightsUrl(v).split('?')[1]))).toEqual({
        at: undefined,
        on: undefined,
        span: undefined,
        ...v,
      })
  })
  it('drops what it does not know', () => {
    expect(
      viewIn(
        new URLSearchParams('by=x&on=yt&show=z&at=2026-02-31&dates=2026-03-01..2026-02-01&with=q'),
      ),
    ).toEqual({ by: 'month', versus: 'year', show: FEED })
  })
})

describe('the spreadsheet', () => {
  it('never holds a formula, and quotes what would break a line', () => {
    const board = boardOf(
      list({
        posts: [post({ caption: '=1+1, "a"\nb', metrics: { reach: 1000, likes: 45 } })],
      }),
      {
        by: 'month',
        period: { from: '2026-10-01', to: '2026-10-06' },
        show: FEED,
        tag: null,
      },
    )
    const parts = [{ brand: { id: 'b', name: 'B' }, board }]
    const sheet = sheetOf(parts, countsIn(parts))
    expect(sheet).toContain(`"'=1+1, ""a""\nb"`)
    expect(sheet).toContain('4.50%')
  })
})

describe('the average with stories in the mix', () => {
  it('starts where both are known', () => {
    const l = { since: { posts: { ig: '2025-01-01' }, stories: { ig: '2026-03-01' } } } as const
    expect(sinceOf(l, ['posts', 'reels', 'stories'])).toEqual({ ig: '2025-01-01' })
    expect(wholeSince(l, ['posts', 'reels', 'stories'])).toEqual({ ig: '2026-03-01' })
    expect(wholeSince(l, FEED)).toEqual({ ig: '2025-01-01' })
  })
})
