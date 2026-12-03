import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

// On the core: the inbox store asks for each brand's state, and the read marks load once the
// account has loaded. The test hands both over, and answers the requests itself.
const hydrators = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const accounts = vi.hoisted(() => [] as Array<() => void>)
const calls = vi.hoisted(() => [] as Array<{ method: string; path: string; body?: unknown }>)
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  demoOf: () => undefined,
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if ((new Error().stack ?? '').includes('inbox-store')) hydrators.push(h)
    return () => undefined
  },
  onAccount: (l: () => void) => {
    if ((new Error().stack ?? '').includes('seen-store')) accounts.push(l)
    return () => undefined
  },
  request: (method: string, path: string, body?: unknown) => {
    calls.push({ method, path, body })
    if (path === '/inbox/seen')
      return Promise.resolve({ brands: { 'casa-vostra': ['m:m1', 'r:g1'] } })
    // No review is read for the brand yet.
    if (path.endsWith('/reviews')) return new Promise(() => undefined)
    return Promise.resolve({})
  },
  push: (_b: string, send: () => Promise<unknown>) => void send(),
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/feed',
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

const { AppHeader } = await import('@/components/app-header')
const { markAllRead } = await import('./seen-store')

const load = (ids: string[]) =>
  act(() =>
    hydrators[0]!('casa-vostra', {
      brand: { id: 'casa-vostra' },
      inbox: { people: [], messages: ids.map((id) => ({ id, doneAt: null, sentTo: [] })) },
    }),
  )
const inbox = () =>
  within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /^Inbox/ })

describe('the read marks on the core', () => {
  it('load the person’s own marks, save Mark all as read, and count a new message again', async () => {
    render(
      <BrandProvider>
        <AppHeader />
      </BrandProvider>,
    )
    // The demo's message ids the server holds for the brand.
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    expect(inbox()).toHaveAccessibleName('Inbox, 2 unread')
    await act(async () => {
      accounts.forEach((l) => l())
      await Promise.resolve()
    })
    expect(calls).toContainEqual({ method: 'GET', path: '/inbox/seen', body: undefined })
    // A mark for a message that has left changes nothing.
    expect(inbox()).toHaveAccessibleName('Inbox, 2 unread')
    act(() => markAllRead(['casa-vostra'], {}))
    expect(inbox()).toHaveAccessibleName('Inbox')
    // Mark all as read sends what is open now; a mark of a review not loaded yet is not lost.
    expect(calls.at(-1)).toEqual({
      method: 'PUT',
      path: '/brands/casa-vostra/inbox/seen',
      body: { items: ['m:cv-soggy-pizza', 'm:cv-lost-booking', 'r:g1'] },
    })
    // A new message after it counts again.
    load(['cv-soggy-pizza', 'cv-lost-booking', 'cv-group-friday'])
    expect(inbox()).toHaveAccessibleName('Inbox, 1 unread')
  })
})
