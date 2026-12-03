import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setAllBrands } from '@/features/all-brands/all-brands'
import { BrandProvider } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

// On the core, through the real `request()` and the web app's route table: only the network and
// the account load are stand-ins, so a roster route the table does not name fails here.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const ACCOUNT = vi.hoisted(() => ({
  brands: [
    {
      id: 'casa-vostra',
      orgId: 'co-a',
      name: 'Casa Vostra',
      handle: '@casavostra',
      line: '',
      linked: [],
      timezone: 'Asia/Singapore',
      position: 0,
    },
    {
      id: 'temper',
      orgId: 'co-a',
      name: 'Temper',
      handle: '@temper',
      line: '',
      linked: [],
      timezone: 'Asia/Singapore',
      position: 1,
    },
    {
      id: 'carlitos',
      orgId: 'co-b',
      name: 'Carlitos',
      handle: '@carlitos',
      line: '',
      linked: [],
      timezone: 'Asia/Singapore',
      position: 2,
    },
  ],
  companies: [],
  user: { name: 'Ann', email: 'ann@example.com' },
  coreName: 'Ann',
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  onAccount: (listener: (a: unknown) => void) => {
    listener(ACCOUNT)
    return () => undefined
  },
  onState: () => () => undefined,
  loadBrand: async () => undefined,
}))
vi.mock('next/navigation', () => ({ usePathname: () => '/creators' }))

const ID = '00000000-0000-4000-8000-00000000a001'
const ana = (brands: string[], keptBrands: string[] = []) => ({
  id: ID,
  orgId: 'co-a',
  slug: 'ana-lee',
  name: 'Ana Lee',
  category: null,
  status: 'active',
  accounts: [
    {
      platform: 'instagram',
      handle: 'ana.cooks',
      followers: 12000,
      engagement: 2.4,
      url: null,
      picture: null,
    },
  ],
  brands,
  keptBrands,
  tags: [],
  categories: [],
})

/** `wait`: the answer comes only once it settles, so a test can hold a request on its way. */
type Answer = { status?: number; body: unknown; wait?: Promise<void> }
/** The roster the core answers now, and the answers to the link moves. */
let roster: unknown[] = []
let answers: Record<string, Answer> = {}
const sent: Array<{ op: string; body: unknown }> = []
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  const op = url.replace('https://core.test/ops/brandbase/', '')
  const body = init?.body ? JSON.parse(String(init.body)) : undefined
  sent.push({ op, body })
  const fixed: Record<string, unknown> = {
    'influencer.list': roster,
    'influencer.profile_list': [],
    'influencer.hidden_list': [],
    'influencer.read': { ...(roster[0] as object), notes: '', engagements: [] },
    'influencer.contact_read': { email: null, phone: null, address: null, dietary: null },
  }
  const answer = answers[op] ?? (op in fixed ? { body: fixed[op] } : undefined)
  if (!answer) throw new Error(`unexpected request ${url}`)
  await answer.wait
  return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200 })
})

beforeEach(() => {
  // Every creator, those with no brand too, shows on All brands; one brand lists only its own.
  setAllBrands(true)
  localStorage.setItem('brandbase.session', JSON.stringify({ access: 'member' }))
  vi.stubGlobal('fetch', fetchMock)
  sent.length = 0
  answers = {}
})
afterEach(() => {
  cleanup()
  setAllBrands(false)
  vi.unstubAllGlobals()
})

async function openAna() {
  const { RosterPage } = await import('./roster-page')
  const { loadRoster } = await import('./roster-store')
  await act(() => loadRoster())
  render(
    <BrandProvider>
      <RosterPage />
    </BrandProvider>,
  )
  fireEvent.click(await screen.findByText('Ana Lee'))
  return screen.getByRole('dialog', { name: 'Ana Lee' })
}

const linkCalls = () => sent.filter((s) => s.op.startsWith('influencer.brand_'))

describe('a creator’s brands on the core', { timeout: 20_000 }, () => {
  it('adds a brand of the company from the menu and removes one, through the link moves', async () => {
    roster = [ana(['casa-vostra'])]
    const panel = await openAna()
    fireEvent.click(within(panel).getByRole('button', { name: 'Add brand' }))
    const menu = screen.getByRole('menu', { name: 'Brands' })
    // Only the person's own company's brands: no Carlitos.
    expect(
      within(menu)
        .getAllByRole('menuitemcheckbox')
        .map((b) => b.textContent),
    ).toEqual(['Casa Vostra', 'Temper'])
    answers['influencer.brand_link'] = { body: { id: ID, brands: ['casa-vostra', 'temper'] } }
    fireEvent.click(within(menu).getByRole('menuitemcheckbox', { name: 'Temper' }))
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Temper' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await waitFor(() =>
      expect(linkCalls()).toEqual([
        { op: 'influencer.brand_link', body: { brand: 'temper', id: ID } },
      ]),
    )
    // Escape closes the menu, and the panel stays.
    fireEvent.keyDown(within(menu).getByRole('menuitemcheckbox', { name: 'Temper' }), {
      key: 'Escape',
    })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Ana Lee' })).toBeInTheDocument()

    roster = [ana(['temper'])]
    answers['influencer.brand_unlink'] = { body: { id: ID, brands: ['temper'] } }
    const brands = within(panel).getByRole('list', { name: 'Brands' })
    fireEvent.click(within(brands).getByRole('button', { name: 'Remove Casa Vostra' }))
    expect(within(brands).queryByText('Casa Vostra')).toBeNull()
    await waitFor(() =>
      expect(linkCalls().at(-1)).toEqual({
        op: 'influencer.brand_unlink',
        body: { id: ID, brand: 'casa-vostra' },
      }),
    )
    // The roster is read again once the core has answered: it shows what the core keeps.
    await waitFor(() =>
      expect(sent.filter((s) => s.op === 'influencer.list').length).toBeGreaterThan(1),
    )
    expect(within(brands).getByText('Temper')).toBeInTheDocument()
  })

  it('offers no remove for a brand a post or an engagement keeps', async () => {
    roster = [ana(['casa-vostra', 'temper'], ['casa-vostra'])]
    const panel = await openAna()
    const brands = within(panel).getByRole('list', { name: 'Brands' })
    expect(within(brands).queryByRole('button', { name: 'Remove Casa Vostra' })).toBeNull()
    expect(within(brands).getByRole('button', { name: 'Remove Temper' })).toBeInTheDocument()
    fireEvent.click(within(panel).getByRole('button', { name: 'Add brand' }))
    const kept = screen.getByRole('menuitemcheckbox', { name: /Casa Vostra/ })
    expect(kept).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(kept)
    await new Promise((r) => setTimeout(r, 0))
    expect(linkCalls()).toEqual([])
  })

  it('waits on a brand while its link is on its way: a second press sends nothing', async () => {
    roster = [ana([])]
    const panel = await openAna()
    let answer = () => {}
    const wait = new Promise<void>((r) => (answer = r))
    answers['influencer.brand_link'] = { body: { id: ID, brands: ['temper'] }, wait }
    answers['influencer.brand_unlink'] = { body: { id: ID, brands: [] } }
    fireEvent.click(within(panel).getByRole('button', { name: 'Add brand' }))
    const temper = () => screen.getByRole('menuitemcheckbox', { name: 'Temper' })
    fireEvent.click(temper())
    await waitFor(() => expect(linkCalls()).toHaveLength(1))
    expect(temper()).toHaveAttribute('aria-checked', 'true')
    expect(temper()).toHaveAttribute('aria-disabled', 'true')
    // A second press, in the menu or on the remove badge, sends no unlink behind the link.
    fireEvent.click(temper())
    fireEvent.click(within(panel).getByRole('button', { name: 'Remove Temper' }))
    await new Promise((r) => setTimeout(r, 0))
    expect(linkCalls()).toHaveLength(1)
    expect(temper()).toHaveAttribute('aria-checked', 'true')
    // The answer comes: the brand can be pressed again.
    roster = [ana(['temper'])]
    await act(async () => answer())
    await waitFor(() => expect(temper()).not.toHaveAttribute('aria-disabled'))
    fireEvent.click(temper())
    await waitFor(() =>
      expect(linkCalls().at(-1)).toEqual({
        op: 'influencer.brand_unlink',
        body: { id: ID, brand: 'temper' },
      }),
    )
  })

  it('shows what the core keeps after it refuses a link', async () => {
    roster = [ana([])]
    const panel = await openAna()
    answers['influencer.brand_link'] = {
      status: 409,
      body: { error: { code: 'BRAND_ELSEWHERE', message: 'the brand belongs to another company' } },
    }
    fireEvent.click(within(panel).getByRole('button', { name: 'Add brand' }))
    fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Temper' }))
    const remove = () => within(panel).queryByRole('button', { name: 'Remove Temper' })
    expect(remove()).toBeInTheDocument()
    // Refused: the roster is read again, and the brand goes, in the list and in the menu.
    await waitFor(() => expect(remove()).toBeNull())
    expect(screen.getByRole('menuitemcheckbox', { name: 'Temper' })).toHaveAttribute(
      'aria-checked',
      'false',
    )
  })
  it('closes an empty menu on Escape and leaves the panel open', async () => {
    // A person of a company the caller reaches no brand of: the menu has no rows.
    roster = [{ ...ana([]), orgId: 'co-z' }]
    const panel = await openAna()
    fireEvent.click(within(panel).getByRole('button', { name: 'Add brand' }))
    expect(screen.getByRole('menu', { name: 'Brands' })).toHaveTextContent(
      'No brand of this creator’s company to add',
    )
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Ana Lee' })).not.toHaveClass('bb-sheet-out')
  })

  it('takes the kept brands from the read of the person, which is newer than the list', async () => {
    roster = [ana(['casa-vostra', 'temper'])]
    answers['influencer.read'] = {
      body: { ...ana(['casa-vostra', 'temper'], ['casa-vostra']), notes: '', engagements: [] },
    }
    const panel = await openAna()
    const brands = within(panel).getByRole('list', { name: 'Brands' })
    await waitFor(() =>
      expect(within(brands).queryByRole('button', { name: 'Remove Casa Vostra' })).toBeNull(),
    )
    expect(within(brands).getByRole('button', { name: 'Remove Temper' })).toBeInTheDocument()
  })
  it('keeps the roster as it is when the read of a person brings the same kept brands', async () => {
    roster = [ana(['casa-vostra'], ['casa-vostra'])]
    const { loadRoster, useNotes, useRoster } = await import('./roster-store')
    const { renderHook } = await import('@testing-library/react')
    await act(() => loadRoster())
    const list = renderHook(() => useRoster())
    const before = list.result.current
    const notes = renderHook(() => useNotes(before[0]!))
    await waitFor(() => expect(notes.result.current.notes).toBe(''))
    expect(list.result.current).toBe(before)
  })
})
