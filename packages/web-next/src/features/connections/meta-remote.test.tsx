import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { ConnectionsPage } from './connections-page'
import { pickPage, resetMake } from './make'

// On the core, with the server's own Meta app: Instagram and Facebook connect by Facebook's sign-in.
const requests = vi.hoisted(() => [] as Array<{ call: string; body?: unknown }>)
const server = vi.hoisted(() => ({
  refuse: null as string | null,
  reloaded: [] as string[],
  pictures: {} as { instagram?: string | null; facebook?: string | null },
}))
const states = vi.hoisted(() => [] as Array<(brandId: string, state: Remote.BrandState) => void>)
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  demoOf: () => undefined,
  platformOn: (p: string) => ['instagram', 'facebook', 'meta'].includes(p),
  request: async (method: string, path: string, body?: unknown) => {
    if (path.endsWith('/meta/pictures')) return server.pictures
    requests.push({ call: `${method} ${path}`, ...(body !== undefined && { body }) })
    if (server.refuse) throw new Error(server.refuse)
    return path.endsWith('/meta/connect') ? { url: 'https://www.facebook.com/dialog' } : {}
  },
  push: (_brandId: string, send: () => Promise<unknown>) => void send(),
  loadBrand: async (brandId: string) => {
    server.reloaded.push(brandId)
  },
  onState: (h: (brandId: string, state: Remote.BrandState) => void) => {
    if (new Error().stack?.includes('connections/make.ts')) states.push(h)
    return () => undefined
  },
  onAccount: () => () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/brand/connections',
  useRouter: () => ({ push: vi.fn() }),
}))

const page = () =>
  render(
    <BrandProvider>
      <ConnectionsPage />
    </BrandProvider>,
  )
const linked = (state: Partial<Remote.BrandState>) =>
  act(async () => states[0]!('casa-vostra', { brand: { id: 'casa-vostra' }, ...state }))
const meta = () => screen.getByRole('button', { name: /^Meta/ })
const accounts = () => screen.getByRole('list', { name: 'Linked accounts' })
const BOTH = {
  instagram: { name: 'casavostra', accountId: '17841400000000001', via: 'meta' },
  facebook: { name: 'Casa Vostra', accountId: '1001', via: 'meta' },
}

afterEach(() => {
  requests.length = 0
  server.refuse = null
  server.reloaded.length = 0
  server.pictures = {}
  act(() => resetMake())
})

describe('Meta on Connections: Instagram and Facebook in one row', () => {
  it('connects both by one Facebook sign-in, with no sheet to type ids in', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    page()
    expect(screen.getByText('Instagram and Facebook')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Connect Instagram' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Connect Meta' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://www.facebook.com/dialog'))
    expect(requests).toEqual([{ call: 'POST /brands/casa-vostra/meta/connect' }])
    expect(screen.queryByRole('dialog')).toBeNull()
    vi.unstubAllGlobals()
  })

  it('opens on the two accounts, with their names and pictures', async () => {
    server.pictures = { instagram: 'https://cdn.test/ig.jpg', facebook: null }
    page()
    await linked(BOTH)
    expect(screen.getByText('Connected')).toBeInTheDocument()
    expect(meta()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('list', { name: 'Linked accounts' })).toBeNull()
    fireEvent.click(meta())
    expect(meta()).toHaveAttribute('aria-expanded', 'true')
    const [ig, fb] = within(accounts()).getAllByRole('listitem')
    expect(ig).toHaveTextContent('@casavostraInstagram')
    expect(fb).toHaveTextContent('Casa VostraFacebook Page')
    await waitFor(() => expect(ig!.querySelector('img')).not.toBeNull())
    // Facebook gave none: its logo stays.
    expect(fb!.querySelector('img')).toBeNull()
    fireEvent.click(meta())
    expect(meta()).toHaveAttribute('aria-expanded', 'false')
  })

  it('says when only one is linked, and connects the other from its line', async () => {
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    page()
    await linked({ facebook: BOTH.facebook })
    expect(screen.getByText('Only Facebook connected')).toBeInTheDocument()
    // Open without a press, so the missing one's Connect shows.
    expect(meta()).toHaveAttribute('aria-expanded', 'true')
    const [ig] = within(accounts()).getAllByRole('listitem')
    expect(within(ig!).getByText('Not connected')).toBeInTheDocument()
    fireEvent.click(within(ig!).getByRole('button', { name: 'Connect Instagram' }))
    await waitFor(() => expect(assign).toHaveBeenCalled())
    vi.unstubAllGlobals()
    await linked({ instagram: BOTH.instagram })
    expect(screen.getByText('Only Instagram connected')).toBeInTheDocument()
  })

  it('is open on the accounts once, right after the sign-in linked them', async () => {
    await pickPage('casa-vostra', 'sealed', '1001')
    await linked(BOTH)
    const first = page()
    expect(meta()).toHaveAttribute('aria-expanded', 'true')
    first.unmount()
    page()
    expect(meta()).toHaveAttribute('aria-expanded', 'false')
  })

  it('forgets both together with one Disconnect, and one typed in for Make with them', async () => {
    page()
    await linked(BOTH)
    fireEvent.click(screen.getByRole('button', { name: 'More for Meta' }))
    expect(screen.getByRole('menuitem', { name: 'Reconnect' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    expect(screen.getByRole('button', { name: 'Connect Meta' })).toBeInTheDocument()
    await waitFor(() => expect(server.reloaded).toEqual(['casa-vostra']))
    expect(requests).toEqual([{ call: 'DELETE /brands/casa-vostra/meta' }])

    await linked({ ...BOTH, facebook: { ...BOTH.facebook, via: 'make' } })
    fireEvent.click(screen.getByRole('button', { name: 'More for Meta' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(requests).toHaveLength(3))
    expect(requests.slice(1)).toEqual([
      { call: 'DELETE /brands/casa-vostra/meta' },
      { call: 'DELETE /brands/casa-vostra/make/facebook' },
    ])
  })

  it('stops at a refused Disconnect and reads back what the server keeps', async () => {
    page()
    await linked({ ...BOTH, facebook: { ...BOTH.facebook, via: 'make' } })
    server.refuse = 'only the owners and admins link Instagram and Facebook'
    fireEvent.click(screen.getByRole('button', { name: 'More for Meta' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }))
    await waitFor(() => expect(server.reloaded).toEqual(['casa-vostra']))
    expect(requests).toEqual([{ call: 'DELETE /brands/casa-vostra/meta' }])
  })
})
