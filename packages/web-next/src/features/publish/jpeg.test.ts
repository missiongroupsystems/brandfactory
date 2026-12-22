import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  FETCH_TIMEOUT_MS,
  JPEG_QUALITY,
  jpegFromSrc,
  jpegName,
  jpegSize,
  MAX_PIXELS,
  needsJpeg,
  notJpegSrc,
  toJpeg,
} from './jpeg'

// jsdom has no image decoder and no canvas: both are stood in for, and record what they are asked.
const calls: string[] = []
let decodable = true
const bitmap = { width: 1200, height: 900, close: vi.fn() }
let canvases: HTMLCanvasElement[] = []
beforeEach(() => {
  calls.length = 0
  decodable = true
  bitmap.close.mockClear()
  bitmap.width = 1200
  bitmap.height = 900
  canvases = []
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async (_file: Blob, options?: ImageBitmapOptions) => {
      calls.push(
        `decode ${options?.imageOrientation}${options?.resizeWidth ? ` ${options.resizeWidth}x${options.resizeHeight}` : ''}`,
      )
      if (!decodable) throw new Error('cannot decode')
      return options?.resizeWidth
        ? { ...bitmap, width: options.resizeWidth, height: options.resizeHeight! }
        : bitmap
    }),
  )
  HTMLCanvasElement.prototype.getContext = vi.fn(function (this: HTMLCanvasElement) {
    return {
      set fillStyle(v: string) {
        calls.push(`fill ${v}`)
      },
      fillRect: (...a: number[]) => calls.push(`rect ${a.join(' ')}`),
      drawImage: (_s: unknown, ...a: number[]) => calls.push(`draw ${a.join(' ')}`),
    }
  }) as unknown as typeof HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.toBlob = function (
    this: HTMLCanvasElement,
    done: BlobCallback,
    type?: string,
    quality?: number,
  ) {
    calls.push(`blob ${this.width}x${this.height} ${type} ${quality}`)
    canvases.push(this)
    done(new Blob(['jpeg'], { type: 'image/jpeg' }))
  }
  // The `<img>` the converter falls back on cannot read a file jsdom cannot decode either.
  HTMLImageElement.prototype.decode = () => Promise.reject(new Error('no decode'))
  URL.createObjectURL = () => 'blob:x'
  URL.revokeObjectURL = () => undefined
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const file = (name: string, type: string) => new File(['x'], name, { type })

describe('which files become JPEG', () => {
  it('turns other photos into JPEG, and keeps JPEG, video and SVG', () => {
    expect(needsJpeg(file('a.png', 'image/png'))).toBe(true)
    expect(needsJpeg(file('a.webp', 'image/webp'))).toBe(true)
    expect(needsJpeg(file('a.gif', 'image/gif'))).toBe(true)
    expect(needsJpeg(file('a.avif', 'image/avif'))).toBe(true)
    expect(needsJpeg(file('a.bmp', 'image/bmp'))).toBe(true)
    expect(needsJpeg(file('a.heic', 'image/heic'))).toBe(true)
    // Some browsers give an iPhone photo no type: its name tells.
    expect(needsJpeg(file('IMG_1.HEIC', ''))).toBe(true)
    expect(needsJpeg(file('a.jpg', 'image/jpeg'))).toBe(false)
    expect(needsJpeg(file('a.mp4', 'video/mp4'))).toBe(false)
    expect(needsJpeg(file('a.svg', 'image/svg+xml'))).toBe(false)
  })

  it('tells a photo address that is not JPEG by its extension', () => {
    expect(notJpegSrc('/demo/casa/logo.png')).toBe(true)
    expect(notJpegSrc('https://media.test/a.webp?x=1#photo')).toBe(true)
    expect(notJpegSrc('/demo/a.jpg')).toBe(false)
    expect(notJpegSrc('/demo/reel.mp4#video')).toBe(false)
    expect(notJpegSrc('blob:http://x/1234#photo')).toBe(false)
  })

  it('names the JPEG after the file', () => {
    expect(jpegName('crust.png')).toBe('crust.jpg')
    expect(jpegName('IMG_0001.HEIC')).toBe('IMG_0001.jpg')
    expect(jpegName('photo')).toBe('photo.jpg')
    expect(jpegName('.png')).toBe('photo.jpg')
  })

  it('keeps the size, and scales a photo too large for Safari to its pixel limit', () => {
    expect(jpegSize(4032, 3024)).toEqual({ width: 4032, height: 3024 })
    const big = jpegSize(8000, 6000)
    expect(big.width * big.height).toBeLessThanOrEqual(MAX_PIXELS)
    expect(big.width / big.height).toBeCloseTo(4 / 3, 2)
  })
})

describe('toJpeg', () => {
  it('draws the photo upright on white at its own size, as a JPEG at 0.92', async () => {
    const out = await toJpeg(file('crust.png', 'image/png'))
    expect(out.name).toBe('crust.jpg')
    expect(out.type).toBe('image/jpeg')
    expect(calls).toEqual([
      'decode from-image',
      'fill #ffffff',
      'rect 0 0 1200 900',
      'draw 0 0 1200 900',
      `blob 1200x900 image/jpeg ${JPEG_QUALITY}`,
    ])
    expect(bitmap.close).toHaveBeenCalled()
    // The canvas lets its memory go at once.
    expect(canvases[0]!.width).toBe(0)
    expect(canvases[0]!.height).toBe(0)
  })

  it('reads a photo too large for Safari again at the size it takes, and keeps that size', async () => {
    bitmap.width = 8000
    bitmap.height = 6000
    const size = jpegSize(8000, 6000)
    await toJpeg(file('big.png', 'image/png'))
    expect(calls[0]).toBe('decode from-image')
    expect(calls[1]).toBe(`decode from-image ${size.width}x${size.height}`)
    expect(calls.at(-1)).toBe(`blob ${size.width}x${size.height} image/jpeg ${JPEG_QUALITY}`)
  })

  it('keeps a JPEG and a video as they are, and gives an old JPEG type its name', async () => {
    const jpg = file('a.jpg', 'image/jpeg')
    expect(await toJpeg(jpg)).toBe(jpg)
    const mp4 = file('a.mp4', 'video/mp4')
    expect(await toJpeg(mp4)).toBe(mp4)
    expect((await toJpeg(file('a.jpg', 'image/jpg'))).type).toBe('image/jpeg')
    expect(calls).toEqual([])
  })

  it('rejects a photo the browser cannot read, such as HEIC in Chrome', async () => {
    decodable = false
    await expect(toJpeg(file('IMG_1.heic', 'image/heic'))).rejects.toThrow()
  })
})

describe('jpegFromSrc', () => {
  it('reads a picked address and makes it a JPEG', async () => {
    const fetched = vi.fn(async () => new Response(new Blob(['png'], { type: 'image/png' })))
    vi.stubGlobal('fetch', fetched)
    const out = await jpegFromSrc('/demo/casa-vostra/logo.png#photo')
    expect(fetched).toHaveBeenCalledWith('/demo/casa-vostra/logo.png', {
      signal: expect.any(AbortSignal),
    })
    expect(out.name).toBe('logo.jpg')
    expect(out.type).toBe('image/jpeg')
  })

  it('rejects an address the page cannot read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )
    await expect(jpegFromSrc('https://elsewhere.test/a.png')).rejects.toThrow()
  })

  it('gives up on an address that never answers after its time', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) =>
            init?.signal?.addEventListener('abort', () => reject(init.signal!.reason)),
          ),
      ),
    )
    const read = jpegFromSrc('https://drive.test/slow.png')
    const failed = expect(read).rejects.toMatchObject({ name: 'TimeoutError' })
    vi.advanceTimersByTime(FETCH_TIMEOUT_MS)
    await failed
    vi.useRealTimers()
  })
})
