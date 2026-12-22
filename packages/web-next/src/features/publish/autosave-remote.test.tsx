import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetConnections } from '@/features/connections/connections-store'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as NotAvailable from '@/features/connections/not-available'
import type * as RosterStore from '@/features/roster/roster-store'
import type * as Remote from '@/lib/remote'

import { Composer } from './composer'
import { AUTO_SAVE_MS } from './unsaved'

// Auto-save on the core: what reaches the server, and what a lost network does.
const net = vi.hoisted(() => ({
  calls: [] as Array<{ call: string; body: unknown }>,
  /** How many more requests fail as a lost network would. */
  down: 0,
  report: vi.fn(),
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  // The app's queue, as `sent` runs it: a quiet save puts no refusal on the message line.
  sent: (_b: string, send: () => Promise<unknown>, opts: { quiet?: boolean } = {}) =>
    send().then(
      () => null,
      (err: Error) => {
        if (!opts.quiet) net.report(err.message)
        return err.message
      },
    ),
  request: async (method: string, path: string, body?: unknown) => {
    if (net.down > 0) {
      net.down--
      throw new TypeError('Failed to fetch')
    }
    net.calls.push({ call: `${method} ${path}`, body })
    return {}
  },
  push: vi.fn(),
  loadBrand: async () => undefined,
  onState: () => () => undefined,
  report: net.report,
}))
vi.mock('@/features/connections/not-available', async (original) => ({
  ...(await original<typeof NotAvailable>()),
  notAvailable: () => false,
}))
vi.mock('@/features/roster/roster-store', async (original) => ({
  ...(await original<typeof RosterStore>()),
  loadRoster: async () => undefined,
}))
vi.mock('next/navigation', () => ({
  usePathname: () => '/post/new',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
})
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  resetConnections()
  resetIdeas()
  net.calls = []
  net.down = 0
  net.report.mockClear()
  window.localStorage.clear()
})
afterEach(() => vi.useRealTimers())

const page = { leave: () => undefined as void }
function Page() {
  const { brand } = useBrand()
  const [open, setOpen] = React.useState(true)
  React.useEffect(() => {
    page.leave = () => setOpen(false)
  })
  return open ? <Composer key={brand.id} /> : null
}
const show = () =>
  render(
    <BrandProvider>
      <Page />
    </BrandProvider>,
  )
const settle = () => act(() => void vi.advanceTimersByTime(1))
const type = (value: string) =>
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Caption' })[0]!, { target: { value } })
/** Runs the debounce and lets the save's requests answer. */
const wait = async () => {
  act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS))
  for (let i = 0; i < 5; i++) await act(async () => undefined)
}
const creates = () => net.calls.filter((c) => c.call === 'POST /brands/casa-vostra/posts')
const patches = () => net.calls.filter((c) => /^PATCH \/brands\/casa-vostra\/posts\//.test(c.call))

describe('auto-save on the core', () => {
  it('makes the post once, then each later save updates it under the same id', async () => {
    show()
    settle()
    type('First words.')
    await wait()
    expect(creates()).toHaveLength(1)
    const id = (creates()[0]!.body as { id: string }).id
    expect(patches().at(-1)).toMatchObject({
      call: `PATCH /brands/casa-vostra/posts/${id}`,
      body: { caption: 'First words.' },
    })
    type('First words, and more.')
    act(() => page.leave())
    for (let i = 0; i < 5; i++) await act(async () => undefined)
    expect(creates()).toHaveLength(1)
    expect(patches().at(-1)).toMatchObject({
      call: `PATCH /brands/casa-vostra/posts/${id}`,
      body: { caption: 'First words, and more.' },
    })
    expect(net.report).toHaveBeenCalledWith('Draft saved')
  })

  it('says nothing when a save fails, keeps a copy, and tries again on the next change', async () => {
    show()
    settle()
    net.down = 1
    type('Offline words.')
    await wait()
    expect(creates()).toHaveLength(0)
    expect(net.report).not.toHaveBeenCalled()
    expect(localStorage.getItem('brandbase.unsaved.casa-vostra.new')).not.toBeNull()
    type('Offline words, back online.')
    await wait()
    expect(creates()).toHaveLength(1)
    expect(patches().at(-1)?.body).toMatchObject({ caption: 'Offline words, back online.' })
    expect(net.report).not.toHaveBeenCalled()
    expect(localStorage.getItem('brandbase.unsaved.casa-vostra.new')).toBeNull()
  })

  it('tries again when the network comes back', async () => {
    show()
    settle()
    net.down = 1
    type('Words on a train.')
    await wait()
    expect(patches()).toHaveLength(0)
    act(() => void window.dispatchEvent(new Event('online')))
    for (let i = 0; i < 5; i++) await act(async () => undefined)
    expect(patches().at(-1)?.body).toMatchObject({ caption: 'Words on a train.' })
  })

  it('says once that the work is kept in the browser when the save on leave fails', async () => {
    show()
    settle()
    net.down = 10
    type('Lost network.')
    act(() => page.leave())
    for (let i = 0; i < 5; i++) await act(async () => undefined)
    expect(net.report).toHaveBeenCalledTimes(1)
    expect(net.report).toHaveBeenCalledWith('Not saved yet: your changes are kept in this browser.')
    expect(localStorage.getItem('brandbase.unsaved.casa-vostra.new')).not.toBeNull()
  })
})
