import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { DEMO_ROSTER } from '@/data/roster'
import type * as Store from '@/features/schedule/posts-store'
import { BrandProvider } from '@/features/schedule/posts-store'

import { RosterPage } from './roster-page'

vi.mock('next/navigation', () => ({
  usePathname: () => '/creators',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

// An account with one brand: the switcher has no All brands to offer.
vi.mock('@/features/schedule/posts-store', async (orig) => {
  const real = await orig<typeof Store>()
  return {
    ...real,
    useBrand: () => {
      const value = real.useBrand()
      return { ...value, brands: value.brands.slice(0, 1) }
    },
  }
})

describe('the Creators page in an account with one brand', () => {
  it('shows every creator, those linked to no brand too', () => {
    render(
      <BrandProvider>
        <RosterPage />
      </BrandProvider>,
    )
    const unlinked = DEMO_ROSTER.find((p) => p.brands.length === 0 && p.status !== 'past')!
    expect(screen.getByText(unlinked.name)).toBeInTheDocument()
  })
})
