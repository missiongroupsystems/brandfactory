import { describe, expect, it } from 'vitest'

import {
  dedupe,
  type GoogleEvent,
  type MissionEvent,
  normalTitle,
  ownCopy,
  sameById,
  sameByTitle,
} from './calendar-dedupe'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'

const mission = (extra: Partial<MissionEvent> = {}): MissionEvent => ({
  id: ID,
  name: 'Wine pairing night',
  status: 'confirmed',
  day: '2026-10-09',
  lastDay: '2026-10-09',
  time: '19:30',
  allDay: false,
  guestCount: 40,
  ...extra,
})

const google = (extra: Partial<GoogleEvent> = {}): GoogleEvent => ({
  calendar: 'team@missiongroup.com',
  id: 'g1',
  uid: 'g1@google.com',
  title: 'Wine pairing night',
  status: 'confirmed',
  allDay: false,
  day: '2026-10-09',
  lastDay: '2026-10-09',
  time: '19:30',
  endTime: '22:00',
  link: null,
  refs: [],
  ...extra,
})

describe('normalTitle', () => {
  it('ignores case, accents, punctuation, & and a tentative tail', () => {
    expect(normalTitle('  Wine-Pairing   Night! ')).toBe('wine pairing night')
    expect(normalTitle('Café Crème')).toBe('cafe creme')
    expect(normalTitle('Vinyl & vino')).toBe(normalTitle('Vinyl and Vino'))
    expect(normalTitle('Harvest weekend (tentative)')).toBe('harvest weekend')
    expect(normalTitle('!!!')).toBe('')
  })

  it('keeps words and numbers that make two events different', () => {
    expect(normalTitle('Wine night 2')).not.toBe(normalTitle('Wine night'))
    expect(normalTitle('Wine night')).not.toBe(normalTitle('Wine nights'))
  })
})

describe('ownCopy', () => {
  it('knows the UIDs of our own calendar feed', () => {
    for (const uid of [
      'team-e1@brandbase',
      'mission-casa-9@brandbase',
      'shoot-s1@brandbase',
      'post-p1@brandbase',
      'TEAM-E1@BRANDBASE',
    ]) {
      expect(ownCopy(uid)).toBe(true)
    }
  })

  it('a near miss is no copy', () => {
    for (const uid of [
      null,
      'team-e1@brandbase.com',
      'idea-1@brandbase',
      'team-@brandbase',
      'team-e1@brandbase.extra',
      'xteam-e1@brandbase',
      'g1@google.com',
    ]) {
      expect(ownCopy(uid)).toBe(false)
    }
  })
})

describe('sameById', () => {
  it('matches the Mission id as the UID, at the start of the UID, or in the text, on a shared day', () => {
    expect(sameById(google({ uid: ID, title: 'Other' }), mission())).toBe(true)
    expect(sameById(google({ uid: `${ID}@missionevents.app`, title: 'Other' }), mission())).toBe(
      true,
    )
    expect(sameById(google({ uid: ID.toUpperCase() }), mission())).toBe(true)
    expect(sameById(google({ refs: [ID], title: 'DBS lunch (hold)' }), mission())).toBe(true)
    // The UID alone is enough, at any time of the day.
    expect(sameById(google({ uid: ID, title: 'Other', time: '08:00' }), mission())).toBe(true)
  })

  it('the id in the text of another event at another time is no match', () => {
    // A prep call at 10:00 whose description links the 19:30 Mission event.
    const prep = google({ refs: [ID], title: 'Prep call', time: '10:00' })
    expect(sameById(prep, mission())).toBe(false)
    expect(dedupe([mission()], [prep]).google).toEqual([prep])
    // A briefing 15 minutes before, linking the dinner, is no copy either.
    expect(sameById(google({ refs: [ID], title: 'FOH briefing', time: '19:15' }), mission())).toBe(
      false,
    )
    // The id in the text with the very same start, or with the same title, is a copy.
    expect(
      sameById(google({ refs: [ID], title: 'DBS lunch (hold)', time: '19:30' }), mission()),
    ).toBe(true)
    expect(
      sameById(google({ refs: [ID], title: 'DBS lunch (hold)', time: '19:31' }), mission()),
    ).toBe(false)
    expect(sameById(google({ refs: [ID], time: '21:00' }), mission())).toBe(true)
    const day = mission({ allDay: true, time: null })
    expect(sameById(google({ refs: [ID], allDay: true, time: null, title: 'Hold' }), day)).toBe(
      true,
    )
    expect(sameById(google({ refs: [ID], title: 'Hold' }), day)).toBe(false)
  })

  it('a near miss is no match', () => {
    // Another id, the id inside another UID, a short id, another day.
    expect(sameById(google({ uid: ID.replace('0f8', '1f8') }), mission())).toBe(false)
    expect(sameById(google({ uid: `x${ID}@google.com` }), mission())).toBe(false)
    expect(sameById(google({ uid: '12@x' }), mission({ id: '12' }))).toBe(false)
    expect(sameById(google({ uid: '12' }), mission({ id: '12' }))).toBe(false)
    expect(sameById(google({ uid: ID, day: '2026-10-16', lastDay: '2026-10-16' }), mission())).toBe(
      false,
    )
  })
})

describe('sameByTitle', () => {
  it('matches the same title within 15 minutes, across midnight too', () => {
    expect(sameByTitle(google({ title: 'Wine Pairing Night' }), mission())).toBe(true)
    expect(sameByTitle(google({ time: '19:45' }), mission())).toBe(true)
    expect(sameByTitle(google({ time: '19:15' }), mission())).toBe(true)
    expect(
      sameByTitle(
        google({ day: '2026-10-10', lastDay: '2026-10-10', time: '00:05' }),
        mission({ time: '23:55' }),
      ),
    ).toBe(true)
  })

  it('matches all-day events on the same first day', () => {
    const m = mission({ allDay: true, time: null, day: '2026-10-10', lastDay: '2026-10-11' })
    expect(
      sameByTitle(
        google({ allDay: true, time: null, day: '2026-10-10', lastDay: '2026-10-10' }),
        m,
      ),
    ).toBe(true)
    expect(
      sameByTitle(
        google({ allDay: true, time: null, day: '2026-10-11', lastDay: '2026-10-11' }),
        m,
      ),
    ).toBe(false)
  })

  it('a near miss is no match', () => {
    // 16 minutes apart; another day at the same hour; another title at the same time; a timed and
    // an all-day event; a Google event with no title words.
    expect(sameByTitle(google({ time: '19:46' }), mission())).toBe(false)
    expect(sameByTitle(google({ time: '19:14' }), mission())).toBe(false)
    expect(sameByTitle(google({ day: '2026-10-10', lastDay: '2026-10-10' }), mission())).toBe(false)
    expect(sameByTitle(google({ title: 'Wine pairing night 2' }), mission())).toBe(false)
    expect(sameByTitle(google({ title: 'Busy' }), mission())).toBe(false)
    expect(sameByTitle(google({ allDay: true, time: null }), mission({ allDay: false }))).toBe(
      false,
    )
    expect(sameByTitle(google({ title: '---' }), mission({ name: '...' }))).toBe(false)
  })
})

describe('dedupe', () => {
  it('shows the Mission event once and marks it, never the Google copy', () => {
    const out = dedupe([mission()], [google({ title: 'Wine Pairing Night', time: '19:40' })])
    expect(out.google).toEqual([])
    expect([...out.alsoInGoogle]).toEqual([ID])
  })

  it('leaves our own feed’s copies out and marks nothing for them', () => {
    const out = dedupe(
      [mission()],
      [
        google({ uid: `mission-casa-${ID}@brandbase` }),
        google({ id: 'g2', uid: 'team-1@brandbase' }),
      ],
    )
    expect(out.google).toEqual([])
    expect(out.alsoInGoogle.size).toBe(0)
  })

  it('a stable id wins over a title match on another Mission event', () => {
    const other = mission({ id: '7c9e6679-7425-40de-944b-e07fc1f90ae7' })
    const out = dedupe([other, mission({ name: 'DBS lunch' })], [google({ refs: [ID] })])
    expect([...out.alsoInGoogle]).toEqual([ID])
  })

  it('keeps every Google event that copies nothing, in order, and a near miss shows as its own', () => {
    const near = google({ id: 'g2', uid: 'g2@google.com', time: '20:00' })
    const own = google({ id: 'g3', uid: 'g3@google.com', title: 'Supplier tasting' })
    const out = dedupe([mission()], [near, own])
    expect(out.google.map((g) => g.id)).toEqual(['g2', 'g3'])
    expect(out.alsoInGoogle.size).toBe(0)
  })

  it('one Google event in two picked calendars shows once; a recurring series shows each day', () => {
    const a = google({ title: 'Menu review', time: '10:00' })
    const b = { ...a, calendar: 'c_events@group.calendar.google.com' }
    const next = { ...a, id: 'g1_20261016', day: '2026-10-16', lastDay: '2026-10-16' }
    const out = dedupe([], [a, b, next])
    expect(out.google).toEqual([a, next])
  })

  it('two Google copies of one Mission event both go', () => {
    const out = dedupe(
      [mission()],
      [google(), google({ id: 'g2', uid: 'g2@google.com', calendar: 'other' })],
    )
    expect(out.google).toEqual([])
    expect([...out.alsoInGoogle]).toEqual([ID])
  })

  it('no Mission event and no Google event is nothing', () => {
    expect(dedupe([], [])).toEqual({ google: [], alsoInGoogle: new Set() })
  })
})
