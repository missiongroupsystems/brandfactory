import sharp from 'sharp'

/**
 * Copies an Instagram account's profile picture into our files, for the picture job
 * (`picture-job.ts`) and the run a person starts (`roster-pictures.ts`): Meta's address expires.
 */

/** A profile picture is small; anything larger is not one. */
const MAX_PICTURE_BYTES = 5 * 1024 * 1024
/** Meta's media hosts: a picture is read from nowhere else, a redirect included. */
const META_MEDIA = /(^|\.)(fbcdn\.net|cdninstagram\.com)$/
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
/**
 * The side of the square a picture is kept at. Meta sends up to 1080px (about 120 KB); the
 * screens show it at 28 to 36px, so 160px covers a 36px avatar on a 3x screen, at a few KB.
 */
export const THUMB_PX = 160

/**
 * The most pixels a picture may have: twice Meta's 1080px a side. A larger one (a 7000px PNG
 * fits in 5 MB and decodes to about 200 MB) is no profile picture, on a 512 MB machine.
 */
export const MAX_PICTURE_PIXELS = 2160 * 2160
// One picture at a time, and nothing kept between them: memory stays flat through a run.
sharp.cache(false)
sharp.concurrency(1)

/**
 * A picture as it is kept: a small square WebP. Null when the bytes are no picture we take (no
 * image, or too many pixels): the initials stay. Any other failure throws, so the read counts as
 * failed, not as an account with no picture.
 */
async function thumbnail(bytes: Uint8Array): Promise<Uint8Array | null> {
  const input = () => sharp(bytes, { limitInputPixels: MAX_PICTURE_PIXELS })
  const meta = await input()
    .metadata()
    .catch(() => null)
  if (!meta?.width || !meta.height || meta.width * meta.height > MAX_PICTURE_PIXELS) return null
  const out = await input()
    .rotate()
    .resize(THUMB_PX, THUMB_PX, { fit: 'cover' })
    .webp({ quality: 80 })
    .toBuffer()
  return new Uint8Array(out)
}

/** Who a due account is: a roster person's (by person id) or a saved collaborator's (by company). */
export type Due = { id: string; handle: string } | { org: string; handle: string }

/** A move of the pack, as whoever reads. */
export type Move = (op: string, input: Record<string, unknown>) => Promise<unknown>

/** Copies pictures with `get`, which reads them and writes to the storage. */
export function pictureCopier(get: typeof fetch) {
  /** Reads Meta's picture, from Meta's hosts only, redirects followed by hand. */
  async function readPicture(address: string): Promise<Response | null> {
    let url = address
    for (let hop = 0; hop < 4; hop++) {
      let parsed: URL
      try {
        parsed = new URL(url)
      } catch {
        return null
      }
      if (parsed.protocol !== 'https:' || !META_MEDIA.test(parsed.hostname)) return null
      const res = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(30_000) })
      if (res.status >= 300 && res.status < 400) {
        void res.body?.cancel().catch(() => undefined)
        const next = res.headers.get('location')
        if (!next) return null
        url = new URL(next, url).toString()
        continue
      }
      return res
    }
    return null
  }

  /**
   * Copies one picture into our files; answers its stable address, or null when Meta's answer is
   * no picture we take. A failure on the way (the network, the storage, the resize) throws.
   */
  async function copy(move: Move, due: Due, address: string) {
    const got = await readPicture(address)
    if (!got?.ok || !got.body) {
      void got?.body?.cancel().catch(() => undefined)
      return null
    }
    // The type and the stated length first: nothing else is read.
    const mime = (got.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase()
    const stated = Number(got.headers.get('content-length') ?? NaN)
    if (!TYPES.has(mime) || (Number.isFinite(stated) && stated > MAX_PICTURE_BYTES)) {
      void got.body.cancel().catch(() => undefined)
      return null
    }
    // Read with a cap: a body longer than it says is cut off at the cap.
    const parts: Uint8Array[] = []
    let size = 0
    const reader = got.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_PICTURE_BYTES) {
        void reader.cancel().catch(() => undefined)
        return null
      }
      parts.push(value)
    }
    if (size === 0) return null
    const read = new Uint8Array(size)
    let at = 0
    for (const part of parts) {
      read.set(part, at)
      at += part.byteLength
    }
    // Kept small: the list of people loads each one at once (THUMB_PX).
    const bytes = await thumbnail(read)
    if (!bytes) return null
    const made = (await move('id' in due ? 'influencer.picture_file' : 'influencer.profile_file', {
      ...due,
      mime: 'image/webp',
    })) as {
      src: string
      upload: { url: string; headers: Record<string, string> }
    }
    const put = await get(made.upload.url, {
      method: 'PUT',
      headers: { ...made.upload.headers, 'content-length': String(bytes.length) },
      body: bytes,
      signal: AbortSignal.timeout(60_000),
    })
    if (!put.ok) throw new Error(`upload ${put.status}`)
    return made.src
  }

  return copy
}

/** Records a read: a roster account's picture and followers, or a saved account's too. */
export const recordRead = (
  move: Move,
  account: Due,
  src: string | null,
  followers: number | null,
  name: unknown,
) =>
  'id' in account
    ? move('influencer.picture_set', { ...account, src, followers })
    : move('influencer.profile_set', {
        ...account,
        src,
        followers,
        name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 200) : null,
      })
