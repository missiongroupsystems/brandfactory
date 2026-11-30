import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BrandProvider } from '@/features/schedule/posts-store'
import type { BrandState } from '@/lib/remote'
import type * as Remote from '@/lib/remote'

import { IdeatePage } from './ideate-page'

// On the core, with Pinterest set up: the board picker's first read fails (Pinterest refused the
// account, as production's 403 did). The picker says what to do and offers Try again and Connect again. Its own file: the
// picker keeps the setup read last per brand for the page load, and here none is read yet.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const hydrate = vi.hoisted(() => {
  const fns: Array<(id: string, s: BrandState) => void> = []
  return { fns, fn: (id: string, s: BrandState) => fns.forEach((f) => f(id, s)) }
})
const sends = vi.hoisted(() => [] as Array<[string, string, unknown]>)
const answers = vi.hoisted(() => ({}) as Record<string, unknown>)
// Requests the core refuses, as "METHOD path".
const refused = vi.hoisted(() => new Set<string>())
afterEach(() => refused.clear())
// How often the brand's whole state was loaded again.
const loads = vi.hoisted(() => ({ n: 0 }))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  demoOf: () => undefined,
  platformOn: (platform: string) => platform === 'pinterest',
  onState: (fn: (id: string, s: BrandState) => void) => {
    const stack = new Error().stack ?? ''
    if (stack.includes('ideas-store') || stack.includes('connections-store')) hydrate.fns.push(fn)
    return () => undefined
  },
  onAccount: () => () => undefined,
  // The brand reloads after a change: the state the test set last comes back.
  loadBrand: async (id: string) => {
    loads.n += 1
    hydrate.fn(id, current)
  },
  push: (_brandId: string, send: () => Promise<unknown>) => void send(),
  report: () => undefined,
  request: async (method: string, path: string, body?: unknown) => {
    sends.push([method, path, body])
    if (refused.has(`${method} ${path}`)) throw new Error('the core refused')
    const answer = answers[path]
    if (answer instanceof Error) throw answer
    return answer ?? {}
  },
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/ideate',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
)

const pin = (id: string, title: string) => ({
  id,
  title,
  link: null,
  image: `https://i.pinimg.com/600x/${id}.jpg`,
  width: 600,
  height: 900,
})
const SALSA = {
  id: '222',
  name: 'Salsa',
  url: 'https://www.pinterest.com/brand.pins/salsa/',
  pins: [pin('p2', 'Green salsa')],
}

const current: BrandState = {
  brand: { id: 'casa-vostra', name: 'Casa Vostra' },
  ideas: [],
  connections: [{ key: 'pinterest', status: 'connected' }],
  pinterest: { username: 'brand.pins' },
  moodboard: { boards: [], posts: [] },
}

function openMoodboard() {
  render(
    <BrandProvider>
      <IdeatePage />
    </BrandProvider>,
  )
  act(() => hydrate.fn('casa-vostra', current))
}

describe('the board picker when Pinterest refuses the account', () => {
  it('says what to do, and offers Connect again and Try again', async () => {
    answers['/brands/casa-vostra/pinterest/pins'] = { boards: [SALSA] }
    // Production's answer for one brand (30 Nov): Pinterest refused the boards read with a 403.
    answers['/brands/casa-vostra/pinterest'] = new Error(
      'Pinterest refused access to this account. Connect Pinterest again. If it still fails, tell the Brand Base team',
    )
    // The sign-in's start waits until the test lets it fail.
    let fail: (err: Error) => void = () => undefined
    answers['/brands/casa-vostra/pinterest/connect'] = new Promise((_, reject) => (fail = reject))
    openMoodboard()
    fireEvent.click(await screen.findByRole('button', { name: 'Pinterest boards' }))
    expect(await screen.findByText(/^Pinterest refused access to this account\./)).toBeVisible()

    // Connect again asks the server to start this brand's sign-in. Meanwhile the card keeps its
    // place and both actions wait.
    fireEvent.click(screen.getByRole('button', { name: 'Connect Pinterest again' }))
    expect(await screen.findByRole('button', { name: 'Connecting…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled()
    expect(screen.queryByLabelText('Loading boards')).toBeNull()
    expect(sends).toContainEqual(['POST', '/brands/casa-vostra/pinterest/connect', undefined])

    // The sign-in cannot start: its reason shows in the same place.
    act(() => fail(new Error('Pinterest is not set up')))
    expect(await screen.findByText('Pinterest is not set up.')).toBeVisible()

    // Try again reads once more, and the boards show once Pinterest answers.
    answers['/brands/casa-vostra/pinterest'] = {
      account: { username: 'brand.pins' },
      boards: [
        { id: '222', name: 'Salsa', pinCount: 1, cover: null, url: SALSA.url, picked: true },
      ],
    }
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    const boards = await screen.findByRole('group', { name: 'Boards' })
    expect(within(boards).getByRole('checkbox', { name: /Salsa/ })).toBeVisible()
    expect(screen.queryByText(/refused access/)).toBeNull()
  })
})
