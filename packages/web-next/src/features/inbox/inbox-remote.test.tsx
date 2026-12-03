import { act, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { InboxPage } from './inbox-page'

// On the core. The inbox store asks for each brand's state when it loads; the test hands that
// state to it, and only to it (the other stores read other parts).
const hydrators = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const linkers = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
vi.mock('@/lib/remote', async (original) => {
  const real = await original<typeof Remote>()
  return {
    ...real,
    remote: true,
    // The person's read marks: none yet.
    request: ((method: string, path: string, body?: unknown) =>
      path === '/inbox/seen'
        ? Promise.resolve({ brands: {} })
        : real.request(method, path, body)) as typeof real.request,
    // As on the core: no demo table reaches a brand (the real module reads its own `remote`).
    demoOf: () => undefined,
    onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
      const stack = new Error().stack ?? ''
      if (stack.includes('inbox-store')) hydrators.push(h)
      if (stack.includes('connections-store')) linkers.push(h)
      return () => undefined
    },
    onAccount: (l: () => void) => {
      if ((new Error().stack ?? '').includes('seen-store')) l()
      return () => undefined
    },
  }
})
vi.mock('next/navigation', () => ({
  usePathname: () => '/inbox',
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}))
if (!window.matchMedia) {
  window.matchMedia = () =>
    ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList
}

const inboxStore = hydrators[0]!
const load = (ids: string[]) =>
  act(() =>
    inboxStore('casa-vostra', {
      brand: { id: 'casa-vostra' },
      inbox: { people: [], messages: ids.map((id) => ({ id, doneAt: null, sentTo: [] })) },
    }),
  )

const page = () =>
  render(
    <BrandProvider>
      <InboxPage view="messages" />
    </BrandProvider>,
  )

describe('the inbox on the core', () => {
  it('shows none of the demo messages, and no count, for a brand the server holds none for', () => {
    page()
    load([])
    expect(screen.queryByRole('button', { name: /Rachel Tan/ })).toBeNull()
    expect(screen.getByRole('link', { name: /Inbox/ }).textContent).toBe('Inbox')
  })

  it('shows a message the server holds', async () => {
    page()
    load(['cv-soggy-pizza'])
    expect(screen.getByRole('button', { name: /Rachel Tan/ })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Inbox, 1 unread' })).toBeTruthy()
  })

  it('says the accounts are not set up yet, not "All caught up", and links to no connect', () => {
    page()
    load([])
    // Production's brands have no account connected, and none can connect yet.
    act(() => linkers[0]!('casa-vostra', { brand: { id: 'casa-vostra' }, connections: [] }))
    expect(screen.queryByText('All caught up')).toBeNull()
    expect(screen.getByText('No comments or DMs yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeInTheDocument()
    expect(screen.getByRole('tooltip').textContent).toBe(
      'Comments and DMs arrive once accounts are connected.',
    )
    expect(screen.queryByRole('link', { name: /connect/i })).toBeNull()
  })

  it('does not trust an account stored as connected: it cannot be, yet', () => {
    page()
    load([])
    act(() =>
      linkers[0]!('casa-vostra', {
        brand: { id: 'casa-vostra' },
        connections: [{ key: 'ig', status: 'connected' }],
      }),
    )
    expect(screen.queryByText('All caught up')).toBeNull()
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeInTheDocument()
  })

  it('opens a complaint the server holds with no people, and offers the server’s people when it has them', () => {
    page()
    load(['cv-soggy-pizza'])
    // Before: the send-to menu read the demo's people, none on the core, and the page crashed.
    act(() => screen.getByRole('button', { name: /Rachel Tan/ }).click())
    expect(screen.getByRole('article', { name: /Rachel Tan/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull()
    act(() =>
      inboxStore('casa-vostra', {
        brand: { id: 'casa-vostra' },
        inbox: {
          people: [{ id: 'p1', name: 'Giulia', role: 'Head chef' }],
          messages: [{ id: 'cv-soggy-pizza', doneAt: null, sentTo: [] }],
        },
      }),
    )
    expect(screen.getByRole('button', { name: 'More' })).toBeInTheDocument()
  })
})
