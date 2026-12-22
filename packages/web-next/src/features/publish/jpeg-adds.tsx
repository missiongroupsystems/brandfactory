import * as React from 'react'

import { CloseIcon } from '@/components/icons'
import { fromFile } from '@/components/media'
import { uploadTimeout } from '@/lib/remote'

import { FETCH_TIMEOUT_MS, isPhotoFile, jpegFromSrc, notJpegSrc, toJpeg, withTimeout } from './jpeg'
import { shotOf, type Shot } from './model'

/** Why an entry stopped when the person took it away (a timeout is a `TimeoutError`). */
const removed = () => new DOMException('Taken away.', 'AbortError')

/** Resolves when the signal stops, so a request that ignores it still lets the queue go on. */
const stopped = (signal: AbortSignal) =>
  new Promise<null>((resolve) => {
    if (signal.aborted) resolve(null)
    else signal.addEventListener('abort', () => resolve(null), { once: true })
  })

/** Photo picks from Drive have no size before they are read: an upload's time for 25 MB. */
const PICK_TIMEOUT_MS = 2 * FETCH_TIMEOUT_MS + uploadTimeout(25 * 1024 * 1024)

/** A file on its way in: its tile shows a faded preview and a spinner until it is ready. */
export interface Pending {
  id: number
  /** What the tile shows meanwhile; a video, or a photo the browser cannot show, has none. */
  preview: string | null
}

/** What an add gives: the media's address, and whether the browser could not read the photo. */
interface Ready {
  src: string
  unread: boolean
}

/** One file or address on its way into the post, in the order the person added it. */
interface Entry {
  id: number
  /** The add it came in with: an add goes into the post as one, so the format's limit counts it whole. */
  group: number
  preview: string | null
  /** Whether `preview` is an object URL made here, to let go once the entry is in the post. */
  own: boolean
  /**
   * Converts and uploads, to the brand on screen when it was added; null when it did not upload.
   * `signal` stops its requests: its time is up, or it was taken away.
   */
  run: (entry: Entry, signal: AbortSignal) => Promise<Ready | null>
  /** How long its work may take before it is given up, so one that never answers stops no other. */
  timeoutMs: number
  /** Stops its requests when it is taken away, the composer closes or the brand changes. */
  ctrl: AbortController
  /** Its result once its work is over: `undefined` while it runs or waits its turn. */
  done?: Ready | null
  /** The composer closed or the brand changed: its result is dropped, and nothing more uploads. */
  cancelled: boolean
}

let next = 0

/**
 * Adds files and picked addresses to the post, each photo turned into a JPEG first (`toJpeg`).
 * Meanwhile each one has a pending tile, and the send waits. One file converts at a time (a phone
 * has little memory for canvases), and each goes into the post in the order it was added, behind
 * the ones added before it. A photo the browser cannot read is added as it is, and its tile says
 * so: `makeBlockers` then still stops an Instagram send. Each file uploads to the brand on screen
 * when it was added; a close or a brand change drops what is still on its way.
 */
export function useJpegAdds(addMedia: (added: Shot[]) => void, brandId: string) {
  const [pending, setPending] = React.useState<Pending[]>([])
  const [unread, setUnread] = React.useState<string[]>([])
  // An entry ends after renders that change the post: it adds through the newest `addMedia`.
  const latest = React.useRef(addMedia)
  React.useEffect(() => {
    latest.current = addMedia
  })
  /** The entries not yet in the post, in their order. */
  const queue = React.useRef<Entry[]>([])
  /** The work, one entry after another. */
  const chain = React.useRef<Promise<void>>(Promise.resolve())

  // A close, or another brand: what is on its way is dropped, never added to the wrong post.
  React.useEffect(
    () => () => {
      for (const e of queue.current) {
        e.cancelled = true
        e.ctrl.abort(removed())
        if (e.own && e.preview) URL.revokeObjectURL(e.preview)
      }
      queue.current = []
      setPending([])
    },
    [brandId],
  )

  /**
   * Puts the adds at the head of the queue whose work is all over into the post, in order, each as
   * one add, so a line such as "A Reel takes one video: 2 photos were left out." counts it whole.
   */
  function flush() {
    const q = queue.current
    const gone: number[] = []
    const bad: string[] = []
    const adds: Ready[][] = []
    for (;;) {
      const group = q[0]?.group
      if (group === undefined) break
      const size = q.findIndex((e) => e.group !== group)
      const entries = q.slice(0, size === -1 ? q.length : size)
      if (entries.some((e) => e.done === undefined)) break
      q.splice(0, entries.length)
      const ready: Ready[] = []
      for (const e of entries) {
        gone.push(e.id)
        if (e.own && e.preview) URL.revokeObjectURL(e.preview)
        if (e.done) ready.push(e.done)
      }
      bad.push(...ready.filter((d) => d.unread).map((d) => d.src))
      if (ready.length > 0) adds.push(ready)
    }
    if (gone.length === 0) return
    setPending((p) => p.filter((x) => !gone.includes(x.id)))
    if (bad.length > 0) setUnread((u) => [...u, ...bad])
    for (const ready of adds) latest.current(ready.map((d) => shotOf(d.src)))
  }

  function enqueue(made: Array<Omit<Entry, 'group' | 'ctrl'>>): Promise<void> {
    if (made.length === 0) return chain.current
    const group = ++next
    const entries: Entry[] = made.map((e) => ({ ...e, group, ctrl: new AbortController() }))
    queue.current.push(...entries)
    setPending((p) => [...p, ...entries.map((e) => ({ id: e.id, preview: e.preview }))])
    for (const e of entries) {
      if (e.done !== undefined) continue
      chain.current = chain.current.then(async () => {
        if (e.cancelled) return
        // One that does not upload, or runs out of time, is left out: the upload has said so.
        const timed = withTimeout(e.ctrl.signal, e.timeoutMs)
        let done: Ready | null
        try {
          done = await Promise.race([
            e.run(e, timed.signal).catch(() => null),
            stopped(timed.signal),
          ])
        } finally {
          timed.clear()
        }
        if (e.cancelled) return
        e.done = done
        flush()
      })
    }
    flush()
    return chain.current
  }

  /** Takes a file on its way in away: its work stops, and the ones after it go on. */
  function remove(id: number) {
    const q = queue.current
    const i = q.findIndex((e) => e.id === id)
    if (i === -1) return
    const e = q.splice(i, 1)[0]!
    e.cancelled = true
    e.ctrl.abort(removed())
    if (e.own && e.preview) URL.revokeObjectURL(e.preview)
    setPending((p) => p.filter((x) => x.id !== id))
    flush()
  }

  /** Files from the picker or a drop, on the strip or on the preview: photos and videos only. */
  function addFiles(files: FileList | null): Promise<void> {
    const brand = brandId
    const picked = [...(files ?? [])].filter((f) => isPhotoFile(f) || f.type.startsWith('video/'))
    return enqueue(
      picked.map((file) => {
        const preview = isPhotoFile(file) ? URL.createObjectURL(file) : null
        return {
          id: ++next,
          preview,
          own: preview !== null,
          cancelled: false,
          // Its conversion, then its upload on a slow link.
          timeoutMs: FETCH_TIMEOUT_MS + uploadTimeout(file.size),
          run: async (e, signal) => {
            let ready = file
            let unread = false
            try {
              ready = await toJpeg(file)
            } catch {
              unread = true
            }
            if (e.cancelled) return null
            return { src: (await fromFile(ready, { brandId: brand, signal })).src, unread }
          },
        }
      }),
    )
  }

  /**
   * Addresses picked from Drive or the brand's files. One that names a photo other than JPEG is
   * read and added as a JPEG; one the page cannot read is added as it is. One that needs no change
   * still waits behind the files added before it.
   */
  function addSrcs(srcs: string[]): Promise<void> {
    const brand = brandId
    return enqueue(
      srcs.map((src): Omit<Entry, 'group' | 'ctrl'> => {
        const convert = notJpegSrc(src)
        return {
          id: ++next,
          preview: convert ? src.split('#')[0]! : null,
          own: false,
          cancelled: false,
          ...(convert ? {} : { done: { src, unread: false } }),
          timeoutMs: PICK_TIMEOUT_MS,
          run: async (e, signal) => {
            try {
              const file = await jpegFromSrc(src, signal)
              if (e.cancelled) return null
              return { src: (await fromFile(file, { brandId: brand, signal })).src, unread: false }
            } catch {
              return { src, unread: false }
            }
          },
        }
      }),
    )
  }

  return { pending, unread, addFiles, addSrcs, remove }
}

/** A quiet spinner, for a file on its way in. */
export function Spinner({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`${small ? 'size-3' : 'size-4'} shrink-0 animate-spin rounded-full border-[1.5px] border-ink/15 border-t-ink-2`}
    />
  )
}

/**
 * The preview while files are on their way in: in place of the drop area when the post has none
 * yet (`tall`), else one line over the phone.
 */
export function PreviewWaits({ tall = false }: { tall?: boolean }) {
  return tall ? (
    <div
      role="status"
      className="flex h-[420px] flex-col items-center justify-center gap-3 rounded-[16px] bg-surface-2 text-[13.5px] text-ink-4"
    >
      <Spinner />
      Getting the photo ready
    </div>
  ) : (
    <p role="status" className="flex items-center gap-2 text-[13px] text-ink-4">
      <Spinner small />
      Getting the photo ready
    </p>
  )
}

/** A tile for a file on its way in: its photo faded, and a quiet spinner. */
export function PendingTile({
  preview,
  onRemove,
}: {
  preview: string | null
  /** Takes the file away, for one that takes too long or was added by mistake. */
  onRemove: () => void
}) {
  const [shown, setShown] = React.useState(true)
  return (
    <span className="group/p relative block h-[132px] w-[106px] shrink-0 overflow-hidden rounded-[12px] bg-tile">
      <span role="status" aria-label="Getting the photo ready" className="absolute inset-0">
        {preview && shown && (
          // A local file is already in the browser: it shows as it is, not through next/image.
          <img
            src={preview}
            alt=""
            onError={() => setShown(false)}
            className="absolute inset-0 size-full object-cover opacity-40 motion-safe:animate-pulse"
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      </span>
      {/* As on a photo in the post: in view on hover, and always on a touch screen. */}
      <button
        type="button"
        aria-label="Remove"
        onClick={onRemove}
        className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-page text-ink-2 opacity-0 shadow-soft transition-opacity group-hover/p:opacity-100 focus-visible:opacity-100 max-md:size-8 [@media(hover:none)]:opacity-100"
      >
        <CloseIcon />
      </button>
    </span>
  )
}

/** Said on the tile of a photo the browser could not read, so it is not a JPEG. */
export function UnreadNote() {
  return (
    <span className="absolute inset-0 flex items-center bg-surface-2 px-2.5 text-[12px] leading-[1.35] text-ink-2">
      Can’t read this photo. Save it as JPEG and add it again.
    </span>
  )
}
