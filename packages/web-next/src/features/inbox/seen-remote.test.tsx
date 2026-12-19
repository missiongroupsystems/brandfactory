import { act, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

// On the core: the inbox store asks for each brand's state, and the read marks load once the
// account has loaded. The test hands both over, and answers the requests itself.
const hydrators = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const accounts = vi.hoisted(() => [] as Array<() => void>)
const calls = vi.hoisted(() => [] as Array<{ method: string; path: string; body?: unknown }>)
const reported = vi.hoisted(() => [] as string[])
// The next GET of the marks, when a test holds it back; and a PUT the server refuses.
const server = vi.hoisted(() => ({
  get: null as Promise<unknown> | null,
  refusePut: false,
  put: null as Promise<unknown> | null,
  failGet: false,
  /** What every later read of the marks answers, when a test sets it. */
  stored: null as string[] | null,
  /** The brand's reviews, when a test hands them over; else they never arrive. */
  reviews: null as unknown,
}))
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
    if (path === '/inbox/seen' && server.failGet) {
      server.failGet = false
      return Promise.reject(new Error('down'))
    }
    if (path === '/inbox/seen' && server.get) {
      const held = server.get
      server.get = null
      return held
    }
    if (path === '/inbox/seen')
      return Promise.resolve({ brands: { 'casa-vostra': server.stored ?? ['m:m1', 'r:g1'] } })
    if (method === 'PUT' && server.refusePut) return Promise.reject(new Error('Not saved'))
    if (method === 'PUT' && server.put) return server.put
    if (path.endsWith('/reviews') && server.reviews) return Promise.resolve(server.reviews)
    // No review is read for the brand yet.
    if (path.endsWith('/reviews')) return new Promise(() => undefined)
    return Promise.resolve({})
  },
  report: (m: string) => void reported.push(m),
  push: (_b: string, send: () => Promise<unknown>) => void send(),
  sent: (_b: string, send: () => Promise<unknown>) =>
    send().then(
      () => null,
      (err: unknown) => String(err),
    ),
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
const { loadSeen, markAllRead, resetSeen } = await import('./seen-store')
const { InboxPage } = await import('./inbox-page')

const load = (ids: string[]) =>
  act(() =>
    hydrators[0]!('casa-vostra', {
      brand: { id: 'casa-vostra' },
      inbox: { people: [], messages: ids.map((id) => ({ id, doneAt: null, sentTo: [] })) },
    }),
  )
const inbox = () =>
  within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: /^Inbox/ })

const mount = () =>
  render(
    <BrandProvider>
      <AppHeader />
    </BrandProvider>,
  )

describe('the read marks on the core', () => {
  it('load the person’s own marks, save Mark all as read, and count a new message again', async () => {
    render(
      <BrandProvider>
        <AppHeader />
      </BrandProvider>,
    )
    // The demo's message ids the server holds for the brand.
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    // No badge until the person's marks have loaded: it does not flash full.
    expect(inbox()).toHaveAccessibleName('Inbox')
    await act(async () => {
      accounts.forEach((l) => l())
      await Promise.resolve()
    })
    expect(calls).toContainEqual({ method: 'GET', path: '/inbox/seen', body: undefined })
    // A mark for a message that has left changes nothing.
    expect(inbox()).toHaveAccessibleName('Inbox, 2 unread')
    act(() => markAllRead(['casa-vostra'], {}))
    expect(inbox()).toHaveAccessibleName('Inbox')
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
    // Mark all as read sends what is open now, with the stored marks of items this page does not
    // know (a review not loaded yet, a message it does not hold): no mark is lost.
    expect(calls.at(-1)).toEqual({
      method: 'PUT',
      path: '/brands/casa-vostra/inbox/seen',
      body: { items: ['m:cv-soggy-pizza', 'm:cv-lost-booking', 'm:m1', 'r:g1'] },
    })
    // A new message after it counts again.
    load(['cv-soggy-pizza', 'cv-lost-booking', 'cv-group-friday'])
    expect(inbox()).toHaveAccessibleName('Inbox, 1 unread')
  })

  it('keeps a Mark all as read made while the marks were still loading', async () => {
    resetSeen()
    mount()
    let answer: (v: unknown) => void = () => undefined
    server.get = new Promise((r) => (answer = r))
    const loading = loadSeen()
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    act(() => markAllRead(['casa-vostra'], {}))
    expect(inbox()).toHaveAccessibleName('Inbox')
    // The older marks arrive after the press: they must not undo it.
    await act(async () => {
      answer({ brands: { 'casa-vostra': [] } })
      await loading
    })
    expect(inbox()).toHaveAccessibleName('Inbox')
  })

  it('loads the stored marks again when the save fails', async () => {
    resetSeen()
    mount()
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    server.refusePut = true
    server.stored = ['m:cv-soggy-pizza']
    await act(async () => {
      markAllRead(['casa-vostra'], {})
      await new Promise((r) => setTimeout(r, 0))
    })
    server.refusePut = false
    server.stored = null
    // The server kept one mark: one message counts again.
    expect(inbox()).toHaveAccessibleName('Inbox, 1 unread')
  })

  it('reads the stored marks again before a save, when they failed to load', async () => {
    resetSeen()
    mount()
    server.failGet = true
    await act(async () => {
      await loadSeen().catch(() => undefined)
    })
    load(['cv-soggy-pizza'])
    // The server holds a mark of a review the page has not read yet: the save must keep it.
    server.get = Promise.resolve({ brands: { 'casa-vostra': ['r:g1'] } })
    calls.length = 0
    await act(async () => {
      markAllRead(['casa-vostra'], {})
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([
      {
        method: 'PUT',
        path: '/brands/casa-vostra/inbox/seen',
        body: { items: ['m:cv-soggy-pizza', 'r:g1'] },
      },
    ])
  })

  it('keeps the marks another device saved', async () => {
    resetSeen()
    mount()
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    await act(async () => {
      await loadSeen()
    })
    // Meanwhile the phone marked a message this laptop has not loaded yet.
    server.get = Promise.resolve({
      brands: { 'casa-vostra': ['m:cv-new-on-phone'] },
    })
    calls.length = 0
    await act(async () => {
      markAllRead(['casa-vostra'], {})
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([
      {
        method: 'PUT',
        path: '/brands/casa-vostra/inbox/seen',
        body: { items: ['m:cv-soggy-pizza', 'm:cv-lost-booking', 'm:cv-new-on-phone'] },
      },
    ])
  })

  it('tells the person when the stored marks fail to load again, and saves nothing', async () => {
    resetSeen()
    mount()
    server.failGet = true
    await act(async () => {
      await loadSeen().catch(() => undefined)
    })
    load(['cv-soggy-pizza'])
    server.failGet = true
    calls.length = 0
    reported.length = 0
    await act(async () => {
      markAllRead(['casa-vostra'], {})
      await new Promise((r) => setTimeout(r, 0))
    })
    expect(calls.filter((c) => c.method === 'PUT')).toEqual([])
    expect(reported).toEqual(['Mark all as read did not save. Try again.'])
  })

  it('keeps a Mark all as read whose save is still under way when the marks load again', async () => {
    resetSeen()
    mount()
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    let saved: (v: unknown) => void = () => undefined
    server.put = new Promise((r) => (saved = r))
    act(() => markAllRead(['casa-vostra'], {}))
    // A load that starts after the press, and answers before its save does.
    server.get = Promise.resolve({ brands: { 'casa-vostra': [] } })
    await act(async () => {
      await loadSeen()
    })
    expect(inbox()).toHaveAccessibleName('Inbox')
    server.put = null
    await act(async () => {
      saved({})
      await Promise.resolve()
    })
  })

  it('keeps a Mark all as read whose save ends while an older read of the marks is out', async () => {
    resetSeen()
    mount()
    load(['cv-soggy-pizza', 'cv-lost-booking'])
    let saved: (v: unknown) => void = () => undefined
    server.put = new Promise((r) => (saved = r))
    act(() => markAllRead(['casa-vostra'], {}))
    // The server reads the marks before the save is stored, and answers after the save ends.
    let answer: (v: unknown) => void = () => undefined
    server.get = new Promise((r) => (answer = r))
    const loading = loadSeen()
    server.put = null
    await act(async () => {
      saved({})
      await new Promise((r) => setTimeout(r, 0))
    })
    await act(async () => {
      answer({ brands: { 'casa-vostra': [] } })
      await loading
    })
    expect(inbox()).toHaveAccessibleName('Inbox')
  })

  it('shows no unread dot on a review that came in as read, and the badge counts only the other', async () => {
    resetSeen()
    server.stored = []
    const review = (id: string, author: string, extra: object = {}) => ({
      id,
      author,
      anonymous: false,
      stars: 2,
      text: 'Cold pasta.',
      createdAt: new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
      updatedAt: new Date().toISOString(),
      reply: null,
      draft: null,
      job: null,
      ...extra,
    })
    server.reviews = {
      linked: true,
      locations: ['Casa Vostra Orchard'],
      sync: null,
      reviews: [
        review('g-new', 'Wei Ling Ong'),
        review('g-old', 'Marcus Tan', { read: true, createdAt: '2021-03-01T10:00:00Z' }),
      ],
    }
    try {
      render(
        // The page has the app's header, with its badge.
        <BrandProvider>
          <InboxPage view="reviews" />
        </BrandProvider>,
      )
      load([])
      await act(async () => {
        accounts.forEach((l) => l())
        await new Promise((r) => setTimeout(r, 0))
      })
      // The list's row (the open review beside it names the author too).
      const row = (author: string) =>
        screen
          .getAllByText(author)
          .map((el) => el.closest('li'))
          .find((li) => li !== null)!
      // Both stay to reply to; only the new one is unread.
      expect(within(row('Wei Ling Ong')).getByText('Unread')).toBeInTheDocument()
      expect(within(row('Marcus Tan')).queryByText('Unread')).toBeNull()
      expect(inbox()).toHaveAccessibleName('Inbox, 1 unread')
    } finally {
      server.reviews = null
      server.stored = null
    }
  })
})
