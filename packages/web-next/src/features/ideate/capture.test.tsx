import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RemoteError } from '@/lib/remote'
import type * as Remote from '@/lib/remote'

import { BrandMenu } from './brand-menu'
import { CaptureLink, loadSaving, resetSaving, type Saving } from './capture'
import { SavingPage, usernameOf } from './saving-page'

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const server = vi.hoisted(() => ({
  calls: [] as { call: string; body: unknown }[],
  saving: null as unknown,
  faces: null as unknown,
  refuses: null as Error | null,
  down: false,
  /** Only the reads fail. */
  blind: false,
  /** The next read answers when it settles, with what was so when it was asked. */
  slow: null as Promise<void> | null,
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  request: async (method: string, path: string, body?: unknown) => {
    server.calls.push({ call: `${method} ${path}`, body })
    if (server.down || (server.blind && method === 'GET')) throw new Error('down')
    if (method !== 'GET' && server.refuses) throw server.refuses
    if (path.endsWith('/faces')) return server.faces
    const { saving, slow } = server
    server.slow = null
    await slow
    return saving
  },
}))
vi.mock('@/features/schedule/posts-store', () => {
  const brands = [
    { id: 'casa', name: 'Casa Vostra', orgId: 'co-a' },
    { id: 'osteria', name: 'Osteria', orgId: 'co-a' },
    { id: 'temper', name: 'Temper', orgId: 'co-b' },
  ]
  const companies = [{ id: 'co-a', name: 'Mission' }]
  return { useBrand: () => ({ brand: brands[0], brands, companies }) }
})
vi.mock('@/components/brand-mark', () => ({ BrandMark: () => null, BrandStack: () => null }))
vi.mock('@/components/app-header', () => ({ AppHeader: () => null }))

const ONE = { id: '178', username: 'mission.saves', brand: null }
const set = (saving: Partial<Saving>) => {
  server.saving = { manage: true, accounts: [], people: [], asking: [], ...saving }
}
const changes = () => server.calls.filter((c) => !c.call.startsWith('GET'))
const open = async () => {
  render(<SavingPage />)
  await screen.findByRole('button', { name: 'Add an account' })
  return screen
}

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
  server.calls.length = 0
  server.refuses = null
  server.blind = false
  server.faces = { accounts: {}, people: {}, recent: [] }
  resetSaving()
})

describe('the save accounts on Shared', () => {
  it('names each account that saves here, and not one that saves to another brand', async () => {
    set({
      accounts: [
        ONE,
        { id: '179', username: 'casa.saves', brand: 'casa' },
        { id: '180', username: 'osteria.saves', brand: 'osteria' },
      ],
    })
    render(<CaptureLink />)
    expect(await screen.findByText('@mission.saves')).toBeVisible()
    expect(screen.getByText('@casa.saves')).toBeVisible()
    expect(screen.queryByText('@osteria.saves')).toBeNull()
    expect(server.calls.map((c) => c.call)).toEqual(['GET /brands/casa/saving'])
  })

  it('shows nothing to a member before an account is added, and Set up to who may add one', async () => {
    set({ manage: false })
    const { unmount, container } = render(<CaptureLink />)
    await waitFor(() => expect(server.calls).toHaveLength(1))
    expect(container).toBeEmptyDOMElement()
    unmount()
    resetSaving()
    set({ manage: true })
    render(<CaptureLink />)
    expect(await screen.findByRole('link', { name: 'Set up' })).toHaveAttribute('href', '/saving')
  })

  it('names no account that stopped working, and tells an admin', async () => {
    set({ accounts: [{ ...ONE, dead: true }] })
    render(<CaptureLink />)
    expect(await screen.findByRole('link', { name: 'An account stopped working' })).toBeVisible()
    expect(screen.queryByText('@mission.saves')).toBeNull()
  })

  it('links an admin to the page and tells a member who to ask', async () => {
    set({ accounts: [ONE], asking: [{ handle: 'guest', name: '' }] })
    const { unmount } = render(<CaptureLink />)
    expect(await screen.findByRole('link', { name: '1 waiting' })).toHaveAttribute(
      'href',
      '/saving',
    )
    unmount()
    resetSaving()
    set({ manage: false, accounts: [ONE] })
    render(<CaptureLink />)
    expect(await screen.findByText(/Ask an admin to add you\./)).toBeVisible()
    expect(screen.queryByRole('link', { name: /Manage|Set up/ })).toBeNull()
  })
})

describe('the Save by DM page', () => {
  it('starts with the accounts alone', async () => {
    set({})
    const page = await open()
    expect(page.queryByText('Trusted senders')).toBeNull()
  })

  it('allows who waits', async () => {
    set({
      accounts: [ONE],
      asking: [
        { handle: 'ana.cooks', name: 'Ana' },
        { handle: 'guest', name: '' },
      ],
    })
    const sheet = await open()
    set({ accounts: [ONE], people: [{ handle: 'ana.cooks', name: 'Ana' }] })
    fireEvent.click(sheet.getByRole('button', { name: 'Allow @ana.cooks' }))
    expect(await sheet.findByRole('button', { name: 'Remove @ana.cooks' })).toBeVisible()
    expect(changes()).toEqual([
      { call: 'PUT /brands/casa/saving/people/ana.cooks', body: undefined },
    ])
  })

  it('limits a person to some brands of the company, and never to none', async () => {
    const ana = { handle: 'ana.cooks', name: 'Ana', brands: null as string[] | null }
    set({ accounts: [ONE], people: [ana] })
    const page = await open()
    const what = 'Brands @ana.cooks can save to'
    fireEvent.click(page.getByRole('button', { name: `${what}: All brands` }))
    const group = within(page.getByRole('group', { name: what }))
    expect(group.getAllByRole('button').map((b) => b.textContent)).toEqual([
      'All brands',
      'Casa Vostra',
      'Osteria',
    ])
    // Two presses before the first is kept: both count.
    const call = 'PUT /brands/casa/saving/people/ana.cooks'
    set({ accounts: [ONE], people: [{ ...ana, brands: ['casa', 'osteria'] }] })
    fireEvent.click(group.getByRole('button', { name: 'Osteria' }))
    fireEvent.click(group.getByRole('button', { name: 'Casa Vostra' }))
    await waitFor(() =>
      expect(changes()).toEqual([
        { call, body: { brands: ['osteria'] } },
        { call, body: { brands: ['osteria', 'casa'] } },
      ]),
    )
    set({ accounts: [ONE], people: [{ ...ana, brands: ['osteria'] }] })
    fireEvent.click(group.getByRole('button', { name: 'Casa Vostra' }))
    await waitFor(() => expect(changes()).toHaveLength(3))
    // The last one stays on.
    fireEvent.click(group.getByRole('button', { name: 'Osteria' }))
    fireEvent.click(group.getByRole('button', { name: 'All brands' }))
    await waitFor(() => expect(changes()).toHaveLength(4))
    expect(changes()[3]).toEqual({ call, body: { brands: null } })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(page.queryByRole('group')).toBeNull()
  })

  it('says when no account saves to a person’s brands', async () => {
    set({
      accounts: [{ ...ONE, brand: 'casa' }],
      people: [
        { handle: 'ana.cooks', name: 'Ana', brands: ['osteria'] },
        { handle: 'ben', name: 'Ben', brands: ['casa'] },
      ],
    })
    const page = await open()
    expect(page.getAllByText('No account saves to their brands')).toHaveLength(1)
  })

  it('gives a long list of brands a search', async () => {
    const onPick = vi.fn(async () => true)
    const brands = Array.from({ length: 40 }, (_, i) => ({ id: `b${i}`, name: `Brand ${i}` }))
    render(
      <BrandMenu
        label="Brands"
        brands={brands}
        picked={['b30']}
        every="All"
        many
        onPick={onPick}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Brands: Brand 30' }))
    // What is picked comes first, after All.
    expect(within(screen.getByRole('group')).getAllByRole('button')[1]).toHaveTextContent(
      'Brand 30',
    )
    fireEvent.change(screen.getByLabelText('Search brands'), { target: { value: 'brand 17' } })
    expect(within(screen.getByRole('group')).getAllByRole('button')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Brand 17' }))
    expect(onPick).toHaveBeenCalledWith(['b30', 'b17'])
  })

  it('offers who messaged the account to pick from, with their pictures', async () => {
    const picture = 'https://scontent.cdninstagram.com/ana.jpg'
    server.faces = {
      accounts: {},
      people: {},
      recent: [{ handle: 'ana.cooks', name: 'Ana Lee', picture }],
    }
    set({ accounts: [ONE] })
    const page = await open()
    const field = page.getByLabelText('Instagram username')
    await waitFor(() => {
      fireEvent.focus(field)
      fireEvent.change(field, { target: { value: 'an' } })
      expect(page.getByRole('option', { name: /Ana Lee/ })).toBeVisible()
    })
    const option = page.getByRole('option', { name: /Ana Lee/ })
    expect(option.querySelector('img')?.getAttribute('src')).toContain('ana.jpg')
    // The name typed in part is what Enter would add, never someone it is near to; Tab adds none.
    expect(page.getByRole('option', { selected: true })).toHaveTextContent('Use @an')
    fireEvent.keyDown(field, { key: 'Tab' })
    expect(changes()).toEqual([])
    fireEvent.click(option)
    await waitFor(() => expect(changes()[0]?.call).toBe('PUT /brands/casa/saving/people/ana.cooks'))
  })

  it('adds a person by username or profile link, and refuses what is neither', async () => {
    set({ accounts: [ONE] })
    const sheet = await open()
    const field = sheet.getByLabelText('Instagram username')
    fireEvent.change(field, { target: { value: 'not a name' } })
    fireEvent.submit(field)
    expect(sheet.getByRole('alert')).toHaveTextContent('That is not an Instagram username.')
    expect(changes()).toEqual([])
    fireEvent.change(field, { target: { value: 'https://www.instagram.com/Ana.Cooks/?hl=en' } })
    // Enter on the name typed in whole adds it.
    fireEvent.keyDown(field, { key: 'Enter' })
    await waitFor(() => expect(field).toHaveValue(''))
    expect(changes()[0]!.call).toBe('PUT /brands/casa/saving/people/ana.cooks')
    expect(usernameOf('..')).toBeNull()
    expect(usernameOf('https://www.instagram.com/reel/ABC123/')).toBeNull()
    expect(usernameOf('instagram.com/stories/ana.cooks/123/')).toBe('ana.cooks')
    expect(usernameOf('reel')).toBe('reel')
    expect(usernameOf('m.instagram.com/ana.cooks')).toBe('ana.cooks')
    expect(usernameOf('https://www.tiktok.com/@ana')).toBeNull()
  })

  it('changes where an account saves among the company’s own brands, and shows a refusal', async () => {
    set({ accounts: [ONE] })
    const sheet = await open()
    fireEvent.click(sheet.getByRole('button', { name: 'Where @mission.saves saves: Any brand' }))
    const where = within(sheet.getByRole('group'))
    expect(where.getAllByRole('button').map((o) => o.textContent)).toEqual([
      'Any brand',
      'Casa Vostra',
      'Osteria',
    ])
    server.refuses = new RemoteError(403, 'RULE', 'only an owner or admin can change this')
    fireEvent.click(where.getByRole('button', { name: 'Osteria' }))
    expect(await sheet.findByRole('alert')).toHaveTextContent(
      'Only an owner or admin can change this.',
    )
    expect(changes()).toEqual([
      { call: 'PUT /brands/casa/saving/accounts/178', body: { brand: 'osteria' } },
    ])
  })

  it('removes an account on a second press only', async () => {
    set({ accounts: [ONE] })
    const sheet = await open()
    fireEvent.click(sheet.getByRole('button', { name: 'Remove @mission.saves' }))
    fireEvent.click(sheet.getByRole('button', { name: 'Keep' }))
    expect(changes()).toEqual([])
    fireEvent.click(sheet.getByRole('button', { name: 'Remove @mission.saves' }))
    set({})
    fireEvent.click(sheet.getByRole('button', { name: 'Remove' }))
    await waitFor(() => expect(sheet.queryByText('@mission.saves')).toBeNull())
    expect(changes().map((c) => c.call)).toEqual(['DELETE /brands/casa/saving/accounts/178'])
  })

  it('says when an account stopped working', async () => {
    set({ accounts: [{ ...ONE, dead: true }] })
    const page = await open()
    expect(page.getByText('Stopped working')).toBeVisible()
    expect(page.getByRole('button', { name: 'Connect again' })).toBeVisible()
  })

  it('says when it did not load, and tries again', async () => {
    server.down = true
    render(<SavingPage />)
    const again = await screen.findByRole('button', { name: 'Try again' })
    server.down = false
    set({ accounts: [ONE] })
    fireEvent.click(again)
    expect(await screen.findByText('@mission.saves')).toBeVisible()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows no old settings when they do not read after a change', async () => {
    set({ accounts: [ONE], asking: [{ handle: 'ana.cooks', name: 'Ana' }] })
    await open()
    server.blind = true
    fireEvent.click(screen.getByRole('button', { name: /^Allow/ }))
    expect(await screen.findByText('This page did not load.')).toBeVisible()
    expect(changes()).toHaveLength(1)
    server.blind = false
    set({ accounts: [ONE], people: [{ handle: 'ana.cooks', name: 'Ana', brands: null }] })
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('@ana.cooks')).toBeVisible()
  })

  it('leaves out a read from before a change that answers after it', async () => {
    set({ accounts: [ONE], asking: [{ handle: 'ana.cooks', name: 'Ana' }] })
    await open()
    let go = () => {}
    server.slow = new Promise<void>((done) => (go = done))
    const old = loadSaving('casa')
    set({ accounts: [ONE], people: [{ handle: 'ana.cooks', name: 'Ana', brands: null }] })
    fireEvent.click(screen.getByRole('button', { name: /^Allow/ }))
    expect(await screen.findByRole('button', { name: /^Remove @ana.cooks/ })).toBeVisible()
    go()
    await act(() => old)
    expect(screen.getByRole('button', { name: /^Remove @ana.cooks/ })).toBeVisible()
  })

  it('gives a member no control', async () => {
    set({ manage: false, accounts: [ONE] })
    render(<SavingPage />)
    await waitFor(() => expect(server.calls).toHaveLength(1))
    expect(screen.queryByRole('button')).toBeNull()
  })
})
