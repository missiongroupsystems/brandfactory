import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { DEMO_CALENDAR_SOURCES } from '@/data/calendar-sources'
import type { Week } from '@/data/demo'

import { chipStyle, setCalendarLook, SourceLegend, sourceOf, sourcesIn } from './calendar-look'
import { openDetail, resetSources, type Sources, withSources } from './calendar-sources'
import { EventChip } from './event-chip'
import { EventChips } from './look-parts'
import { EventDetail, whenOf } from './event-detail'
import { blankWeek } from './month'
import { BrandProvider } from './posts-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
  setCalendarLook(null)
  act(() => {
    openDetail(null)
    resetSources()
  })
})

const ID = '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f02'
const sources = (extra: Partial<Sources> = {}): Sources => ({
  account: { name: 'team@missiongroup.com' },
  calendars: [{ id: 'cal', name: 'Team', colour: '#039be5' }],
  mission: [
    {
      id: ID,
      name: 'Wine pairing night',
      status: 'confirmed',
      day: '2026-10-09',
      lastDay: '2026-10-09',
      time: '19:30',
      allDay: false,
      roomName: 'Main room',
      guestCount: 40,
    },
  ],
  google: [
    {
      calendar: 'cal',
      id: 'copy',
      uid: 'copy@google.com',
      title: 'Wine Pairing Night',
      status: 'confirmed',
      allDay: false,
      day: '2026-10-09',
      lastDay: '2026-10-09',
      time: '19:35',
      endTime: '22:00',
      link: null,
      refs: [],
    },
    {
      calendar: 'cal',
      id: 'trip',
      uid: 'trip@google.com',
      title: 'Wine trip',
      status: 'confirmed',
      allDay: true,
      day: '2026-10-10',
      lastDay: '2026-10-13',
      time: null,
      endTime: null,
      link: 'https://www.google.com/calendar/event?eid=trip',
      refs: [],
    },
  ],
  ...extra,
})

const week = (monday: string): Week => ({ ...blankWeek(monday, '2026-10-06'), events: [] })

describe('withSources', () => {
  it('puts the Mission event once, marked, and the Google events cut to each week', () => {
    const [a, b] = withSources([week('2026-10-05'), week('2026-10-12')], sources())
    expect(a!.events).toEqual([
      {
        layer: 'ours',
        text: 'Wine pairing night · 40',
        col: 5,
        span: 1,
        eventId: ID,
        alsoGoogle: true,
      },
      {
        layer: 'google',
        text: 'Wine trip',
        col: 6,
        span: 2,
        googleId: 'cal/trip',
      },
    ])
    expect(b!.events).toEqual([
      {
        layer: 'google',
        text: 'Wine trip',
        col: 1,
        span: 2,
        googleId: 'cal/trip',
      },
    ])
  })

  it('with Our events filtered out, a Mission event’s Google copy shows in its place', () => {
    const [a] = withSources([week('2026-10-05')], sources(), false)
    expect(a!.events.map((e) => e.text)).toEqual(['Wine Pairing Night · 19:35', 'Wine trip'])
  })

  it('replaces the weeks’ own Mission and Google events, and keeps the others', () => {
    const w = {
      ...week('2026-10-05'),
      events: [
        { layer: 'ours' as const, text: 'Old copy', col: 1, span: 1, eventId: ID },
        { layer: 'google' as const, text: 'Old', col: 1, span: 1, googleId: 'x/y' },
        { layer: 'city' as const, text: 'TOKEN2049', col: 2, span: 3 },
        { layer: 'ours' as const, text: 'Team', col: 3, span: 1, teamId: 't1' },
      ],
    }
    const [out] = withSources([w], sources({ mission: [], google: [] }))
    expect(out!.events.map((e) => e.text)).toEqual(['TOKEN2049', 'Team'])
  })
})

describe('the looks', () => {
  const mission = { layer: 'ours' as const, eventId: 'm' }
  const team = { layer: 'ours' as const, teamId: 't' }
  const google = { layer: 'google' as const }

  it('names each source; city events, holidays and shoots have none', () => {
    expect([mission, team, google].map(sourceOf)).toEqual(['mission', 'team', 'google'])
    expect(sourceOf({ layer: 'city' })).toBeNull()
    expect(sourceOf({ layer: 'shoot' })).toBeNull()
  })

  it('colours the three sources apart in each look, and leaves the holidays as they are', () => {
    for (const look of ['b1', 'b2', 'b3'] as const) {
      expect(chipStyle({ layer: 'holiday' }, look)).toEqual({
        background: 'var(--layer-holiday)',
        color: 'var(--layer-holiday-ink)',
      })
    }
    // B1 tints each chip with its source's colour; B2 and B3 keep every chip neutral.
    const tints = [mission, team, google].map((e) => String(chipStyle(e, 'b1').background))
    expect(tints).toEqual([
      'color-mix(in srgb, var(--src-mission) 8%, var(--page))',
      'color-mix(in srgb, var(--src-team) 8%, var(--page))',
      'color-mix(in srgb, var(--src-google) 8%, var(--page))',
    ])
    for (const look of ['b2', 'b3'] as const) {
      const styles = [mission, team, google].map((e) => JSON.stringify(chipStyle(e, look)))
      expect(new Set(styles).size).toBe(1)
    }
  })

  it('marks Mission with an M and Google with the G, and the team by the look', () => {
    const marks = (look: 'b1' | 'b2' | 'b3') => {
      setCalendarLook(look)
      const { container } = render(
        <BrandProvider>
          {[mission, team, google].map((e, i) => (
            <EventChip key={i} event={{ ...e, text: `e${i}`, col: 1, span: 1 }} className="">
              {`e${i}`}
            </EventChip>
          ))}
        </BrandProvider>,
      )
      const chips = [...container.querySelectorAll('[title]')]
      const out = chips.map((c) => ({
        m: c.textContent?.startsWith('M') ?? false,
        svg: c.querySelector('svg') !== null,
        marked: c.querySelector('[aria-hidden="true"]') !== null,
      }))
      cleanup()
      return out
    }
    // B1: the tint says the team's; B2: a dot; B3: an empty tile.
    expect(marks('b1')).toEqual([
      { m: true, svg: false, marked: true },
      { m: false, svg: false, marked: false },
      { m: false, svg: true, marked: true },
    ])
    for (const look of ['b2', 'b3'] as const) {
      expect(marks(look).map((x) => x.marked)).toEqual([true, true, true])
    }
  })

  it('shows a quiet legend for two sources or more, none for one', () => {
    setCalendarLook('b2')
    const { rerender } = render(<SourceLegend sources={['mission', 'google']} />)
    expect(screen.getByRole('list', { name: 'Event sources' })).toHaveTextContent(
      'MMission EventsGoogle Calendar',
    )
    rerender(<SourceLegend sources={['team']} />)
    expect(screen.queryByRole('list')).toBeNull()
    expect(sourcesIn([{ ...google, text: '', col: 1, span: 1 }])).toEqual(['google'])
  })
})

describe('the event detail', () => {
  it('opens a Mission event with its room and guests, and says it is also in Google Calendar', () => {
    act(() => resetSources({ 'casa-vostra': sources() }))
    render(
      <BrandProvider>
        <EventChip
          event={{ layer: 'ours', text: 'Wine pairing night · 40', col: 5, span: 1, eventId: ID }}
          className=""
        >
          Wine pairing night · 40
        </EventChip>
        <EventDetail />
      </BrandProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Wine pairing night · 40, details' }))
    const dialog = screen.getByRole('dialog', { name: 'Wine pairing night' })
    expect(dialog).toHaveTextContent('Mission Events')
    expect(dialog).toHaveTextContent('Fri 9 Oct · 19:30')
    expect(dialog).toHaveTextContent('Main room · 40 guests')
    expect(dialog).toHaveTextContent('Also in Google Calendar')
  })

  it('a Mission event no Google event copies does not say so', () => {
    act(() => resetSources({ 'casa-vostra': sources({ google: [] }) }))
    render(
      <BrandProvider>
        <EventDetail />
      </BrandProvider>,
    )
    act(() => openDetail({ brandId: 'casa-vostra', kind: 'mission', id: ID }))
    expect(screen.getByRole('dialog')).not.toHaveTextContent('Also in Google Calendar')
  })

  it('opens a Google event with its calendar and a link to Google', () => {
    act(() => resetSources({ 'casa-vostra': sources() }))
    render(
      <BrandProvider>
        <EventDetail />
      </BrandProvider>,
    )
    act(() => openDetail({ brandId: 'casa-vostra', kind: 'google', id: 'cal/trip' }))
    const dialog = screen.getByRole('dialog', { name: 'Wine trip' })
    expect(dialog).toHaveTextContent('Google Calendar · Team')
    expect(dialog).toHaveTextContent('Sat 10 Oct – Tue 13 Oct')
    expect(screen.getByRole('link', { name: 'Open in Google Calendar' })).toHaveAttribute(
      'href',
      'https://www.google.com/calendar/event?eid=trip',
    )
  })

  it('reads the time of a timed event with its end', () => {
    expect(
      whenOf({ day: '2026-10-08', lastDay: '2026-10-08', time: '15:00', endTime: '16:00' }),
    ).toBe('Thu 8 Oct · 15:00–16:00')
  })
})

describe('the chips', () => {
  it('keys each Google event by its own id, so a daily one never shares a key', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <BrandProvider>
        <EventChips
          events={[
            { layer: 'google', text: 'Standup · 09:00', col: 1, span: 1, googleId: 'cal/s_1' },
            { layer: 'google', text: 'Standup · 09:00', col: 1, span: 1, googleId: 'cal/s_2' },
          ]}
        />
      </BrandProvider>,
    )
    expect(screen.getAllByRole('button', { name: 'Standup · 09:00, details' })).toHaveLength(2)
    expect(errors.mock.calls.flat().join(' ')).not.toContain('same key')
    errors.mockRestore()
  })
})

describe('the demo', () => {
  it('holds a Google copy of a Mission event by title, one by id, and one of our own feed', () => {
    const casa = DEMO_CALENDAR_SOURCES['casa-vostra']
    const [w] = withSources([week('2026-10-05')], casa)
    const marked = w!.events.filter((e) => e.alsoGoogle).map((e) => e.text)
    expect(marked).toEqual(['Wine pairing night · 40', 'Corporate lunch: DBS · 18 (tentative)'])
    const texts = w!.events.map((e) => e.text)
    expect(texts).not.toContain('Wine Pairing Night · 19:30')
    expect(texts.some((t) => t.includes('Sommelier takeover'))).toBe(false)
    expect(texts).toContain('Supplier tasting: Barolo · 15:00')
  })
})
