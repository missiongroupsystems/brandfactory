import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DEFAULT_LAYERS, WEEKS } from '@/data/demo'
import { resetShoots } from '@/features/shoot/shoots-store'

import { AllBrands } from './all-brands'
import { ALL_STAGES } from './calendar-items'
import { openDetail, resetSources, sourcesOf } from './calendar-sources'
import { useCalendarPlace, type CalendarMode } from './calendar-view'
import { EventDetail } from './event-detail'
import { BrandProvider } from './posts-store'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push, replace: vi.fn() }),
}))

// jsdom has no media queries: a wide screen.
window.matchMedia ??= () =>
  ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList

/** The view as the schedule page draws it, the hidden brands from the calendar's place. */
function View({ view }: { view: CalendarMode }) {
  const { hidden } = useCalendarPlace()
  const week = WEEKS[0]!.days
  return (
    <AllBrands
      view={view}
      // The day view gets the day shown first, as the schedule page passes it.
      rows={view === 'day' ? [[week[3]!]] : [week]}
      stages={ALL_STAGES}
      layers={DEFAULT_LAYERS}
      hidden={hidden}
      onOpenDay={() => {}}
    />
  )
}

const draw = (view: CalendarMode) =>
  render(
    <BrandProvider>
      <View view={view} />
    </BrandProvider>,
  )

// Temper's post on Thursday 8 October in the demo.
const TEMPER_POST = 'The pour that starts the in-between.'

describe('a shoot pressed on the calendar', () => {
  afterEach(() => {
    act(() => openDetail(null))
    resetShoots()
  })
  const card = () => {
    render(
      <BrandProvider>
        <View view="week" />
        <EventDetail />
      </BrandProvider>,
    )
    fireEvent.click(screen.getByText('Shoot · Raffles City'))
    return screen.getByRole('dialog', { name: 'Raffles City' })
  }

  it('opens a card that says when and who, and opens its page', () => {
    const dialog = card()
    expect(within(dialog).getByText('Wed 7 Oct · 12:00–17:00')).toBeInTheDocument()
    expect(within(dialog).getByText('4 people, not invited yet')).toBeInTheDocument()
    expect(push).not.toHaveBeenCalledWith('/shoot/cv-shoot-raffles')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Open shoot' }))
    expect(push).toHaveBeenCalledWith('/shoot/cv-shoot-raffles')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('deletes it after one question, and Cancel deletes nothing', async () => {
    const dialog = card()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    expect(within(dialog).getByText('Delete this shoot?')).toBeInTheDocument()
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    await waitFor(() => expect(cancel).toHaveFocus())
    fireEvent.click(cancel)
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toHaveFocus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('Shoot · Raffles City')).toBeNull()
  })
})

describe('the calendar of all brands', () => {
  it('draws each day with every brand’s items, the city’s events once, and opens a post on its brand', () => {
    draw('week')
    const thursday = screen.getByRole('group', { name: 'Thu 8 Oct' })
    expect(within(thursday).getByText(TEMPER_POST)).toBeInTheDocument()
    expect(within(thursday).getAllByText('TOKEN2049')).toHaveLength(1)
    fireEvent.click(within(thursday).getByText(TEMPER_POST))
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/post\//))
  })

  it('leaves a brand out once its toggle is off, and back in once on', () => {
    draw('week')
    expect(screen.getByText(TEMPER_POST)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Temper', pressed: true }))
    expect(screen.queryByText(TEMPER_POST)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Temper', pressed: false }))
    expect(screen.getByText(TEMPER_POST)).toBeInTheDocument()
  })

  it('lists a day as one list, each item with its brand’s name', () => {
    draw('day')
    const day = screen.getByRole('region', { name: 'Thu 8 Oct' })
    expect(day).toHaveTextContent('Temper')
    expect(day).toHaveTextContent('Casa Vostra')
    expect(day).toHaveTextContent(TEMPER_POST)
  })
})

describe('the calendar of all brands, with Mission and Google events', () => {
  afterEach(() => act(() => resetSources()))

  const google = (extra: Record<string, unknown>) => ({
    calendar: 'cal',
    uid: null,
    status: 'confirmed' as const,
    link: null,
    refs: [],
    endTime: null,
    ...extra,
  })

  it('leads each with its start from the event itself, on its first day only', () => {
    const casa = sourcesOf('casa-vostra')
    act(() =>
      resetSources({
        'casa-vostra': {
          ...casa,
          mission: [],
          google: [
            google({
              id: 'a',
              title: 'Shift · 10:00',
              allDay: true,
              day: '2026-10-08',
              lastDay: '2026-10-08',
              time: null,
            }),
            google({
              id: 'b',
              title: 'Offsite',
              allDay: false,
              day: '2026-10-08',
              lastDay: '2026-10-09',
              time: '09:00',
            }),
          ] as never,
        },
      }),
    )
    draw('week')
    const thursday = screen.getByRole('group', { name: 'Thu 8 Oct' })
    const friday = screen.getByRole('group', { name: 'Fri 9 Oct' })
    // The hover names the event, then (on a line of its own) Google Calendar, its calendar and its
    // brand; Testing Library reads the line break as a space.
    const named = (name: string) => (t: string) =>
      t.startsWith(`${name} Google Calendar`) && t.endsWith(' · Casa Vostra')
    expect(within(thursday).getByTitle(named('Shift · 10:00'))).not.toHaveTextContent(
      /10:00.*Shift/,
    )
    expect(within(thursday).getByTitle(named('Offsite'))).toHaveTextContent('09:00')
    expect(within(friday).getByTitle(named('Offsite'))).not.toHaveTextContent('09:00')
  })

  it('a Mission event leads with its time', () => {
    draw('week')
    const friday = screen.getByRole('group', { name: 'Fri 9 Oct' })
    const chip = within(friday).getByTitle('Wine pairing night · 40 Mission Events · Casa Vostra')
    expect(chip).toHaveTextContent('M19:30Wine pairing night · 40')
    // One line, as the one-brand calendar's chips: the name is cut with an ellipsis, never wrapped.
    expect(chip.lastElementChild).toHaveClass('truncate')
  })
})
