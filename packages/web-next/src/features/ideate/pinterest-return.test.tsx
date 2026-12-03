import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { allBrands, setAllBrands } from '@/features/all-brands/all-brands'
import { keepPinterestFlow } from '@/features/connections/connections-all'
import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { PinterestReturn } from './pinterest-return'

// The page Pinterest sends the browser back to. The callback here is refused as production's 403
// would refuse it: the page shows the server's words as one sentence, and the way back.
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  request: async () => {
    throw new Error(
      'Pinterest refused access to this account. Connect Pinterest again. If it still fails, tell the Brand Base team',
    )
  },
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/connect/pinterest',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

describe('the return from Pinterest', () => {
  afterEach(() => {
    setAllBrands(false)
    keepPinterestFlow('brand')
  })

  it('ends the server’s words with a full stop, and links back to the moodboard', async () => {
    render(
      <BrandProvider>
        <PinterestReturn code="c" state="s" />
      </BrandProvider>,
    )
    expect(
      await screen.findByText(
        'Pinterest refused access to this account. Connect Pinterest again. If it still fails, tell the Brand Base team.',
      ),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Back to the moodboard' })).toHaveAttribute(
      'href',
      '/ideate',
    )
  })

  it('says Pinterest was not connected when Pinterest sends no code', async () => {
    render(
      <BrandProvider>
        <PinterestReturn code={null} state={null} />
      </BrandProvider>,
    )
    expect(screen.getByText('Pinterest was not connected.')).toBeVisible()
  })

  it('leads back to Connections on All brands when a Connect on All brands fails', async () => {
    // The person cancels at Pinterest: no code comes back.
    keepPinterestFlow('all')
    render(
      <BrandProvider>
        <PinterestReturn code={null} state={null} />
      </BrandProvider>,
    )
    const back = await screen.findByRole('link', { name: 'Back to Connections' })
    expect(back).toHaveAttribute('href', '/brand/connections')
    back.click()
    expect(allBrands()).toBe(true)
  })
})
