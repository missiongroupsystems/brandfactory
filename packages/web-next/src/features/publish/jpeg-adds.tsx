import * as React from 'react'

import { fromFile } from '@/components/media'

import { isPhotoFile, jpegFromSrc, notJpegSrc, toJpeg } from './jpeg'
import { shotOf, type Shot } from './model'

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

interface Job {
  preview: string | null
  /** Whether `preview` is an object URL made here, to let go once the add is done. */
  own: boolean
  run: () => Promise<Ready>
}

let next = 0

/**
 * Adds files and picked addresses to the post, each photo turned into a JPEG first (`toJpeg`).
 * Meanwhile each one has a pending tile, and the send waits. A photo the browser cannot read is
 * added as it is, and its tile says so: `makeBlockers` then still stops an Instagram send.
 */
export function useJpegAdds(addMedia: (added: Shot[]) => void) {
  const [pending, setPending] = React.useState<Pending[]>([])
  const [unread, setUnread] = React.useState<string[]>([])
  // An add ends after renders that change the post: it adds through the newest `addMedia`.
  const latest = React.useRef(addMedia)
  React.useEffect(() => {
    latest.current = addMedia
  })

  async function run(jobs: Job[]) {
    if (jobs.length === 0) return
    const ids = jobs.map(() => ++next)
    setPending((p) => [...p, ...jobs.map((j, i) => ({ id: ids[i]!, preview: j.preview }))])
    // One that does not upload is left out: the upload has said so already.
    const done = await Promise.all(jobs.map((j) => j.run().catch(() => null)))
    for (const j of jobs) if (j.own && j.preview) URL.revokeObjectURL(j.preview)
    setPending((p) => p.filter((x) => !ids.includes(x.id)))
    const added = done.filter((d): d is Ready => d !== null)
    const bad = added.filter((d) => d.unread).map((d) => d.src)
    if (bad.length > 0) setUnread((u) => [...u, ...bad])
    // In the order they were picked, as one add: the format's limit applies to them together.
    latest.current(added.map((d) => shotOf(d.src)))
  }

  /** Files from the picker or a drop, on the strip or on the preview: photos and videos only. */
  async function addFiles(files: FileList | null) {
    const picked = [...(files ?? [])].filter((f) => isPhotoFile(f) || f.type.startsWith('video/'))
    await run(
      picked.map((file) => {
        const preview = isPhotoFile(file) ? URL.createObjectURL(file) : null
        return {
          preview,
          own: preview !== null,
          run: async () => {
            let ready = file
            let unread = false
            try {
              ready = await toJpeg(file)
            } catch {
              unread = true
            }
            return { src: (await fromFile(ready)).src, unread }
          },
        }
      }),
    )
  }

  /**
   * Addresses picked from Drive or the brand's files. One that names a photo other than JPEG is
   * read and added as a JPEG; one the page cannot read is added as it is.
   */
  async function addSrcs(srcs: string[]) {
    if (!srcs.some(notJpegSrc)) return latest.current(srcs.map(shotOf))
    await run(
      srcs.map((src) => ({
        preview: notJpegSrc(src) ? src.split('#')[0]! : null,
        own: false,
        run: async () => {
          if (!notJpegSrc(src)) return { src, unread: false }
          try {
            return { src: (await fromFile(await jpegFromSrc(src))).src, unread: false }
          } catch {
            return { src, unread: false }
          }
        },
      })),
    )
  }

  return { pending, unread, addFiles, addSrcs }
}

/** A tile for a file on its way in: its photo faded, and a quiet spinner. */
export function PendingTile({ preview }: { preview: string | null }) {
  const [shown, setShown] = React.useState(true)
  return (
    <span
      role="status"
      aria-label="Getting the photo ready"
      className="relative block h-[132px] w-[106px] shrink-0 overflow-hidden rounded-[12px] bg-tile"
    >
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
        <span className="size-4 animate-spin rounded-full border-[1.5px] border-ink/15 border-t-ink-2" />
      </span>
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
