import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { connectionsAll, setConnectionsAll } from './connections-all'
import { ConnectionsPage } from './connections-page'
import { resetGoogle, takePickerNext } from './google'
import { GoogleReturn } from './google-return'

// On the core, through the real `request()` and the web app's route table: only the network is a
// stand-in, so a Google route `ACCOUNT_ROUTES` does not name fails here.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const server = vi.hoisted(() => ({ google: true }))
const states = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
const replace = vi.hoisted(() => vi.fn())
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  platformOn: (p: string) => p === 'gbp' && server.google,
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if (new Error().stack?.includes('connections/google.ts')) states.push(h)
    return () => undefined
  },
  onAccount: () => () => undefined,
  loadBrand: async () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/brand/connections',
  useRouter: () => ({ push: vi.fn(), replace }),
}))

type Answer = { status?: number; body: unknown }
let answers: Record<string, Answer> = {}
const sent: Array<{ method: string; url: string; body: unknown }> = []
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const method = init?.method ?? 'GET'
  sent.push({ method, url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
  const answer = answers[`${method} ${url}`]
  if (!answer) throw new Error(`unexpected request ${method} ${url}`)
  return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 })
})

const LOCATIONS = [
  { account: '111', id: '9002', title: 'Temper Bar', address: '' },
  { account: '111', id: '9001', title: 'Casa Vostra Orchard', address: '1 Orchard Rd, Singapore' },
]

beforeEach(() => {
  localStorage.setItem('brandbase.session', JSON.stringify({ access: 'member' }))
  vi.stubGlobal('fetch', fetchMock)
  server.google = true
  sent.length = 0
  answers = {}
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  act(() => resetGoogle())
  setConnectionsAll(false)
})

const page = () =>
  render(
    <BrandProvider>
      <ConnectionsPage />
    </BrandProvider>,
  )
const row = () => screen.getByText('Google Business Profile', { selector: 'span' }).closest('li')!
const linked = (brandId: string, google: { name: string; location: string | null } | null) =>
  act(() => states.forEach((h) => h(brandId, { brand: { id: brandId }, google })))

describe('Google Business Profile on Connections', () => {
  it('connects through Google’s sign-in, sent to the server', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    answers['POST https://core.test/brands/casa-vostra/google/connect'] = {
      body: { url: 'https://accounts.google.com/o/oauth2/v2/auth?x' },
    }
    page()
    expect(within(row()).getByText('Reviews, and the replies you post')).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'Connect Google Business Profile' }))
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x'),
    )
    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: 'https://core.test/brands/casa-vostra/google/connect',
    })
  })

  it('says it is unavailable when the server has no Google client', () => {
    server.google = false
    page()
    expect(within(row()).getByRole('button', { name: 'Unavailable' })).toBeInTheDocument()
    expect(within(row()).queryByRole('button', { name: /Connect/ })).not.toBeInTheDocument()
  })

  it('asks for a location once signed in, suggests the closest name, and keeps the one picked', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        locations: LOCATIONS,
        suggested: '9001',
        canPick: true,
      },
    }
    answers['PUT https://core.test/brands/casa-vostra/google/location'] = {
      body: { location: { account: '111', id: '9001', title: 'Casa Vostra Orchard' } },
    }
    page()
    linked('casa-vostra', { name: 'Tech Mission', location: null })
    expect(within(row()).getByText('Pick a location')).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick location' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google location' })
    const orchard = await within(dialog).findByRole('radio', { name: /Casa Vostra Orchard/ })
    expect(orchard).toHaveAttribute('aria-checked', 'true')
    expect(within(dialog).getByRole('radio', { name: /Temper Bar/ })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent.at(-1)).toEqual({
      method: 'PUT',
      url: 'https://core.test/brands/casa-vostra/google/location',
      body: { account: '111', id: '9001' },
    })
    expect(within(row()).getByText('Casa Vostra Orchard')).toBeInTheDocument()
  })

  it('tells a member who may not pick the location who can, and offers no Save', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        locations: [],
        suggested: null,
        canPick: false,
      },
    }
    page()
    linked('casa-vostra', { name: 'Tech Mission', location: null })
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick location' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google location' })
    expect(
      await within(dialog).findByText(
        'Only the person who connected Google, or an owner or admin of the company, picks the location.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('Disconnect forgets the brand’s account on the server', async () => {
    answers['DELETE https://core.test/brands/casa-vostra/google'] = { status: 200, body: null }
    page()
    linked('casa-vostra', { name: 'Tech Mission', location: 'Casa Vostra Orchard' })
    fireEvent.click(within(row()).getByRole('button', { name: 'More for Google Business Profile' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() =>
      expect(sent.at(-1)).toMatchObject({
        method: 'DELETE',
        url: 'https://core.test/brands/casa-vostra/google',
      }),
    )
    expect(
      within(row()).getByRole('button', { name: 'Connect Google Business Profile' }),
    ).toBeInTheDocument()
  })

  it('on All brands, one sign-in for every brand', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    answers['POST https://core.test/google/connect-all'] = {
      body: { url: 'https://accounts.google.com/o/oauth2/v2/auth?all', skipped: [] },
    }
    setConnectionsAll(true)
    page()
    const card = screen.getByRole('region', { name: 'Google Business Profile' })
    fireEvent.click(
      within(card).getByRole('button', { name: 'Connect Google Business Profile on every brand' }),
    )
    await waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?all'),
    )
    expect(sent[0]).toMatchObject({
      method: 'POST',
      url: 'https://core.test/google/connect-all',
      body: { brands: ['casa-vostra', 'temper', 'carlitos'] },
    })
  })

  it('the return page sends Google’s code to the server and opens the picker on Connections', async () => {
    answers['POST https://core.test/google/callback'] = {
      body: { brandId: 'casa-vostra', name: 'Tech Mission' },
    }
    render(
      <BrandProvider>
        <GoogleReturn code="c1" state="s1" declined={null} />
      </BrandProvider>,
    )
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/brand/connections'))
    expect(sent[0]).toEqual({
      method: 'POST',
      url: 'https://core.test/google/callback',
      body: { code: 'c1', state: 's1' },
    })
    expect(takePickerNext()).toBe('brand')
    expect(connectionsAll()).toBe(false)
  })

  it('the return page from All brands opens All brands', async () => {
    answers['POST https://core.test/google/callback'] = {
      body: { brandIds: ['casa-vostra', 'temper'], skipped: [], name: 'Tech Mission' },
    }
    render(
      <BrandProvider>
        <GoogleReturn code="c1" state="s1" declined={null} />
      </BrandProvider>,
    )
    await waitFor(() => expect(replace).toHaveBeenCalled())
    expect(takePickerNext()).toBe('all')
    expect(connectionsAll()).toBe(true)
  })

  it('the return page says a declined sign-in in words, and sends nothing', () => {
    render(
      <BrandProvider>
        <GoogleReturn code={null} state={null} declined="access_denied" />
      </BrandProvider>,
    )
    expect(
      screen.getByText(
        'Google Business Profile was not connected. Access was not allowed on Google.',
      ),
    ).toBeInTheDocument()
    expect(sent).toEqual([])
  })
})
