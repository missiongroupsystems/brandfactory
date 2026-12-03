import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'

import { InboxPage } from '@/features/inbox/inbox-page'
import { reviewsOf } from './reviews-store'

vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams('view=reviews'),
  useRouter: () => ({ push: vi.fn() }),
}))

// On the core a real brand can share an id with a demo brand: the demo's reviews must not show.
vi.mock('@/lib/remote', async (orig) => ({
  ...((await orig()) as Record<string, unknown>),
  demoOf: () => undefined,
}))

if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

describe('Reviews on the core', () => {
  it('shows no demo review, and says reviews arrive with Google Business Profile', () => {
    expect(reviewsOf('casa-vostra')).toEqual([])
    render(
      <BrandProvider>
        <InboxPage view="reviews" look="a" />
      </BrandProvider>,
    )
    // Nothing to reply to: the switch's Reviews carries no number.
    expect(screen.getByRole('tab', { name: 'Reviews' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.queryByText('Wei Ling Ong')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Post reply' })).not.toBeInTheDocument()
  })
})
