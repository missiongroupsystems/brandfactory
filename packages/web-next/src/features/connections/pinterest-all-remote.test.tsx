import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { startPinterest } from '@/features/ideate/pinterest'
import { PinterestReturn } from '@/features/ideate/pinterest-return'
import { calendarPlace } from '@/features/schedule/calendar-view'

import { connectionsAll, pinterestFlow, setConnectionsAll } from './connections-all'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type { BrandState } from '@/lib/remote'
import type * as Remote from '@/lib/remote'

import { ConnectionsPage } from './connections-page'
import { keepSkipped, skippedLastTime } from './pinterest-all'

// On the core, with a server whose Pinterest app is set up. The connections store's state
// listener is kept, so a test hands it each brand's state.
const hydrate = vi.hoisted(() => {
  const fns: Array<(id: string, s: BrandState) => void> = []
  return { fns, fn: (id: string, s: BrandState) => fns.forEach((f) => f(id, s)) }
})
const sends = vi.hoisted(() => [] as Array<[string, string, unknown]>)
const answers = vi.hoisted(() => ({}) as Record<string, unknown>)
const replace = vi.hoisted(() => vi.fn())
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  demoOf: () => undefined,
  platformOn: (platform: string) => platform === 'pinterest',
  onState: (fn: (id: string, s: BrandState) => void) => {
    if ((new Error().stack ?? '').includes('connections-store')) hydrate.fns.push(fn)
    return () => undefined
  },
  onAccount: () => () => undefined,
  loadBrand: async () => ({}),
  push: (_brandId: string, send: () => Promise<unknown>) => void send(),
  report: () => undefined,
  request: async (method: string, path: string, body?: unknown) => {
    sends.push([method, path, body])
    return answers[path] ?? {}
  },
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/brand/connections',
  useRouter: () => ({ push: vi.fn(), replace, back: vi.fn() }),
}))

afterEach(async () => {
  // The page clears All brands on a timer once it leaves: let it run before the next test.
  cleanup()
  await new Promise((done) => setTimeout(done))
  sends.length = 0
  for (const k of Object.keys(answers)) delete answers[k]
  setConnectionsAll(false)
  keepSkipped([])
  vi.unstubAllGlobals()
})

const state = (id: string, username: string | null): BrandState =>
  ({
    brand: { id },
    connections: username ? [{ key: 'pinterest', status: 'off' }] : [],
    pinterest: username ? { username } : null,
  }) as unknown as BrandState

function Page() {
  const { brands } = useBrand()
  return brands.length > 0 ? <ConnectionsPage /> : null
}

describe('Connections on All brands, on the core', () => {
  it('asks to replace the accounts brands hold, then signs in once for every brand', async () => {
    hydrate.fn('casa-vostra', state('casa-vostra', 'casa.pins'))
    hydrate.fn('temper', state('temper', 'temper.pins'))
    setConnectionsAll(true)
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    answers['/pinterest/connect-all'] = { url: 'https://www.pinterest.com/oauth/?x', skipped: [] }
    render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Connect Pinterest on every brand' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Replace Pinterest?' })
    const rows = within(dialog)
      .getAllByRole('listitem')
      .map((r) => r.textContent)
    expect(rows).toEqual(['Casa Vostra@casa.pins', 'Temper@temper.pins'])
    // Nothing goes to the server before the confirm.
    expect(sends).toEqual([])
    fireEvent.click(within(dialog).getByRole('button', { name: 'Replace on 2 brands' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://www.pinterest.com/oauth/?x'))
    // The return page leads back to Connections if this sign-in fails.
    expect(pinterestFlow()).toBe('all')
    const [call] = sends.filter(([, path]) => path === '/pinterest/connect-all')
    // Every brand in the switcher, in its order.
    const brands = (call![2] as { brands: string[] }).brands
    expect(brands.slice(0, 2)).toEqual(['casa-vostra', 'temper'])
    expect(brands.length).toBeGreaterThan(2)
  })

  it('shows each brand’s account after the return, and names a brand left as it was', () => {
    hydrate.fn('casa-vostra', state('casa-vostra', 'shared'))
    hydrate.fn('temper', state('temper', 'temper.pins'))
    setConnectionsAll(true)
    keepSkipped(['temper'])
    render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    const list = within(screen.getByRole('list', { name: 'Brands' }))
    expect(list.getByText('@shared')).toBeVisible()
    expect(list.getByText('@temper.pins')).toBeVisible()
    expect(screen.getByText(/^Not changed: Temper/)).toBeVisible()
  })
})

describe('the return from Connect on All brands', () => {
  it('opens Connections on All brands', async () => {
    answers['/pinterest/callback'] = {
      brandIds: ['casa-vostra'],
      skipped: ['temper'],
      username: 'shared',
    }
    render(
      <BrandProvider>
        <PinterestReturn code="c" state="s" />
      </BrandProvider>,
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/brand/connections'))
    expect(connectionsAll()).toBe(true)
    // The calendar keeps its own place.
    expect(calendarPlace().all).toBe(false)
    // The page it opens names the brand the server skipped.
    expect(skippedLastTime()).toEqual(['temper'])
  })
})

describe('the start of a sign-in', () => {
  it('keeps that it was for one brand, after one for all brands', async () => {
    window.sessionStorage.setItem('bb-pinterest-flow', 'all')
    answers['/brands/casa-vostra/pinterest/connect'] = { url: 'https://www.pinterest.com/oauth/?y' }
    vi.stubGlobal('location', { ...window.location, assign: vi.fn() })
    await startPinterest('casa-vostra')
    expect(pinterestFlow()).toBe('brand')
  })
})

describe('leaving Connections', () => {
  it('clears All brands, so the next Connections shows one brand', async () => {
    setConnectionsAll(true)
    const { unmount } = render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    expect(screen.getByRole('button', { name: /on every brand$/ })).toBeVisible()
    // The URL is the next page's (jsdom's "/") when the page unmounts.
    unmount()
    await new Promise((done) => setTimeout(done))
    expect(connectionsAll()).toBe(false)
  })

  it('keeps All brands while the URL is still Connections (React mounts twice in development)', async () => {
    window.history.pushState(null, '', '/brand/connections')
    setConnectionsAll(true)
    const { unmount } = render(
      <BrandProvider>
        <Page />
      </BrandProvider>,
    )
    unmount()
    await new Promise((done) => setTimeout(done))
    expect(connectionsAll()).toBe(true)
    window.history.pushState(null, '', '/')
  })
})
