import type { Format } from '@/data/demo'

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
 * tab or a crash loses nothing. `made` is the id a new post was given, so a later save keeps it.
 */
export interface Unsaved {
  at: number
  made?: string
  work: Work
}

/** How long the composer waits after the last change before it saves in the background. */
export const AUTO_SAVE_MS = 2000

const key = (brandId: string, postId: string | undefined) =>
  `brandbase.unsaved.${brandId}.${postId ?? 'new'}`

/** The copy kept for a brand's post (or its new post), or null. Storage off reads as none. */
export function readUnsaved(brandId: string, postId: string | undefined): Unsaved | null {
  try {
    const raw = localStorage.getItem(key(brandId, postId))
    if (!raw) return null
    const copy = JSON.parse(raw) as Unsaved
    return copy && typeof copy === 'object' && copy.work ? copy : null
  } catch {
    return null
  }
}

/**
 * Keeps the copy. A photo the browser holds only in memory (`blob:`) does not outlive the tab, so
 * it is left out. Storage off or full keeps nothing.
 */
export function writeUnsaved(brandId: string, postId: string | undefined, copy: Unsaved) {
  const work = { ...copy.work, media: copy.work.media.filter((m) => !m.src.startsWith('blob:')) }
  try {
    localStorage.setItem(key(brandId, postId), JSON.stringify({ ...copy, work }))
  } catch {
    // Storage off or full: the server save is the only copy.
  }
}

export function clearUnsaved(brandId: string, postId: string | undefined) {
  try {
    localStorage.removeItem(key(brandId, postId))
  } catch {
    // Storage off: nothing was kept.
  }
}
