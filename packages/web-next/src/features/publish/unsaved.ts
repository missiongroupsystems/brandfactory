import type { Format } from '@/data/demo'
import { remote, sessionAccount, UNSAVED_PREFIX } from '@/lib/remote'

import type { ChannelKey, Draft, Shot } from './model'

/**
 * What the composer holds that a save keeps: the post's own words, media, details and slot. Two
 * equal copies mean nothing changed in between.
 */
export interface Work {
  format: Format
  caption: string
  selected: ChannelKey[]
  overrides: Draft['overrides']
  youtubeTitle: Draft['youtubeTitle']
  madeForKids: boolean
  privacy: Draft['privacy']
  interactions: Draft['interactions']
  promo: Draft['promo']
  media: Array<Pick<Shot, 'src' | 'crop' | 'tags'>>
  details: unknown
  labels: string[]
  extra: unknown
  date: string
  time: string
}

/**
 * A post's work kept in this browser until a save reaches the server: a lost network, a closed
 * tab or a crash loses nothing. `made` is the id a new post was given, so a later save keeps it;
 * `version` is the post's version on the server when the copy was written (the core's posts only).
 */
export interface Unsaved {
  at: number
  made?: string
  version?: number
  work: Work
}

/** How long the composer waits after the last change before it saves in the background. */
export const AUTO_SAVE_MS = 2000

/**
 * Which copy a composer reads and writes: a post's own id, or a new post's, with the format and
 * the day it was started on, so a copy comes back only into a New post that matches it.
 */
export function copyKey(
  postId: string | undefined,
  start?: { day?: string; format?: Format },
): string {
  if (postId) return postId
  return ['new', start?.format, start?.day].filter(Boolean).join('.')
}

/** The account's own copies of a brand: another account on this browser never reads them. */
const prefix = (brandId: string) =>
  `${UNSAVED_PREFIX}${remote ? sessionAccount() || 'nobody' : 'demo'}.${brandId}.`

const key = (brandId: string, copy: string) => `${prefix(brandId)}${copy}`

/** The copy kept for a brand's post (or its new post), or null. Storage off reads as none. */
export function readUnsaved(brandId: string, copy: string): Unsaved | null {
  try {
    const raw = localStorage.getItem(key(brandId, copy))
    if (!raw) return null
    const kept = JSON.parse(raw) as Unsaved
    return kept && typeof kept === 'object' && kept.work ? kept : null
  } catch {
    return null
  }
}

/**
 * Keeps the copy. A photo the browser holds only in memory (`blob:`) does not outlive the tab, so
 * it is left out. Storage off or full keeps nothing.
 */
export function writeUnsaved(brandId: string, copy: string, kept: Unsaved) {
  const work = { ...kept.work, media: kept.work.media.filter((m) => !m.src.startsWith('blob:')) }
  try {
    localStorage.setItem(key(brandId, copy), JSON.stringify({ ...kept, work }))
  } catch {
    // Storage off or full: the server save is the only copy.
  }
}

export function clearUnsaved(brandId: string, copy: string) {
  try {
    localStorage.removeItem(key(brandId, copy))
  } catch {
    // Storage off: nothing was kept.
  }
}

/** A deleted post: every new post's copy that names it goes too, so none brings its words back. */
export function clearUnsavedMade(brandId: string, postId: string) {
  try {
    const own = `${prefix(brandId)}new`
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(own)) continue
      const kept = JSON.parse(localStorage.getItem(k) ?? 'null') as Unsaved | null
      if (kept?.made === postId) localStorage.removeItem(k)
    }
  } catch {
    // Storage off: nothing was kept.
  }
}
