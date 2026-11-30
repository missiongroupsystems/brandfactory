import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_LAYERS, WEEKS } from '@/data/demo'

import { AllBrands } from './all-brands'
import { ALL_STAGES } from './calendar-items'
import { useCalendarPlace } from './calendar-view'
import { BrandProvider } from './posts-store'

const push = vi.fn()
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push, replace: vi.fn() }),
}))

/** The view as the schedule page draws it, the hidden brands from the calendar's place. */
function View({ look }: { look: 'a' | 'b' | 'c' }) {
  const { hidden } = useCalendarPlace()
  return (
    <AllBrands
      look={look}
      view="week"
      rows={[WEEKS[0]!.days]}
      stages={ALL_STAGES}
      layers={DEFAULT_LAYERS}
      hidden={hidden}
      onOpenDay={() => {}}
    />
  )
}

const draw = (look: 'a' | 'b' | 'c') =>
  render(
    <BrandProvider>
      <View look={look} />
    </BrandProvider>,
  )

describe('the calendar of all brands', () => {
  it('lists every brand’s items by day, each with its brand, and opens a post on its brand', () => {
    draw('b')
    const thursday = screen.getByRole('region', { name: 'Thu 8 Oct' })
    const text = thursday.textContent ?? ''
    expect(text).toContain('Casa Vostra')
    expect(text).toContain('Temper')
    // City events show once a day, with no brand.
    expect(within(thursday).getAllByText('TOKEN2049')).toHaveLength(1)
    fireEvent.click(within(thursday).getAllByRole('button')[0]!)
    expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/(post|shoot)\//))
  })

  it('leaves a brand out once its toggle is off, and back in once on', () => {
    draw('c')
    const rows = () => screen.getAllByText('Temper').length
    const before = rows()
    expect(before).toBeGreaterThan(1)
    fireEvent.click(screen.getByRole('button', { name: 'Temper', pressed: true }))
    // Only the toggle names it now: its row is gone.
    expect(rows()).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Temper', pressed: false }))
    expect(rows()).toBe(before)
  })

  it('draws the grid of days with the brands’ items', () => {
    draw('a')
    const day = screen.getByRole('group', { name: 'Thu 8 Oct' })
    expect(within(day).getAllByRole('button').length).toBeGreaterThan(1)
  })
})
