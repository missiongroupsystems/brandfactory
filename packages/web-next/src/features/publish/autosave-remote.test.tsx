import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetConnections } from '@/features/connections/connections-store'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as NotAvailable from '@/features/connections/not-available'
import type * as RosterStore from '@/features/roster/roster-store'
import type * as Remote from '@/lib/remote'
import { signOut } from '@/lib/remote'

import { Composer } from './composer'
import type * as Jpeg from './jpeg'
import { AUTO_SAVE_MS } from './unsaved'

// Auto-save on the core, through the real `request()`, `sent()` and route table: only the network
// (`fetch`) is a stand-in.
vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CORE_URL = 'https://core.test'
})
const core = vi.hoisted(() => ({
  loaded: false,
  pastaVersion: 3,
  /** The store's own hydrate, so a test can answer a read of the brand late. */
  hydrate: null as null | (() => void),
}))
vi.mock('@/lib/remote', async (original) => {
  const { demoAsCore } = await import('@/test-core-state')
  return {
    ...(await original<typeof Remote>()),
    // The brand's posts as the core sends them, with the pasta draft at its version.
    onState: (hydrate: (id: string, state: unknown) => void) => {
      const load = () => {
        const state = demoAsCore('casa-vostra')
        for (const p of state.posts as Array<{ id: string; version?: number }>) {
          p.version = p.id === 'pasta' ? core.pastaVersion : 1
        }
        hydrate('casa-vostra', state)
      }
      if (core.loaded) {
        load()
        core.hydrate = load
      }
      return () => undefined
    },
    onAccount: () => () => undefined,
  }
})
vi.mock('@/features/connections/not-available', async (original) => ({
  ...(await original<typeof NotAvailable>()),
  notAvailable: () => false,
}))
const roster = vi.hoisted(() => ({ loads: 0 }))
vi.mock('@/features/roster/roster-store', async (original) => ({
  ...(await original<typeof RosterStore>()),
  loadRoster: async () => {
    roster.loads++
  },
}))
// A PNG's conversion never ends here: its pending tile stays while the person leaves.
vi.mock('./jpeg', async (original) => {
  const real = await original<typeof Jpeg>()
  return {
    ...real,
    toJpeg: async (file: File) =>
      file.type === 'image/jpeg' ? file : new Promise<File>(() => undefined),
  }
})
vi.mock('next/navigation', () => ({
  usePathname: () => '/post/new',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))

/** The server, by the move each request names. */
const net = {
  calls: [] as Array<{ op: string; input: Record<string, unknown> }>,
  /** Every request tried, also the ones a lost network stopped. */
  tried: [] as Array<{ op: string; input: Record<string, unknown> }>,
  /** How many more requests fail as a lost network would. */
  down: 0,
  /** The next edit is refused: the post changed elsewhere, was deleted, or a rule refuses it. */
  refuse: null as null | { status: number; code: string; message: string },
  versions: {} as Record<string, number>,
}
const reported: string[] = []
vi.stubGlobal(
  'fetch',
  vi.fn(async (url: string, init?: RequestInit) => {
    const op = url.replace('https://core.test/ops/brandbase/', '')
    const input = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {}
    net.tried.push({ op, input })
    if (net.down > 0) {
      net.down--
      throw new TypeError('Failed to fetch')
    }
    net.calls.push({ op, input })
    const id = String(input.id ?? '')
    const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
    if (op === 'post.create_draft') {
      net.versions[id] = 1
      return answer({ id, version: 1 })
    }
    if (op === 'post.edit') {
      if (net.refuse) {
        const r = net.refuse
        net.refuse = null
        return answer({ code: r.code, message: r.message }, r.status)
      }
      const now = net.versions[id] ?? core.pastaVersion
      // The core's own check (`post.current_version`): a save over another version is refused.
      if (input.ifVersion !== undefined && input.ifVersion !== now) {
        return answer({ code: 'STALE', message: 'this changed since you opened it' }, 409)
      }
      net.versions[id] = now + 1
      return answer({ id, version: net.versions[id] })
    }
    if (op === 'post.move') {
      net.versions[id] = (net.versions[id] ?? core.pastaVersion) + 1
      return answer({ id, version: net.versions[id] })
    }
    // A read of the brand (after a refusal): the test counts it.
    return answer({ code: 'DOWN', message: 'down' }, 503)
  }),
)

beforeAll(() => {
  core.loaded = true
  URL.createObjectURL = () => `blob:${Math.random()}`
  URL.revokeObjectURL = () => undefined
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
})
let stopProblems = () => undefined as void
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  resetConnections()
  resetIdeas()
  net.calls = []
  net.tried = []
  net.down = 0
  net.refuse = null
  net.versions = {}
  core.pastaVersion = 3
  roster.loads = 0
  reported.length = 0
  window.localStorage.clear()
  // A signed-in account: the dev sign-in's token is its id.
  window.localStorage.setItem('brandbase.session', JSON.stringify({ access: 'user-1' }))
  const { onProblem } = await import('@/lib/remote')
  stopProblems = onProblem((m) => reported.push(m))
})
afterEach(() => {
  stopProblems()
  vi.useRealTimers()
})

const page = {
  leave: () => undefined as void,
  /** Opens a post (or a new one) again, in the same app: the store keeps what it holds. */
  open: (_id?: string) => undefined as void,
  hooks: () => [] as string[],
}
function Page({ postId: first }: { postId?: string }) {
  const { brand, byId, posts } = useBrand()
  const [open, setOpen] = React.useState(true)
  const [postId, setPostId] = React.useState(first)
  React.useEffect(() => {
    page.leave = () => setOpen(false)
    page.open = (id) => {
      setPostId(id)
      setOpen(true)
    }
    page.hooks = () => posts.map((p) => p.hook)
  })
  const post = postId ? byId(postId) : undefined
  return open ? <Composer key={`${brand.id}-${post?.id ?? 'new'}`} post={post} /> : null
}
const show = (postId?: string) =>
  render(
    <BrandProvider>
      <Page postId={postId} />
    </BrandProvider>,
  )
const flush = async () => {
  for (let i = 0; i < 10; i++) await act(async () => undefined)
}
const settle = () => act(() => void vi.advanceTimersByTime(1))
const type = (value: string) =>
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Caption' })[0]!, { target: { value } })
/** Runs the debounce and lets the save's requests answer. */
const wait = async () => {
  act(() => void vi.advanceTimersByTime(AUTO_SAVE_MS))
  await flush()
}
const leave = async () => {
  act(() => page.leave())
  await flush()
}
const ops = (op: string) => net.calls.filter((c) => c.op === op)
const NEW_KEY = 'brandbase.unsaved.user-1.casa-vostra.new'

describe('auto-save on the core', () => {
  it('makes the post once, then updates it under the same id, over the version it holds', async () => {
    show()
    settle()
    type('First words.')
    await wait()
    expect(ops('post.create_draft')).toHaveLength(1)
    const id = ops('post.create_draft')[0]!.input.id
    expect(ops('post.edit').at(-1)!.input).toMatchObject({
      id,
      caption: 'First words.',
      ifVersion: 1,
    })
    type('First words, and more.')
    await leave()
    expect(ops('post.create_draft')).toHaveLength(1)
    expect(ops('post.edit').at(-1)!.input).toMatchObject({
      id,
      caption: 'First words, and more.',
      ifVersion: 2,
    })
    expect(reported).toEqual(['Draft saved'])
    // A background save loads no roster.
    expect(roster.loads).toBe(0)
  })

  it('keeps the copy under the account, and a sign-out clears every copy', async () => {
    show()
    settle()
    net.down = 1
    type('Mine alone.')
    expect(localStorage.getItem(NEW_KEY)).not.toBeNull()
    signOut()
    expect(Object.keys(localStorage).filter((k) => k.startsWith('brandbase.unsaved.'))).toEqual([])
  })

  it('says nothing when a save fails, keeps a copy, and tries again on the next change', async () => {
    show()
    settle()
    net.down = 1
    type('Offline words.')
    await wait()
    expect(ops('post.edit')).toHaveLength(0)
    expect(reported).toEqual([])
    expect(localStorage.getItem(NEW_KEY)).not.toBeNull()
    type('Offline words, back online.')
    await wait()
    expect(ops('post.create_draft')).toHaveLength(1)
    expect(ops('post.edit').at(-1)!.input).toMatchObject({ caption: 'Offline words, back online.' })
    expect(reported).toEqual([])
    expect(localStorage.getItem(NEW_KEY)).toBeNull()
  })

  it('tries again when the network comes back', async () => {
    show()
    settle()
    net.down = 1
    type('Words on a train.')
    await wait()
    expect(ops('post.edit')).toHaveLength(0)
    act(() => void window.dispatchEvent(new Event('online')))
    await flush()
    expect(ops('post.edit').at(-1)!.input).toMatchObject({ caption: 'Words on a train.' })
  })

  it('says once that the work is kept in the browser when the save on leave fails', async () => {
    show()
    settle()
    net.down = 10
    type('Lost network.')
    await leave()
    expect(reported).toEqual(['Not saved yet: your changes are kept in this browser.'])
    expect(localStorage.getItem(NEW_KEY)).not.toBeNull()
  })

  it('stops for a post changed elsewhere, reloads it and says so once', async () => {
    show('pasta')
    settle()
    net.refuse = { status: 409, code: 'STALE', message: 'this changed since you opened it' }
    type('Edited here, changed there.')
    await wait()
    expect(ops('post.edit')[0]!.input).toMatchObject({ id: 'pasta', ifVersion: 3 })
    expect(reported).toEqual(['This post changed elsewhere. Your edits were not saved.'])
    expect(ops('brand.state').length).toBeGreaterThan(0)
    // No more saves from this page, on a change or on leave.
    type('Still typing.')
    await wait()
    await leave()
    expect(ops('post.edit')).toHaveLength(1)
    expect(reported).toHaveLength(1)
  })

  it('stops retrying after a rule refuses the save, and says the reason once', async () => {
    show()
    settle()
    net.refuse = { status: 422, code: 'CHANNELS_FIT', message: 'a story goes to Instagram only' }
    type('Refused by a rule.')
    await wait()
    type('Refused by a rule, again.')
    await wait()
    expect(ops('post.edit')).toHaveLength(1)
    expect(reported).toEqual(['A story goes to Instagram only.'])
  })

  it('drops a copy of a post whose version moved on since', async () => {
    localStorage.setItem(
      'brandbase.unsaved.user-1.casa-vostra.pasta',
      JSON.stringify({
        at: 1,
        version: 2,
        work: { caption: 'Old words from another day.', media: [] },
      }),
    )
    show('pasta')
    settle()
    expect(screen.getAllByRole('textbox', { name: 'Caption' })[0]).not.toHaveValue(
      'Old words from another day.',
    )
    expect(localStorage.getItem('brandbase.unsaved.user-1.casa-vostra.pasta')).toBeNull()
    expect(reported).toEqual([])
  })

  it('starts a draft opened again on the version its last save stored', async () => {
    show()
    settle()
    type('Saved twice.')
    await wait()
    type('Saved twice, then left.')
    await leave()
    const id = String(ops('post.create_draft')[0]!.input.id)
    act(() => page.open(id))
    settle()
    type('Opened again and changed.')
    await wait()
    expect(ops('post.edit').at(-1)!.input).toMatchObject({ id, ifVersion: 3 })
    expect(net.versions[id]).toBe(4)
    expect(reported).toEqual(['Draft saved'])
  })

  it('brings back the copy of a draft left offline when it opens again', async () => {
    show('pasta')
    settle()
    net.down = 10
    type('Written on a plane.')
    await leave()
    expect(reported).toEqual(['Not saved yet: your changes are kept in this browser.'])
    net.down = 0
    act(() => page.open('pasta'))
    settle()
    expect(screen.getAllByRole('textbox', { name: 'Caption' })[0]).toHaveValue(
      'Written on a plane.',
    )
    expect(reported.at(-1)).toBe('Restored your unsaved changes')
    await wait()
    expect(ops('post.edit').at(-1)!.input).toMatchObject({
      id: 'pasta',
      caption: 'Written on a plane.',
      ifVersion: 3,
    })
  })

  it('takes a new post the server never made off the calendar, and makes it later under its id', async () => {
    show()
    settle()
    net.down = 1
    type('Not on the server yet.')
    await wait()
    const tried = String(net.tried.find((c) => c.op === 'post.create_draft')!.input.id)
    expect(page.hooks()).not.toContain('Not on the server yet')
    type('Not on the server yet, now it is.')
    await wait()
    expect(ops('post.create_draft').map((c) => c.input.id)).toEqual([tried])
    expect(page.hooks()).toContain('Not on the server yet, now it is')
  })

  it('says a photo still getting ready was not saved when the save on leave fails', async () => {
    show()
    settle()
    net.down = 10
    type('Offline, with a photo on its way.')
    fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"]')!, {
      target: { files: [new File(['x'], 'shot.png', { type: 'image/png' })] },
    })
    await flush()
    await leave()
    expect(reported).toEqual([
      'Not saved yet: your changes are kept in this browser. A photo was still getting ready and was not saved.',
    ])
  })

  it('takes a new post off the calendar when the person leaves at once while offline', async () => {
    show()
    settle()
    net.down = 10
    type('Left at once, offline.')
    await leave()
    expect(page.hooks()).not.toContain('Left at once, offline')
    expect(ops('post.create_draft')).toHaveLength(0)
  })

  it('takes a new post off the calendar when a 2 s save fails, then the person leaves', async () => {
    show()
    settle()
    net.down = 10
    type('Failed once.')
    await wait()
    expect(page.hooks()).not.toContain('Failed once')
    type('Failed once, then left.')
    await leave()
    expect(page.hooks()).not.toContain('Failed once, then left')
    expect(page.hooks()).not.toContain('Failed once')
  })

  it('keeps the newer version when a read of the brand answers late with an older one', async () => {
    show('pasta')
    settle()
    type('Saved at version 4.')
    await wait()
    expect(net.versions.pasta).toBe(4)
    // A read sent before the save answers now, with the post at version 3.
    act(() => core.hydrate!())
    type('Saved at version 5.')
    await wait()
    expect(ops('post.edit').at(-1)!.input).toMatchObject({ id: 'pasta', ifVersion: 4 })
    expect(net.versions.pasta).toBe(5)
    expect(reported).toEqual([])
    // Opened again, the draft starts on the version its last save stored.
    await leave()
    act(() => core.hydrate!())
    act(() => page.open('pasta'))
    settle()
    type('Saved at version 6.')
    await wait()
    expect(ops('post.edit').at(-1)!.input).toMatchObject({ id: 'pasta', ifVersion: 5 })
    expect(reported).toEqual([])
  })

  it('keeps a restored draft the server has on the calendar when its next save fails', async () => {
    show()
    settle()
    type('Made on the server.')
    await wait()
    const id = String(ops('post.create_draft')[0]!.input.id)
    // Left offline after a change: the copy names the draft the server holds.
    net.down = 10
    type('Made on the server, then edited offline.')
    await leave()
    expect(localStorage.getItem(NEW_KEY)).not.toBeNull()
    act(() => page.open())
    settle()
    expect(screen.getAllByRole('textbox', { name: 'Caption' })[0]).toHaveValue(
      'Made on the server, then edited offline.',
    )
    net.down = 10
    type('Edited again, still offline.')
    await wait()
    expect(page.hooks()).toContain('Made on the server')
    // Back online: the next save edits the draft, and makes no second one.
    net.down = 0
    type('Edited again, back online.')
    await wait()
    expect(ops('post.create_draft')).toHaveLength(1)
    expect(ops('post.edit').at(-1)!.input).toMatchObject({
      id,
      caption: 'Edited again, back online.',
    })
  })

  it('takes a draft deleted elsewhere off the calendar, with its copy, and stops', async () => {
    show('pasta')
    settle()
    net.refuse = { status: 404, code: 'NOT_FOUND', message: 'post not found' }
    type('Edited here, deleted there.')
    expect(localStorage.getItem('brandbase.unsaved.user-1.casa-vostra.pasta')).not.toBeNull()
    await wait()
    expect(page.hooks()).not.toContain('Pasta by hand in 30 seconds.')
    expect(localStorage.getItem('brandbase.unsaved.user-1.casa-vostra.pasta')).toBeNull()
    expect(reported).toEqual(['Post not found.'])
    type('Still typing.')
    await wait()
    expect(ops('post.edit')).toHaveLength(1)
  })
})
