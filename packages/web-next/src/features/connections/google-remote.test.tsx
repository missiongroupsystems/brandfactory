import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { allBrands, setAllBrands } from '@/features/all-brands/all-brands'
import { ConnectionsPage } from './connections-page'
import { MAX_LOCATIONS, resetGoogle, suggestAll, takePickerNext } from './google'
import { LocationPicker } from './google-picker'
import { GoogleReturn } from './google-return'
import { BRANDS } from '@/data/brands'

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
/** The account behind the owner's report: several outlets of two brands. */
const OUTLETS = [
  { account: '111', id: '1', title: 'Carlitos Casa de Comidas', address: '' },
  { account: '111', id: '2', title: 'Casa Vostra - Jem', address: '' },
  { account: '111', id: '3', title: 'Casa Vostra - Raffles City', address: '' },
  { account: '111', id: '4', title: 'Casa Vostra - Tampines Mall', address: '' },
  { account: '111', id: '5', title: 'Casa Vostra - Wisma Atria', address: '' },
  { account: '111', id: '6', title: 'Chin Mee Chin - NEX', address: '' },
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
  setAllBrands(false)
})

const page = () =>
  render(
    <BrandProvider>
      <ConnectionsPage />
    </BrandProvider>,
  )
const row = () => screen.getByText('Google Business Profile', { selector: 'span' }).closest('li')!
const linked = (
  brandId: string,
  google: { name: string; locations: { id: string; title: string }[] } | null,
) => act(() => states.forEach((h) => h(brandId, { brand: { id: brandId }, google })))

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
      body: { locations: [{ account: '111', id: '9001', title: 'Casa Vostra Orchard' }] },
    }
    page()
    linked('casa-vostra', { name: 'Tech Mission', locations: [] })
    expect(within(row()).getByText('Pick locations', { selector: 'span' })).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    const orchard = await within(dialog).findByRole('checkbox', { name: /Casa Vostra Orchard/ })
    expect(orchard).toHaveAttribute('aria-checked', 'true')
    expect(within(dialog).getByRole('checkbox', { name: /Temper Bar/ })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent.at(-1)).toEqual({
      method: 'PUT',
      url: 'https://core.test/brands/casa-vostra/google/location',
      body: { locations: [{ account: '111', id: '9001' }] },
    })
    expect(within(row()).getByText('Casa Vostra Orchard')).toBeInTheDocument()
  })

  it('picks several outlets: every one named for the brand starts ticked, and Save keeps the set', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations: OUTLETS,
        suggested: '2',
        canPick: true,
      },
    }
    answers['PUT https://core.test/brands/casa-vostra/google/location'] = {
      body: { locations: OUTLETS.slice(1, 4).map(({ address: _, ...l }) => l) },
    }
    page()
    linked('casa-vostra', { name: 'Tech Mission', locations: [] })
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    await within(dialog).findByRole('checkbox', { name: /Casa Vostra - Jem/ })
    const ticked = () =>
      within(dialog)
        .getAllByRole('checkbox')
        .filter((c) => c.getAttribute('aria-checked') === 'true')
        .map((c) => c.textContent)
    expect(ticked()).toEqual([
      'Casa Vostra - Jem',
      'Casa Vostra - Raffles City',
      'Casa Vostra - Tampines Mall',
      'Casa Vostra - Wisma Atria',
    ])
    // Untick one; none left ticked turns Save off.
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Wisma Atria/ }))
    expect(ticked()).toHaveLength(3)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(sent.at(-1)).toEqual({
      method: 'PUT',
      url: 'https://core.test/brands/casa-vostra/google/location',
      body: {
        locations: [
          { account: '111', id: '2' },
          { account: '111', id: '3' },
          { account: '111', id: '4' },
        ],
      },
    })
    expect(within(row()).getByText('Casa Vostra - Jem + 2 more')).toBeInTheDocument()
  })

  it('opens on the brand’s own locations, and Save is off with none ticked', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: { account: '111', id: '3', title: 'Casa Vostra - Raffles City' },
        picked: [
          { account: '111', id: '3', title: 'Casa Vostra - Raffles City' },
          { account: '111', id: '6', title: 'Chin Mee Chin - NEX' },
        ],
        locations: OUTLETS,
        suggested: '2',
        canPick: true,
      },
    }
    page()
    linked('casa-vostra', {
      name: 'Tech Mission',
      locations: [
        { id: '3', title: 'Casa Vostra - Raffles City' },
        { id: '6', title: 'Chin Mee Chin - NEX' },
      ],
    })
    expect(within(row()).getByText('Casa Vostra - Raffles City + 1 more')).toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'More for Google Business Profile' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Change locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    const raffles = await within(dialog).findByRole('checkbox', { name: /Raffles City/ })
    const nex = within(dialog).getByRole('checkbox', { name: /Chin Mee Chin - NEX/ })
    expect(raffles).toHaveAttribute('aria-checked', 'true')
    expect(nex).toHaveAttribute('aria-checked', 'true')
    expect(within(dialog).getByRole('checkbox', { name: /Jem/ })).toHaveAttribute(
      'aria-checked',
      'false',
    )
    fireEvent.click(raffles)
    fireEvent.click(nex)
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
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
    linked('casa-vostra', { name: 'Tech Mission', locations: [] })
    fireEvent.click(within(row()).getByRole('button', { name: 'Pick locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    expect(
      await within(dialog).findByText(
        'Only the person who connected Google, or an owner or admin of the company, picks the locations.',
      ),
    ).toBeInTheDocument()
    expect(within(dialog).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  })

  it('Disconnect forgets the brand’s account on the server', async () => {
    answers['DELETE https://core.test/brands/casa-vostra/google'] = { status: 200, body: null }
    page()
    linked('casa-vostra', {
      name: 'Tech Mission',
      locations: [{ id: '9001', title: 'Casa Vostra Orchard' }],
    })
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
    setAllBrands(true)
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

  it('on All brands, each brand’s row opens its outlets; Save keeps each brand’s set', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations: OUTLETS,
        suggested: '2',
        canPick: true,
      },
    }
    for (const b of ['casa-vostra', 'temper', 'carlitos']) {
      answers[`PUT https://core.test/brands/${b}/google/location`] = { body: { locations: [] } }
    }
    // Temper reads Chin Mee Chin - NEX already: its row starts on that one.
    linked('temper', {
      name: 'Tech Mission',
      locations: [{ id: '6', title: 'Chin Mee Chin - NEX' }],
    })
    const onClose = vi.fn()
    render(
      <BrandProvider>
        <LocationPicker brands={BRANDS.slice(0, 3)} onClose={onClose} />
      </BrandProvider>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Pick each brand’s locations' })
    const casa = await within(dialog).findByRole('button', { name: /Casa Vostra/ })
    expect(casa).toHaveTextContent('Casa Vostra - Jem + 3 more')
    expect(within(dialog).getByRole('button', { name: /Temper/ })).toHaveTextContent(
      'Chin Mee Chin - NEX',
    )
    expect(within(dialog).getByRole('button', { name: /Carlitos/ })).toHaveTextContent(
      'Carlitos Casa de Comidas',
    )
    fireEvent.click(casa)
    expect(casa).toHaveAttribute('aria-expanded', 'true')
    const list = within(dialog).getByRole('group', { name: 'Casa Vostra’s locations' })
    fireEvent.click(within(list).getByRole('checkbox', { name: /Wisma Atria/ }))
    expect(casa).toHaveTextContent('Casa Vostra - Jem + 2 more')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(
      sent.filter((x) => x.method === 'PUT').map((x) => [x.url.split('/')[4], x.body]),
    ).toEqual([
      ['casa-vostra', { locations: ['2', '3', '4'].map((id) => ({ account: '111', id })) }],
      ['temper', { locations: [{ account: '111', id: '6' }] }],
      ['carlitos', { locations: [{ account: '111', id: '1' }] }],
    ])
  })

  it('on All brands, a brand with none ticked is named, and Save leaves it as it is', async () => {
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations: OUTLETS,
        suggested: '2',
        canPick: true,
      },
    }
    answers['PUT https://core.test/brands/casa-vostra/google/location'] = {
      body: { locations: [] },
    }
    const onClose = vi.fn()
    render(
      <BrandProvider>
        <LocationPicker brands={[BRANDS[0]!, BRANDS[2]!]} onClose={onClose} />
      </BrandProvider>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Pick each brand’s locations' })
    const carlitos = await within(dialog).findByRole('button', { name: /^Carlitos/ })
    expect(within(dialog).queryByText(/No location ticked/)).toBeNull()
    fireEvent.click(carlitos)
    const list = within(dialog).getByRole('group', { name: 'Carlitos’s locations' })
    fireEvent.click(within(list).getByRole('checkbox', { name: /Carlitos Casa de Comidas/ }))
    expect(
      within(dialog).getByText('No location ticked for Carlitos: Save leaves it as it is.'),
    ).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(sent.filter((x) => x.method === 'PUT').map((x) => x.url.split('/')[4])).toEqual([
      'casa-vostra',
    ])
  })

  it('ticks at most 50 locations for a brand, and says so at the cap', async () => {
    const many = Array.from({ length: MAX_LOCATIONS + 2 }, (_, i) => ({
      account: '111',
      id: String(100 + i),
      title: `Casa Vostra - Outlet ${i + 1}`,
      address: '',
    }))
    expect(suggestAll('Casa Vostra', many)).toHaveLength(MAX_LOCATIONS)
    answers['GET https://core.test/brands/casa-vostra/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations: many,
        suggested: '100',
        canPick: true,
      },
    }
    render(
      <BrandProvider>
        <LocationPicker brands={[BRANDS[0]!]} onClose={() => {}} />
      </BrandProvider>,
    )
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    await waitFor(() =>
      expect(within(dialog).getAllByRole('checkbox', { checked: true })).toHaveLength(
        MAX_LOCATIONS,
      ),
    )
    expect(within(dialog).getByText('A brand reads up to 50 locations.')).toBeTruthy()
    const last = within(dialog).getByRole('checkbox', { name: /Outlet 52/ })
    fireEvent.click(last)
    expect(last).toHaveAttribute('aria-checked', 'false')
  })

  it('on All brands, a brand’s red “Pick locations” opens the picker on that brand', async () => {
    answers['GET https://core.test/brands/temper/google'] = {
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations: OUTLETS,
        suggested: null,
        canPick: true,
      },
    }
    linked('temper', { name: 'Tech Mission', locations: [] })
    act(() => setAllBrands(true))
    page()
    const rows = screen.getByRole('list', { name: 'Each brand’s location' })
    fireEvent.click(within(rows).getByRole('button', { name: 'Pick locations' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick the Google locations' })
    expect(within(dialog).getByText('Temper’s reviews come from each one you tick.')).toBeTruthy()
  })

  it('on All brands, “No location” shows in grey only when the account lists no location at all', async () => {
    const setup = (locations: unknown[]) => ({
      body: {
        account: { name: 'Tech Mission' },
        location: null,
        picked: [],
        locations,
        suggested: null,
        canPick: true,
      },
    })
    // Carlitos's account lists nothing. Temper's lists outlets, none with Temper's name (as "Fat
    // Cow" beside "FatCow Japanese Wagyu"): the person may still tick one, so it stays red.
    answers['GET https://core.test/brands/carlitos/google'] = setup([])
    answers['GET https://core.test/brands/temper/google'] = setup(OUTLETS)
    linked('carlitos', { name: 'Tech Mission', locations: [] })
    linked('temper', { name: 'Tech Mission', locations: [] })
    act(() => setAllBrands(true))
    const view = page()
    const rows = () => screen.getByRole('list', { name: 'Each brand’s location' })
    const rowOf = (name: string) => within(rows()).getByText(name).closest('li')!
    const none = await within(rowOf('Carlitos')).findByRole('button', { name: 'No location' })
    expect(none).toHaveClass('text-ink-3')
    expect(none).not.toHaveClass('text-fail-ink')
    expect(within(rowOf('Temper')).getByRole('button', { name: 'Pick locations' })).toHaveClass(
      'text-fail-ink',
    )
    const gets = () => sent.filter((x) => x.method === 'GET').length
    expect(gets()).toBe(2)
    // A remount reads no list again: each account's list is read once in the page session.
    view.unmount()
    page()
    expect(
      await within(rowOf('Carlitos')).findByRole('button', { name: 'No location' }),
    ).toBeVisible()
    expect(gets()).toBe(2)
    // The grey row still opens the picker, on that brand.
    fireEvent.click(within(rowOf('Carlitos')).getByRole('button', { name: 'No location' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pick each brand’s locations' })
    const open = within(dialog)
      .getAllByRole('button', { expanded: true })
      .map((b) => b.textContent)
    expect(open).toHaveLength(1)
    expect(open[0]).toMatch(/^Carlitos/)
  })

  it('on All brands, a sign-in to another Google account clears the grey “No location”', async () => {
    const setup = (name: string, locations: unknown[]) => ({
      body: {
        account: { name },
        location: null,
        picked: [],
        locations,
        suggested: null,
        canPick: true,
      },
    })
    answers['GET https://core.test/brands/carlitos/google'] = setup('Tech Mission', [])
    linked('carlitos', { name: 'Tech Mission', locations: [] })
    act(() => setAllBrands(true))
    page()
    const rowOf = () =>
      within(screen.getByRole('list', { name: 'Each brand’s location' }))
        .getByText('Carlitos')
        .closest('li')!
    await within(rowOf()).findByRole('button', { name: 'No location' })
    // Another account, which lists Carlitos's outlet: the row asks to pick again.
    answers['GET https://core.test/brands/carlitos/google'] = setup('Carlitos Group', OUTLETS)
    linked('carlitos', { name: 'Carlitos Group', locations: [] })
    expect(within(rowOf()).getByRole('button', { name: 'Pick locations' })).toHaveClass(
      'text-fail-ink',
    )
    await waitFor(() =>
      expect(sent.filter((x) => x.url.endsWith('/brands/carlitos/google'))).toHaveLength(2),
    )
    expect(within(rowOf()).getByRole('button', { name: 'Pick locations' })).toBeVisible()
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
    expect(allBrands()).toBe(false)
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
    expect(allBrands()).toBe(true)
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
