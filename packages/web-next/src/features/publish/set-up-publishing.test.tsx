import { render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { disconnect } from '@/features/connections/connections-store'
import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { Composer } from './composer'

// On the core as production runs it: the server posts to Instagram and Facebook (Make, or our own
// Meta app), and the brand has linked neither, so nothing is sent yet.
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  platformOn: (p: string) => p === 'instagram' || p === 'facebook' || p === 'meta',
  demoOf: () => undefined,
  request: async () => ({}),
  push: vi.fn(),
  onState: () => () => undefined,
  onAccount: () => () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/post/new',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
})
beforeEach(() => {
  for (const k of ['ig', 'tt', 'fb'] as const) disconnect('casa-vostra', k)
})

describe('a new post with no account linked to publish', () => {
  it('links to Connections, whose first group is Publishing, not a "Not available yet" note', () => {
    render(
      <BrandProvider>
        <Composer />
      </BrandProvider>,
    )
    const accounts = screen.getByRole('region', { name: 'Accounts' })
    const link = within(accounts).getByRole('link', { name: 'Set up publishing' })
    expect(link).toHaveAttribute('href', '/brand/connections')
    expect(within(accounts).queryByText('Not available yet')).toBeNull()
    expect(within(accounts).queryByText('Publishing not set up')).toBeNull()
  })
})
