import { describe, expect, it } from 'vitest'

import type { RosterPerson } from '@/data/roster'

import {
  byYear,
  filterHandles,
  filterRoster,
  followersOf,
  hiddenKey,
  inSize,
  nichesOf,
  rateOf,
  reachOf,
  savedHandles,
  tagOf,
} from './model'

const person = (name: string, handle: string, brands: string[] = []): RosterPerson => ({
  id: name,
  orgId: 'co',
  slug: name.toLowerCase(),
  name,
  category: null,
  status: 'prospect',
  notes: '',
  accounts: [
    { platform: 'instagram', handle, followers: 10, engagement: null, url: null, picture: null },
  ],
  brands,
})

describe('the Creators page', () => {
  it('prints followers short', () => {
    expect([980, 1250, 12_600, 1_200_000, null].map(followersOf)).toEqual([
      '980',
      '1.3K',
      '13K',
      '1.2M',
      '',
    ])
  })

  it('lists each brand’s saved Instagram handles once per company, without the ones on the roster', () => {
    const handles = savedHandles(
      { casa: ['@Ana.Cooks', '@casanostrasg', '@bad handle'], temper: ['@casanostrasg', '@x.y'] },
      () => 'co',
      [person('Ana', 'ana.cooks')],
      [{ orgId: 'co', handle: 'casanostrasg', name: 'Casa Nostra', picture: null, followers: 5 }],
    )
    expect(handles).toEqual([
      {
        orgId: 'co',
        handle: 'casanostrasg',
        name: 'Casa Nostra',
        picture: null,
        followers: 5,
        brands: ['casa', 'temper'],
        hidden: false,
      },
      {
        orgId: 'co',
        handle: 'x.y',
        name: null,
        picture: null,
        followers: null,
        brands: ['temper'],
        hidden: false,
      },
    ])
    const all = { query: '', brand: 'all', status: 'all' as const }
    expect(filterHandles(handles, { ...all, query: 'nostra' }).map((h) => h.handle)).toEqual([
      'casanostrasg',
    ])
    expect(filterHandles(handles, { ...all, brand: 'casa' })).toHaveLength(1)
    // A saved handle has no status of its own: it counts as active, never as past.
    expect(filterHandles(handles, { ...all, status: 'active' })).toEqual(handles)
    expect(filterHandles(handles, { ...all, status: 'past' })).toEqual([])
  })

  it('finds a person by a word of the name or a handle, and filters by brand and status', () => {
    const people = [person('Lee Ann Ong', 'leeann.eats', ['casa']), person('Zoe', 'zoe.at.home')]
    const all = { query: '', brand: 'all', status: 'all' as const }
    // "ann" starts a word of Lee Ann Ong's name; "home" is inside Zoe's handle.
    expect(filterRoster(people, { ...all, query: 'ann' }).map((p) => p.name)).toEqual([
      'Lee Ann Ong',
    ])
    expect(filterRoster(people, { ...all, query: 'home' }).map((p) => p.name)).toEqual(['Zoe'])
    expect(filterRoster(people, { ...all, query: '@leeann' }).map((p) => p.name)).toEqual([
      'Lee Ann Ong',
    ])
    expect(filterRoster(people, { ...all, brand: 'casa' }).map((p) => p.name)).toEqual([
      'Lee Ann Ong',
    ])
    expect(filterRoster(people, { ...all, status: 'past' })).toEqual([])
    // A prospect from the old roster counts as active: the filter has Active and Past only.
    expect(filterRoster(people, { ...all, status: 'active' }).map((p) => p.status)).toContain(
      'prospect',
    )
  })

  it('finds a person by a word of a tag, from its start', () => {
    const ana = { ...person('Ana', 'ana.cooks'), tags: ['italian food', 'wine'] }
    const ben = person('Ben', 'bentan')
    const find = (query: string) =>
      filterRoster([ana, ben], { query, brand: 'all', status: 'all' }).map((p) => p.name)
    expect(find('ital')).toEqual(['Ana'])
    expect(find('food')).toEqual(['Ana'])
    expect(find('#Wine')).toEqual(['Ana'])
    expect(find('ood')).toEqual([])
    expect(find('ben')).toEqual(['Ben'])
  })

  it('spells a tag as the core keeps it', () => {
    expect(tagOf(' #Italian   Food ')).toBe('italian food')
    expect(tagOf("mum's & kids")).toBe("mum's & kids")
    expect(tagOf('!!')).toBeNull()
    expect(tagOf('x'.repeat(31))).toBeNull()
    expect(tagOf('   ')).toBeNull()
  })
})

describe('the Creators filters (pack 1.24.0)', () => {
  const all = { query: '', brand: 'all', status: 'all' as const }
  const big = {
    ...person('Big', 'big'),
    categories: ['travel' as const],
    tags: ['wine'],
    accounts: [
      {
        platform: 'instagram' as const,
        handle: 'big',
        followers: 8000,
        engagement: 4.2,
        url: null,
        picture: null,
      },
      {
        platform: 'tiktok' as const,
        handle: 'big',
        followers: 120_000,
        engagement: 1.1,
        url: null,
        picture: null,
      },
    ],
  }
  const small = { ...person('Small', 'small'), categories: ['parenting' as const] }

  it('filters by a category or a tag, and by the followers of the largest account', () => {
    expect(filterRoster([big, small], { ...all, niche: 'cat:travel' }).map((p) => p.name)).toEqual([
      'Big',
    ])
    expect(filterRoster([big, small], { ...all, niche: 'tag:wine' }).map((p) => p.name)).toEqual([
      'Big',
    ])
    expect(
      filterRoster([big, small], { ...all, niche: 'cat:parenting' }).map((p) => p.name),
    ).toEqual(['Small'])
    expect(filterRoster([big, small], { ...all, size: 'macro' }).map((p) => p.name)).toEqual([
      'Big',
    ])
    expect(filterRoster([big, small], { ...all, size: 'nano' }).map((p) => p.name)).toEqual([
      'Small',
    ])
    expect(reachOf(big)).toEqual({ followers: 120_000, engagement: 1.1 })
    expect(inSize(null, 'nano')).toBe(false)
    expect(inSize(10_000, 'micro')).toBe(true)
    expect(nichesOf([big, small])).toEqual({ categories: ['parenting', 'travel'], tags: ['wine'] })
    expect(rateOf(2.456)).toBe('2.46%')
    expect(rateOf(null)).toBe('')
  })

  it('lists people who are no creators only under "Not creators", and the saved handles too', () => {
    const gone = { ...small, hidden: true }
    expect(filterRoster([big, gone], all).map((p) => p.name)).toEqual(['Big'])
    expect(filterRoster([big, gone], { ...all, status: 'hidden' }).map((p) => p.name)).toEqual([
      'Small',
    ])
    const handles = savedHandles(
      { casa: ['@group', '@other'] },
      () => 'co',
      [],
      [],
      new Set([hiddenKey('co', 'instagram', 'group')]),
    )
    expect(filterHandles(handles, all).map((h) => h.handle)).toEqual(['other'])
    expect(filterHandles(handles, { ...all, status: 'hidden' }).map((h) => h.handle)).toEqual([
      'group',
    ])
  })

  it('groups engagements by year, newest first, the undated last', () => {
    const e = (id: string, date: string | null) => ({
      id,
      brand: null,
      name: id,
      kinds: [],
      date,
      rsvp: null,
      fee: null,
      approved: null,
      links: [],
      performance: null,
      notes: '',
    })
    expect(
      byYear([e('a', '2025-06-01'), e('b', null), e('c', '2026-11-06'), e('d', '2026-09-10')]).map(
        (g) => [g.year, g.items.map((x) => x.id)],
      ),
    ).toEqual([
      ['2026', ['c', 'd']],
      ['2025', ['a']],
      [null, ['b']],
    ])
  })
})
