import { act, fireEvent, render, screen } from '@testing-library/react'
import * as React from 'react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetConnections } from '@/features/connections/connections-store'
import { resetIdeas } from '@/features/ideate/ideas-store'
import { BrandProvider, useBrand } from '@/features/schedule/posts-store'
import type * as Remote from '@/lib/remote'

import { Composer } from './composer'
import type * as Jpeg from './jpeg'

// A new post on the core, with Instagram through Make: a photo added becomes a JPEG before it
// uploads (`useJpegAdds`). The accounts are the demo's (the stores listen before the state comes in).
const sent = vi.fn(
  (_brandId: string, _send: () => Promise<unknown>) => new Promise<string | null>(() => undefined),
)
const requests: Array<{ call: string; body?: unknown }> = []
const uploaded: string[] = []
// The conversion waits for the test to let it end, so the pending tile can be seen.
const gate = vi.hoisted(() => ({ open: () => undefined as void, fail: false }))
vi.mock('./jpeg', async (original) => {
  const real = await original<typeof Jpeg>()
  return {
    ...real,
    toJpeg: async (file: File) => {
      await new Promise<void>((resolve) => (gate.open = resolve))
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
vi.stubGlobal('matchMedia', () => ({
  matches: false,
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
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(DEMO_CLOCK)
  resetConnections()
  resetIdeas()
  sent.mockClear()
  requests.length = 0
  uploaded.length = 0
  gate.fail = false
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

async function addPhoto(name: string, type: string) {
  render(
    <BrandProvider>
      <Loaded>
        <Composer />
      </Loaded>
    </BrandProvider>,
  )
  tick('Instagram')
  fireEvent.change(document.querySelector<HTMLInputElement>('input[type="file"]')!, {
    target: { files: [new File(['x'], name, { type })] },
  })
  await act(async () => undefined)
}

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
})
