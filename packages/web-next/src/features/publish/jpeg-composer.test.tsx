import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetConnections } from '@/features/connections/connections-store'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { uploadTimeout } from '@/lib/remote'

import { Composer } from './composer'
import type * as Jpeg from './jpeg'
import { FETCH_TIMEOUT_MS } from './jpeg'

// A new post on the core, with Instagram through Make: a photo added becomes a JPEG before it
// uploads (`useJpegAdds`). The accounts are the demo's (the stores listen before the state comes in).
const sent = vi.fn(
  (_brandId: string, _send: () => Promise<unknown>) => new Promise<string | null>(() => undefined),
)
const requests: Array<{ call: string; body?: unknown }> = []
const uploaded: string[] = []
// Each conversion of a photo that is not JPEG waits for the test to let it end, so the pending
// tile can be seen; a JPEG passes at once. `calls` counts the conversions started.
const gate = vi.hoisted(() => ({
  waiting: [] as Array<() => void>,
  calls: 0,
  fail: false,
  /** Ends the oldest conversion still waiting. */
  open() {
    gate.waiting.shift()?.()
  },
}))
vi.mock('./jpeg', async (original) => {
  const real = await original<typeof Jpeg>()
  return {
    ...real,
    toJpeg: async (file: File) => {
      if (file.type === 'image/jpeg') return file
      gate.calls += 1
      await new Promise<void>((resolve) => gate.waiting.push(resolve))
      if (gate.fail) throw new Error('cannot decode')
      return new File(['jpeg'], real.jpegName(file.name), { type: 'image/jpeg' })
    },
  }
})
const core = vi.hoisted(() => ({ loaded: false }))
vi.mock('@/lib/remote', async (original) => {
  const { demoAsCore } = await import('@/test-core-state')
  return {
    ...(await original<typeof Remote>()),
    remote: true,
    platformOn: (p: string) => p === 'instagram' || p === 'facebook',
    sent: (brandId: string, send: () => Promise<unknown>) => sent(brandId, send),
    request: async (method: string, path: string, body?: unknown) => {
      requests.push({ call: `${method} ${path}`, body })
      return {}
    },
    push: vi.fn(),
    // A file goes to storage and comes back as its stable address.
    upload: async (_brandId: string, file: File) => {
      // A file named `stuck` never gets an answer, as a link that hangs, and ignores its signal.
      if (file.name.startsWith('stuck')) return new Promise<string>(() => undefined)
      uploaded.push(`${file.name} ${file.type}`)
      return `https://media.test/${file.name}#photo`
    },
    onState: (hydrate: (id: string, state: unknown) => void) => {
      if (core.loaded) hydrate('casa-vostra', demoAsCore('casa-vostra'))
      return () => undefined
    },
  }
})
vi.mock('next/navigation', () => ({
  usePathname: () => '/post/ravioli',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))
/** Whether the page allows motion: a pending tile then shows its finish before it goes in. */
const motion = { on: false }
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: query.includes('no-preference') && motion.on,
  addEventListener() {},
  removeEventListener() {},
}))
beforeAll(() => {
  core.loaded = true
  URL.createObjectURL = () => `blob:${Math.random()}`
  URL.revokeObjectURL = () => undefined
  Element.prototype.scrollIntoView = vi.fn()
  Element.prototype.scrollTo = vi.fn()
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
  HTMLMediaElement.prototype.pause = vi.fn()
})
// On the core the composer reads the brand's own clock: the tests set it to the demo's today.
const DEMO_CLOCK = new Date('2026-10-06T02:00:00Z')
beforeEach(() => {
  // No copy of an earlier test's unsaved post comes back (`unsaved.ts`).
  window.localStorage.clear()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(DEMO_CLOCK)
  resetConnections()
  resetIdeas()
  sent.mockClear()
  requests.length = 0
  uploaded.length = 0
  gate.fail = false
  gate.calls = 0
  gate.waiting.length = 0
  motion.on = false
})

function Loaded({ children }: { children: React.ReactNode }) {
  return useBrand().posts.length > 0 ? children : null
}

afterEach(() => vi.useRealTimers())

/** Ticks an account on, or off. */
const tick = (name: string, on = true) => {
  const box = screen.getAllByRole('checkbox', { name: new RegExp(name) })[0]!
  if ((box.getAttribute('aria-checked') === 'true') !== on) fireEvent.click(box)
}

const jpegOnly = () => screen.queryAllByText('Instagram takes JPEG photos only.')

const open = () =>
  render(
    <BrandProvider>
      <Loaded>
        <Composer />
      </Loaded>
    </BrandProvider>,
  )

/** Adds files through the strip's picker, as one add. */
async function add(...files: Array<[string, string]>) {
  fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"]')!, {
    target: { files: files.map(([name, type]) => new File(['x'], name, { type })) },
  })
  await act(async () => undefined)
}

async function addPhoto(name: string, type: string) {
  const view = open()
  tick('Instagram')
  await add([name, type])
  return view
}

const tiles = () => screen.queryAllByRole('status', { name: 'Getting the photo ready' })
/** The files in the post's strip, in their order, by their names. */
const strip = () =>
  [...screen.getByRole('region', { name: 'Content' }).querySelectorAll('img')]
    .map((img) => /media\.test\/([^#&?]+)/.exec(decodeURIComponent(img.src))?.[1])
    .filter(Boolean)

describe('a photo added to an Instagram post', () => {
  it('becomes a JPEG as it is added, on a pending tile, and nothing stops the send', async () => {
    await addPhoto('crust.png', 'image/png')
    // Meanwhile the tile shows the photo is getting ready, and the send waits for it.
    expect(screen.getByRole('status', { name: 'Getting the photo ready' })).toBeInTheDocument()
    expect(screen.getAllByText('Wait for the photo to get ready.').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /^Schedule/ })[0]).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await act(async () => gate.open())
    expect(screen.queryByRole('status', { name: 'Getting the photo ready' })).toBeNull()
    expect(uploaded).toEqual(['crust.jpg image/jpeg'])
    expect(screen.queryAllByText('Wait for the photo to get ready.')).toEqual([])
    expect(jpegOnly()).toEqual([])
    expect(screen.queryByText(/Can’t read this photo/)).toBeNull()
  })

  it('keeps a photo the browser cannot read as it is, says so on its tile, and keeps the blocker', async () => {
    gate.fail = true
    await addPhoto('IMG_1.heic', 'image/heic')
    await act(async () => gate.open())
    expect(uploaded).toEqual(['IMG_1.heic image/heic'])
    expect(
      screen.getByText('Can’t read this photo. Save it as JPEG and add it again.'),
    ).toBeInTheDocument()
    expect(jpegOnly().length).toBeGreaterThan(0)
  })

  it('keeps Save draft waiting while a photo is on its way in, so the photo is not lost', async () => {
    await addPhoto('crust.png', 'image/png')
    const save = screen.getAllByRole('button', { name: 'Save draft' })[0]!
    expect(save).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(save)
    await act(async () => undefined)
    expect(requests.filter((r) => r.call.includes('/posts'))).toEqual([])
    await act(async () => gate.open())
    expect(screen.getAllByRole('button', { name: 'Save draft' })[0]).toHaveAttribute(
      'aria-disabled',
      'false',
    )
  })

  it('converts several files of one add one at a time, and adds them in their order', async () => {
    await addPhoto('a.png', 'image/png')
    await act(async () => gate.open())
    await add(['b.png', 'image/png'], ['c.webp', 'image/webp'])
    expect(tiles()).toHaveLength(2)
    // One canvas at a time: the second waits for the first.
    expect(gate.calls).toBe(2)
    await act(async () => gate.open())
    expect(gate.calls).toBe(3)
    // One add goes into the post as one, once all of it is ready.
    expect(tiles()).toHaveLength(2)
    expect(strip()).toEqual(['a.jpg'])
    await act(async () => gate.open())
    expect(tiles()).toEqual([])
    expect(uploaded).toEqual(['a.jpg image/jpeg', 'b.jpg image/jpeg', 'c.jpg image/jpeg'])
    expect(strip()).toEqual(['a.jpg', 'b.jpg', 'c.jpg'])
  })

  it('keeps the order of two adds: a JPEG added after a PNG waits behind it', async () => {
    await addPhoto('slow.png', 'image/png')
    await add(['quick.jpg', 'image/jpeg'])
    // The JPEG needs no change, but goes in after the photo added before it.
    expect(tiles()).toHaveLength(2)
    expect(uploaded).toEqual([])
    await act(async () => gate.open())
    expect(tiles()).toEqual([])
    expect(strip()).toEqual(['slow.jpg', 'quick.jpg'])
  })

  it('drops a photo still on its way in when the composer closes: nothing uploads', async () => {
    const view = await addPhoto('crust.png', 'image/png')
    view.unmount()
    await act(async () => gate.open())
    expect(uploaded).toEqual([])
  })

  it('shows the tile’s finish before the photo goes in, where the page allows motion', async () => {
    motion.on = true
    await addPhoto('crust.png', 'image/png')
    await act(async () => gate.open())
    // Converted: the tile shows its finish for a moment, and then the photo takes its place.
    await waitFor(() => expect(tiles()[0]!.parentElement).toHaveAttribute('data-stage', 'done'))
    expect(strip()).toEqual([])
    await waitFor(() => expect(tiles()).toEqual([]))
    expect(strip()).toEqual(['crust.jpg'])
  })

  it('says the preview waits for the photo when the post has none yet', async () => {
    await addPhoto('crust.png', 'image/png')
    const preview = screen.getByRole('region', { name: 'Preview' })
    expect(preview).toHaveTextContent('Getting the photo ready')
    expect(preview).not.toHaveTextContent('Drag a photo or video here')
    await act(async () => gate.open())
    expect(preview).not.toHaveTextContent('Getting the photo ready')
  })

  it('gives up on an upload that never answers, and the files after it go on', async () => {
    // The clock of every test fakes only the date: this one moves the timers too.
    vi.useRealTimers()
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] })
    vi.setSystemTime(DEMO_CLOCK)
    open()
    tick('Instagram')
    await add(['stuck.jpg', 'image/jpeg'])
    await add(['next.jpg', 'image/jpeg'])
    expect(tiles()).toHaveLength(2)
    expect(screen.getAllByText('Wait for the photo to get ready.').length).toBeGreaterThan(0)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FETCH_TIMEOUT_MS + uploadTimeout(1) + 1)
    })
    // The queue goes on to the next file once the first has given up.
    for (let i = 0; i < 5; i++) await act(async () => undefined)
    expect(tiles()).toEqual([])
    expect(uploaded).toEqual(['next.jpg image/jpeg'])
    expect(strip()).toEqual(['next.jpg'])
    expect(screen.queryAllByText('Wait for the photo to get ready.')).toEqual([])
  })

  it('takes a file on its way in away with its tile’s Remove, and the next one goes on', async () => {
    open()
    tick('Instagram')
    await add(['stuck.jpg', 'image/jpeg'])
    await add(['a.png', 'image/png'])
    expect(tiles()).toHaveLength(2)
    const first = tiles()[0]!.parentElement!
    fireEvent.click(within(first).getByRole('button', { name: 'Remove' }))
    await act(async () => undefined)
    expect(tiles()).toHaveLength(1)
    await act(async () => gate.open())
    expect(tiles()).toEqual([])
    expect(uploaded).toEqual(['a.jpg image/jpeg'])
    expect(strip()).toEqual(['a.jpg'])
  })
})
