/**
 * A photo as Instagram takes it: JPEG. The composer turns each other still photo (PNG, WebP, GIF,
 * AVIF, BMP, and HEIC where the browser reads it) into a JPEG as it is added, so the post never
 * stops on "Instagram takes JPEG photos only." `makeBlockers` keeps that rule for a photo the
 * browser cannot read, and the server keeps its own check.
 */

/** The JPEG quality: no loss the eye sees, at about half a PNG's size. */
export const JPEG_QUALITY = 0.92

/**
 * The most pixels a photo keeps. Safari draws no canvas above about 16.7 million pixels (4096 x
 * 4096), so a larger photo is scaled down to that, in its own shape. Every other photo keeps its size.
 */
export const MAX_PIXELS = 16_777_216

/** The kinds that are already JPEG; `image/jpg` and `image/pjpeg` are old names for it. */
const JPEG_TYPES = ['image/jpeg', 'image/jpg', 'image/pjpeg']

/** A HEIC or HEIF photo from an iPhone: some browsers give it no type, so its name tells. */
const HEIC = /\.(heic|heif)$/i

/** Whether the file is a still photo: an image, or an iPhone photo with no type. Never a video. */
export function isPhotoFile(file: File): boolean {
  return file.type.startsWith('image/') || (file.type === '' && HEIC.test(file.name))
}

/** Whether a photo file must change to be JPEG. An SVG is a drawing, not a photo: it is kept. */
export function needsJpeg(file: File): boolean {
  return isPhotoFile(file) && !JPEG_TYPES.includes(file.type) && file.type !== 'image/svg+xml'
}

/** Whether an address names a photo that is not JPEG, by its extension (`.png`, `.webp`, …). */
export function notJpegSrc(src: string): boolean {
  const path = src.split(/[?#]/)[0]!
  const ext = /\.([a-z0-9]{1,5})$/i.exec(path)?.[1]?.toLowerCase()
  return (
    ext !== undefined &&
    ['png', 'webp', 'gif', 'avif', 'bmp', 'heic', 'heif', 'tif', 'tiff'].includes(ext)
  )
}

/** The file's name with `.jpg` in place of its extension. */
export function jpegName(name: string): string {
  const base = name.replace(/\.[a-z0-9]{1,5}$/i, '')
  return `${base || 'photo'}.jpg`
}

/** The size the JPEG takes: the photo's own, or scaled down in its shape to `MAX_PIXELS`. */
export function jpegSize(width: number, height: number): { width: number; height: number } {
  const area = width * height
  if (area <= MAX_PIXELS) return { width, height }
  const k = Math.sqrt(MAX_PIXELS / area)
  return {
    width: Math.max(1, Math.floor(width * k)),
    height: Math.max(1, Math.floor(height * k)),
  }
}

/** A decoded photo, turned upright, and how to let it go. */
interface Decoded {
  source: CanvasImageSource
  width: number
  height: number
  close: () => void
}

/**
 * Reads the photo, turned upright by its EXIF orientation. `createImageBitmap` is tried first; a
 * browser that cannot use it for this kind (or has none) gets an `<img>`, which turns a photo
 * upright by itself. A photo over `MAX_PIXELS` is read again at the size it will take, so the
 * bitmap kept is never larger than the canvas.
 */
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === 'function') {
    try {
      let bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      if (bitmap.width * bitmap.height > MAX_PIXELS) {
        const size = jpegSize(bitmap.width, bitmap.height)
        bitmap.close()
        bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
          resizeWidth: size.width,
          resizeHeight: size.height,
          resizeQuality: 'high',
        })
      }
      const done = bitmap
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => done.close(),
      }
    } catch {
      // The `<img>` below may still read it (Safari reads HEIC there).
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    if (!(img.naturalWidth > 0 && img.naturalHeight > 0)) throw new Error('no size')
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * The photo as a JPEG of the same size, on white where it was clear. A JPEG, a video or an SVG
 * comes back as it is (a JPEG with an old type name gets `image/jpeg`). It rejects when the browser
 * cannot read the photo: HEIC in Chrome, or a broken file.
 */
export async function toJpeg(file: File): Promise<File> {
  if (JPEG_TYPES.includes(file.type) && file.type !== 'image/jpeg') {
    return new File([file], file.name, { type: 'image/jpeg', lastModified: file.lastModified })
  }
  if (!needsJpeg(file)) return file
  const photo = await decode(file)
  const canvas = document.createElement('canvas')
  try {
    const { width, height } = jpegSize(photo.width, photo.height)
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext('2d')
    if (!g) throw new Error('no canvas')
    // A JPEG has no clear parts: what was clear turns white, as Instagram would show it.
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, width, height)
    g.drawImage(photo.source, 0, 0, width, height)
    const jpeg = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, 'image/jpeg', JPEG_QUALITY),
    )
    if (!jpeg || jpeg.size === 0) throw new Error('no jpeg')
    return new File([jpeg], jpegName(file.name), { type: 'image/jpeg' })
  } finally {
    photo.close()
    // A phone frees the canvas's memory at once, not when the page next collects it.
    canvas.width = 0
    canvas.height = 0
  }
}

/** How long a picked address may take to be read before it is given up. */
export const FETCH_TIMEOUT_MS = 60_000

/**
 * A signal that stops when `signal` stops, or after `ms` with a `TimeoutError`; `clear` ends the
 * timer once the work is over. A timer of the page's own, so a test's fake clock moves it.
 */
export function withTimeout(
  signal: AbortSignal | undefined,
  ms: number,
): { signal: AbortSignal; clear: () => void } {
  const ctrl = new AbortController()
  const stop = () => ctrl.abort(signal?.reason)
  if (signal?.aborted) stop()
  else signal?.addEventListener('abort', stop, { once: true })
  const timer = setTimeout(
    () => ctrl.abort(new DOMException('The request took too long.', 'TimeoutError')),
    ms,
  )
  return {
    signal: ctrl.signal,
    clear: () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
    },
  }
}

/**
 * The photo at an address as a JPEG file, for a pick from Drive or the brand's files. It rejects
 * when the address cannot be read from the page (another site that does not allow it), when it
 * takes over `FETCH_TIMEOUT_MS`, or when `signal` stops it.
 */
export async function jpegFromSrc(src: string, signal?: AbortSignal): Promise<File> {
  const path = src.split('#')[0]!
  const timed = withTimeout(signal, FETCH_TIMEOUT_MS)
  let blob: Blob
  try {
    const got = await fetch(path, { signal: timed.signal })
    if (!got.ok) throw new Error(`status ${got.status}`)
    blob = await got.blob()
  } finally {
    timed.clear()
  }
  const name = decodeURIComponent(path.split('?')[0]!.split('/').at(-1) || 'photo')
  // A server that names no image type (none, or `application/octet-stream`): the extension says it.
  const ext = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]?.toLowerCase() ?? 'png'
  const type = blob.type.startsWith('image/') ? blob.type : `image/${ext}`
  return toJpeg(new File([blob], name, { type }))
}
