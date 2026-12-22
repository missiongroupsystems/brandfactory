import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as AllBrands from '@/features/all-brands/all-brands'
import { disconnect } from '@/features/connections/connections-store'
import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { Composer } from './composer'

// On the core with no Instagram or Facebook linked for the brand, so nothing is sent yet. Each
// test names the server's platforms, the brand's own platforms and the person's role.
const core = vi.hoisted(() => ({
  platforms: [] as string[],
  linked: ['ig', 'tt', 'fb'],
  role: 'owner' as 'owner' | 'admin' | 'member',
}))
const allBrands = vi.hoisted(() => ({ set: vi.fn() }))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  platformOn: (p: string) => core.platforms.includes(p),
  demoOf: () => undefined,
  request: async () => ({}),
  push: vi.fn(),
  onState: () => () => undefined,
  onAccount: (listener: (account: Remote.Account) => void) => {
    listener({
      brands: [
        {
          id: 'casa-vostra',
          orgId: 'demo',
          name: 'Casa Vostra',
          handle: '@casavostra',
          line: '',
          linked: core.linked,
          timezone: 'Asia/Singapore',
          position: 0,
        },
      ],
      companies: [{ id: 'demo', name: 'Demo', role: core.role }],
      user: { name: 'Nat', email: 'nat@example.com' },
      coreName: 'Nat',
    })
    return () => undefined
  },
}))
vi.mock('@/features/all-brands/all-brands', async (original) => ({
  ...(await original<typeof AllBrands>()),
  setAllBrands: allBrands.set,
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
  core.platforms = ['instagram', 'facebook', 'meta']
  core.linked = ['ig', 'tt', 'fb']
  core.role = 'owner'
  allBrands.set.mockClear()
  for (const k of ['ig', 'tt', 'fb'] as const) disconnect('casa-vostra', k)
})

const accounts = () => {
  render(
    <BrandProvider>
      <Composer />
    </BrandProvider>,
  )
  return screen.getByRole('region', { name: 'Accounts' })
}

describe('a new post with no account linked to publish', () => {
  it('links an owner to Connections, for this one brand, not a "Not available yet" note', () => {
    const row = accounts()
    const link = within(row).getByRole('link', { name: 'Set up publishing' })
    expect(link).toHaveAttribute('href', '/brand/connections')
    expect(within(row).queryByText('Not available yet')).toBeNull()
    expect(within(row).queryByText('Publishing not set up')).toBeNull()
    fireEvent.click(link)
    expect(allBrands.set).toHaveBeenCalledWith(false)
  })

  it('links an admin the same way on a server with Make only', () => {
    core.platforms = ['instagram', 'facebook']
    core.role = 'admin'
    const row = accounts()
    expect(within(row).getByRole('link', { name: 'Set up publishing' })).toHaveAttribute(
      'href',
      '/brand/connections',
    )
  })

  it('tells a member that an owner or admin sets publishing up', () => {
    core.role = 'member'
    const row = accounts()
    expect(within(row).queryByRole('link', { name: 'Set up publishing' })).toBeNull()
    expect(within(row).getByRole('button', { name: 'Publishing not set up' })).toBeTruthy()
    expect(within(row).getByRole('tooltip').textContent).toBe(
      'An owner or admin of the company sets up publishing.',
    )
  })

  it('says the team sets it up for a brand on neither Instagram nor Facebook', () => {
    core.linked = ['tt']
    const row = accounts()
    expect(within(row).queryByRole('link', { name: 'Set up publishing' })).toBeNull()
    expect(within(row).getByRole('tooltip').textContent).toBe(
      'The BrandBase team sets up publishing for this brand.',
    )
  })
})
