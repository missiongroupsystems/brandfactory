import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_LAYERS, WEEKS } from '@/data/demo'

import { AllBrands } from './all-brands'
import { ALL_STAGES } from './calendar-items'
import { useCalendarPlace, type CalendarMode } from './calendar-view'
import { BrandProvider } from './posts-store'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push, replace: vi.fn() }),
}))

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
