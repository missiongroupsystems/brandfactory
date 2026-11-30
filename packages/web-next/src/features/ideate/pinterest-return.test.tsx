import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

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
})
