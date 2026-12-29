import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RemoteError } from '@/lib/remote'
import type * as Remote from '@/lib/remote'

import { CaptureLink, resetSaving, type Saving } from './capture'
import { usernameOf } from './save-sheet'

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const server = vi.hoisted(() => ({
  calls: [] as { call: string; body: unknown }[],
  saving: null as unknown,
  refuses: null as Error | null,
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  request: async (method: string, path: string, body?: unknown) => {
    server.calls.push({ call: `${method} ${path}`, body })
    if (method !== 'GET' && server.refuses) throw server.refuses
    return server.saving
  },
}))
vi.mock('@/features/schedule/posts-store', () => {
  const brands = [
    { id: 'casa', name: 'Casa Vostra', orgId: 'co-a' },
    { id: 'osteria', name: 'Osteria', orgId: 'co-a' },
    { id: 'temper', name: 'Temper', orgId: 'co-b' },
  ]
  return { useBrand: () => ({ brand: brands[0], brands }) }
})

const ONE = { id: '178', username: 'mission.saves', brand: null }
const set = (saving: Partial<Saving>) => {
  server.saving = { manage: true, accounts: [], people: [], asking: [], ...saving }
}
const changes = () => server.calls.filter((c) => !c.call.startsWith('GET'))
const open = async () => {
  render(<CaptureLink />)
  fireEvent.click(await screen.findByRole('button', { name: /Set up|Manage|waiting/ }))
  return within(screen.getByRole('dialog', { name: 'Save from Instagram' }))
}

beforeEach(() => {
  server.calls.length = 0
  server.refuses = null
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
    set({ manage: true })
    const sheet = await open()
    expect(sheet.getByRole('button', { name: 'Add an account' })).toBeVisible()
    expect(sheet.queryByText('Who can save')).toBeNull()
  })

  it('says how many wait, and allows or ignores them', async () => {
    set({
      accounts: [ONE],
      asking: [
        { handle: 'ana.cooks', name: 'Ana' },
        { handle: 'guest', name: '' },
      ],
    })
    const sheet = await open()
    expect(screen.getByRole('button', { name: '2 waiting' })).toBeInTheDocument()
    set({ accounts: [ONE], people: [{ handle: 'ana.cooks', name: 'Ana' }] })
    fireEvent.click(sheet.getByRole('button', { name: 'Allow @ana.cooks' }))
    expect(await sheet.findByRole('button', { name: 'Remove @ana.cooks' })).toBeVisible()
    expect(changes()).toEqual([
      { call: 'PUT /brands/casa/saving/people/ana.cooks', body: undefined },
    ])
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
    fireEvent.submit(field)
    await waitFor(() => expect(field).toHaveValue(''))
    expect(changes()[0]!.call).toBe('PUT /brands/casa/saving/people/ana.cooks')
    expect(usernameOf('..')).toBeNull()
  })

  it('changes where an account saves among the company’s own brands, and shows a refusal', async () => {
    set({ accounts: [ONE] })
    const sheet = await open()
    const where = sheet.getByLabelText('Where @mission.saves saves')
    expect(
      within(where)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Asks which brand', 'Casa Vostra', 'Osteria'])
    server.refuses = new RemoteError(403, 'RULE', 'only an owner or admin can change this')
    fireEvent.change(where, { target: { value: 'osteria' } })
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

  it('offers a member the people but no account control, and says when one stopped', async () => {
    set({ manage: false, accounts: [{ ...ONE, dead: true }] })
    const sheet = await open()
    expect(sheet.getByText('Stopped working')).toBeVisible()
    expect(sheet.queryByRole('button', { name: /Connect again|Add an account/ })).toBeNull()
    expect(sheet.queryByRole('button', { name: 'Remove @mission.saves' })).toBeNull()
    expect(sheet.getByLabelText('Instagram username')).toBeVisible()
  })
})
