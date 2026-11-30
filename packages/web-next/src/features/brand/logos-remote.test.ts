import { describe, expect, it, vi } from 'vitest'

import type * as Remote from '@/lib/remote'

// On the core, with every request recorded and answered at once.
const gate = vi.hoisted(() => ({
  sent: [] as Array<[string, string, unknown]>,
  problems: [] as string[],
}))
vi.mock('@/lib/remote', async (original) => ({
  ...(await original<typeof Remote>()),
  remote: true,
  CORE_URL: 'https://core.test',
  onAccount: () => () => undefined,
  newId: (() => {
    let n = 0
    return () => `id${++n}`
  })(),
  settled: async () => undefined,
  report: (m: string) => gate.problems.push(m),
  push: (_brand: string, send: () => Promise<unknown>) => void send(),
  request: (method: string, path: string, body?: unknown) => {
    gate.sent.push([method, path, body])
    return Promise.resolve({})
  },
}))

// jsdom has no object URLs; stubs stand in for the browser's.
let blobs = 0
URL.createObjectURL = () => `blob:${++blobs}`
URL.revokeObjectURL = () => undefined

const store = await import('./brand-store')

const file = (name: string, type = 'image/png', size = 10) =>
  new File([new Uint8Array(size)], name, { type })

describe('logos on the core', () => {
  it('adds the files in the order picked, whatever order they finish uploading in', async () => {
    store.resetBrandKit()
    const done: Record<string, (src: string) => void> = {}
    const upload = (f: File) => new Promise<string>((resolve) => (done[f.name] = resolve))
    store.addLogos('casa-vostra', [file('mono.png'), file('wordmark.png')], upload)
    const kit = () => store.kitOf('casa-vostra')
    expect(kit().logos.map((l) => l.name)).toEqual([null, 'mono.png', 'wordmark.png'])
    // A file on its way up cannot be the main logo yet.
    store.makeMainLogo('casa-vostra', 'id1')
    expect(gate.sent).toEqual([])

    done['wordmark.png']!('https://files.test/w.png#photo')
    await new Promise((r) => setTimeout(r, 0))
    expect(gate.sent).toEqual([])
    done['mono.png']!('https://files.test/m.png#photo')
    await vi.waitFor(() => expect(gate.sent).toHaveLength(2))
    expect(gate.sent).toEqual([
      [
        'POST',
        '/brands/casa-vostra/kit/logos',
        { id: 'id1', src: 'https://files.test/m.png#photo', name: 'mono.png' },
      ],
      [
        'POST',
        '/brands/casa-vostra/kit/logos',
        { id: 'id2', src: 'https://files.test/w.png#photo', name: 'wordmark.png' },
      ],
    ])

    gate.sent.length = 0
    store.makeMainLogo('casa-vostra', 'id2')
    expect(kit().logo).toMatchObject({ id: 'id2', name: 'wordmark.png' })
    store.dropLogo('casa-vostra', 'id2')
    // The main logo hands over to the first of the others.
    expect(kit().logo).toMatchObject({ id: 'logo' })
    expect(gate.sent).toEqual([
      ['PUT', '/brands/casa-vostra/kit/logos/id2/main', undefined],
      ['DELETE', '/brands/casa-vostra/kit/logos/id2', undefined],
    ])
  })

  it('takes a file that did not upload away, and says so', async () => {
    store.resetBrandKit()
    gate.sent.length = 0
    store.addLogos('casa-vostra', [file('broken.png')], () => Promise.reject(new Error('x')))
    await vi.waitFor(() => expect(gate.problems).toContain('broken.png did not upload.'))
    expect(store.kitOf('casa-vostra').logos.map((l) => l.id)).toEqual(['logo'])
    expect(gate.sent).toEqual([])
  })

  it('keeps the order across two picks, when the second finishes first', async () => {
    store.resetBrandKit()
    gate.sent.length = 0
    let first: (src: string) => void = () => undefined
    store.addLogos('casa-vostra', [file('big.png')], () => new Promise((r) => (first = r)))
    store.addLogos('casa-vostra', [file('small.png')], async () => '/media/small.png')
    await new Promise((r) => setTimeout(r, 0))
    expect(gate.sent).toEqual([])
    first('/media/big.png')
    await vi.waitFor(() => expect(gate.sent).toHaveLength(2))
    expect(gate.sent.map(([, , body]) => (body as { name: string }).name)).toEqual([
      'big.png',
      'small.png',
    ])
  })

  it('takes away a file still uploading on Remove, and the next pick is added at once', async () => {
    store.resetBrandKit()
    gate.sent.length = 0
    store.addLogos('casa-vostra', [file('stuck.png')], () => new Promise<string>(() => undefined))
    store.addLogos('casa-vostra', [file('next.png')], async () => '/media/next.png')
    const stuck = store.kitOf('casa-vostra').logos.find((l) => l.name === 'stuck.png')!
    store.dropLogo('casa-vostra', stuck.id)
    await vi.waitFor(() => expect(gate.sent).toHaveLength(1))
    expect(gate.sent[0]).toMatchObject([
      'POST',
      '/brands/casa-vostra/kit/logos',
      { name: 'next.png' },
    ])
    expect(store.kitOf('casa-vostra').logos.map((l) => l.name)).toEqual([null, 'next.png'])
  })

  it('adds nothing for a file removed after its upload ended, while it waited its turn', async () => {
    store.resetBrandKit()
    gate.sent.length = 0
    let first: (src: string) => void = () => undefined
    store.addLogos('casa-vostra', [file('big.png')], () => new Promise((r) => (first = r)))
    store.addLogos('casa-vostra', [file('small.png')], async () => '/media/small.png')
    await new Promise((r) => setTimeout(r, 0))
    const small = store.kitOf('casa-vostra').logos.find((l) => l.name === 'small.png')!
    store.dropLogo('casa-vostra', small.id)
    first('/media/big.png')
    await vi.waitFor(() => expect(gate.sent).toHaveLength(1))
    await new Promise((r) => setTimeout(r, 10))
    expect(gate.sent.map(([, , body]) => (body as { name: string }).name)).toEqual(['big.png'])
  })

  it('takes images only, up to 20 MB each and 20 logos a brand', () => {
    expect(store.logoFiles([file('a.pdf', 'application/pdf'), file('b.png')], 5)).toMatchObject({
      take: [{ name: 'b.png' }],
      refusal: 'Only images can be logos.',
    })
    expect(store.logoFiles([file('big.png', 'image/png', 21 * 1024 * 1024)], 5)).toMatchObject({
      take: [],
      refusal: 'A logo is at most 20 MB.',
    })
    expect(store.logoFiles([file('a.png'), file('b.png')], 1)).toMatchObject({
      take: [{ name: 'a.png' }],
      refusal: 'A brand keeps up to 20 logos.',
    })
  })
})
