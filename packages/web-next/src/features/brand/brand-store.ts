'use client'

import * as React from 'react'

import { BRAND_KIT, type BrandFile, type BrandKit } from '@/data/brand-kit'
import { type BrandId, contentFor } from '@/data/brands'
import { newId, onState, push, remote, report, request } from '@/lib/remote'
import { printed } from '@/lib/remote-days'

/**
 * Each brand's kit, in memory and outside React, like `ideas-store.ts`: switching brand or page
 * keeps an edit, and every reader (the Brand page, the voice notes beside AI buttons, the brand
 * switcher) sees it at once. A reload starts over at `data/brand-kit.ts`.
 */

/**
 * The brand's main logo, the one every screen shows: `name` is null for the brand's own, `src`
 * until there is one. `id` names it among the kit's logos (pack 1.23.0; a core before it has none).
 */
export interface Logo {
  id?: string
  src: string | null
  name: string | null
}

/** One of the brand's logo files. A `blob:` address is a file still on its way up. */
export interface KitLogo {
  id: string
  src: string
  name: string | null
}

export type Kit = BrandKit & { logo: Logo; logos: KitLogo[] }

/** A brand keeps at most this many logos (the pack's `kit.logo_add`). */
export const MAX_LOGOS = 20
/** The largest logo file the page takes. */
export const MAX_LOGO_BYTES = 20 * 1024 * 1024

type State = Record<BrandId, Kit>

/** A brand made on the core starts with this kit, until its state loads or the team fills it. */
const EMPTY: Kit = {
  voice: { summary: '', words: [], examples: [] },
  colours: [],
  logo: { src: null, name: null },
  logos: [],
  files: [],
}

/** The demo's logo as the kit's first and main logo, under the id migration 0033 gives it. */
function demoLogo(src: string | null): Pick<Kit, 'logo' | 'logos'> {
  return src
    ? { logo: { id: 'logo', src, name: null }, logos: [{ id: 'logo', src, name: null }] }
    : { logo: { src: null, name: null }, logos: [] }
}

const initial = (): State =>
  Object.fromEntries(
    Object.entries(BRAND_KIT).map(([id, k]) => [
      id,
      { ...k, ...demoLogo(contentFor(id as BrandId).brand.logo ?? null) },
    ]),
  ) as State

let state: State = initial()
let serial = 0
/** The ids of logos still on their way up. */
const uploading = new Set<string>()
/** Logos removed before their add was sent: their turn adds nothing. */
const removed = new Set<string>()
/** For each logo still uploading, what Remove calls to end its wait. */
const cancels = new Map<string, () => void>()
/** Per brand, the last logo add in line: each waits for the one picked before it. */
const turns = new Map<BrandId, Promise<void>>()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// ── The server ───────────────────────────────────────────────────────────────────────────────

if (remote) {
  onState((brandId, s) => {
    if (!s.kit) return
    // A core before 1.23.0 keeps one logo, with no id, and no list: the list is that logo.
    const kept = s.kit.logo as Logo
    const logo: Logo = kept.src && !kept.id ? { ...kept, id: 'logo' } : kept
    const stored: KitLogo[] = Array.isArray(s.kit.logos)
      ? s.kit.logos
      : logo.src
        ? [{ id: 'logo', src: logo.src, name: logo.name }]
        : []
    // Files still on their way up are not on the server yet: they stay, after the stored ones.
    const rising = (state[brandId as BrandId]?.logos ?? []).filter(
      (l) => uploading.has(l.id) && !stored.some((x) => x.id === l.id),
    )
    state = {
      ...state,
      [brandId]: {
        voice: s.kit.voice,
        colours: s.kit.colours,
        logo: logo.src === null && rising[0] ? rising[0] : logo,
        logos: [...stored, ...rising],
        files: (s.files as (BrandFile & { updatedAt: string })[]).map(({ updatedAt, ...f }) => ({
          id: f.id,
          title: f.title,
          kind: f.kind,
          name: f.name,
          updated: printed(updatedAt),
        })),
      },
    }
    listeners.forEach((l) => l())
  })
}

const send = (brandId: BrandId, method: string, path: string, body?: unknown) =>
  push(brandId, () => request(method, `/brands/${brandId}/kit${path}`, body))

/**
 * What an edit changed, as requests: colours replace the stored ones; a file is added, renamed,
 * replaced or removed. The voice goes through `publishVoice`, as a version, and the logos through
 * `addLogos`, `makeMainLogo` and `dropLogo`.
 */
function sendChanges(brandId: BrandId, before: Kit, after: Kit) {
  if (before.colours !== after.colours) send(brandId, 'PUT', '/colours', { colours: after.colours })
  if (before.files === after.files) return
  for (const f of after.files) {
    const old = before.files.find((x) => x.id === f.id)
    if (!old) send(brandId, 'POST', '/files', { id: f.id, name: f.name })
    else {
      if (old.title !== f.title) send(brandId, 'PATCH', `/files/${f.id}`, { title: f.title })
      if (old.name !== f.name) send(brandId, 'PUT', `/files/${f.id}/version`, { name: f.name })
    }
  }
  for (const f of before.files) {
    if (!after.files.some((x) => x.id === f.id)) send(brandId, 'DELETE', `/files/${f.id}`)
  }
}

export function useBrandKit(brandId: BrandId): Kit {
  return React.useSyncExternalStore(
    subscribe,
    () => state[brandId] ?? EMPTY,
    () => state[brandId] ?? EMPTY,
  )
}

export function useBrandFiles(brandId: BrandId): BrandFile[] {
  return useBrandKit(brandId).files
}

export function editKit(brandId: BrandId, fn: (kit: Kit) => Kit) {
  const before = state[brandId] ?? EMPTY
  state = { ...state, [brandId]: fn(before) }
  sendChanges(brandId, before, state[brandId])
  listeners.forEach((l) => l())
}

export function editFiles(brandId: BrandId, fn: (files: BrandFile[]) => BrandFile[]) {
  editKit(brandId, (k) => ({ ...k, files: fn(k.files) }))
}

export function newFileId(brandId: BrandId): string {
  return remote ? newId() : `${brandId}-file-${++serial}`
}

/** The file itself, once uploaded: the stored file the row points to. */
export function attachFile(brandId: BrandId, id: string, name: string, mediaId: string) {
  send(brandId, 'PUT', `/files/${id}/version`, { name, mediaId })
}

// ── Logos ────────────────────────────────────────────────────────────────────────────────────

/** Changes the kit here only: the logo moves send their own requests. */
function setKit(brandId: BrandId, fn: (kit: Kit) => Kit) {
  state = { ...state, [brandId]: fn(state[brandId] ?? EMPTY) }
  listeners.forEach((l) => l())
}

/** The kit less one logo; the main logo hands over to the first of the others (as the pack's). */
export function withoutLogo(kit: Kit, id: string): Kit {
  const logos = kit.logos.filter((l) => l.id !== id)
  const logo = kit.logo.id === id ? (logos[0] ?? { src: null, name: null }) : kit.logo
  return { ...kit, logos, logo }
}

/** Which of the files picked or dropped can be logos, and a line for those that cannot. */
export function logoFiles(files: File[], room: number): { take: File[]; refusal: string | null } {
  const images = files.filter((f) => f.type.startsWith('image/'))
  const small = images.filter((f) => f.size <= MAX_LOGO_BYTES)
  const take = small.slice(0, Math.max(0, room))
  const refusal =
    images.length < files.length
      ? 'Only images can be logos.'
      : small.length < images.length
        ? 'A logo is at most 20 MB.'
        : take.length < small.length
          ? `A brand keeps up to ${MAX_LOGOS} logos.`
          : null
  return { take, refusal }
}

/**
 * Adds logo files to the brand, after its others. Each shows at once from the browser's copy;
 * on the core each is uploaded, and the kit keeps them in the order they were picked. A brand with
 * no main logo gets the first. A file that does not upload goes, with a line that says so.
 */
export function addLogos(
  brandId: BrandId,
  files: File[],
  upload?: (file: File) => Promise<string>,
): string | null {
  const { take, refusal } = logoFiles(files, MAX_LOGOS - (state[brandId] ?? EMPTY).logos.length)
  const added = take.map((file) => ({
    id: newLogoId(brandId),
    src: URL.createObjectURL(file),
    name: file.name,
    file,
  }))
  setKit(brandId, (k) => {
    const logos = [...k.logos, ...added.map(({ file: _f, ...l }) => l)]
    return { ...k, logos, logo: k.logo.src === null && logos[0] ? logos[0] : k.logo }
  })
  if (remote && upload) {
    // The uploads run side by side; the adds go in the order the files were picked, across picks.
    for (const a of added) {
      uploading.add(a.id)
      // Remove on a tile still uploading ends its wait at once, so it holds no add back.
      const up = Promise.race([
        upload(a.file).then(
          (src) => ({ id: a.id, src, name: a.name }),
          () => null,
        ),
        new Promise<'removed'>((resolve) => cancels.set(a.id, () => resolve('removed'))),
      ])
      const turn = (turns.get(brandId) ?? Promise.resolve()).then(() =>
        up.then((stored) => {
          uploading.delete(a.id)
          cancels.delete(a.id)
          URL.revokeObjectURL?.(a.src)
          // Removed while it uploaded, or after its upload ended while it waited its turn.
          const gone = removed.delete(a.id)
          if (stored === 'removed' || gone) return
          if (!stored) {
            setKit(brandId, (k) => withoutLogo(k, a.id))
            report(`${a.name} did not upload.`)
            return
          }
          setKit(brandId, (k) => ({
            ...k,
            logos: k.logos.map((l) => (l.id === a.id ? stored : l)),
            logo: k.logo.id === a.id ? stored : k.logo,
          }))
          send(brandId, 'POST', '/logos', stored)
        }),
      )
      // A step that throws still lets the next one run, and its tile still leaves "uploading".
      turns.set(
        brandId,
        turn.catch(() => {
          // The tile goes as for a failed upload, so none looks stored that is not.
          uploading.delete(a.id)
          cancels.delete(a.id)
          setKit(brandId, (k) => withoutLogo(k, a.id))
          report(`${a.name} did not upload.`)
        }),
      )
    }
  }
  return refusal
}

/**
 * Puts an uploaded file in the main logo's place (the pack's `kit.logo`): a new brand's first
 * logo, from its form.
 */
export function replaceMainLogo(brandId: BrandId, src: string, name: string | null) {
  setKit(brandId, (k) => {
    const id = k.logo.id ?? 'logo'
    const logo = { id, src, name }
    const held = k.logos.some((l) => l.id === id)
    return {
      ...k,
      logo,
      logos: held ? k.logos.map((l) => (l.id === id ? logo : l)) : [...k.logos, logo],
    }
  })
  send(brandId, 'PUT', '/logo', { src, name })
}

/** Makes one of the brand's logos its main logo, the one every screen shows. */
export function makeMainLogo(brandId: BrandId, id: string) {
  const logo = (state[brandId] ?? EMPTY).logos.find((l) => l.id === id)
  if (!logo || uploading.has(id)) return
  setKit(brandId, (k) => ({ ...k, logo }))
  send(brandId, 'PUT', `/logos/${encodeURIComponent(id)}/main`)
}

/** Removes one of the brand's logos. */
export function dropLogo(brandId: BrandId, id: string) {
  if (uploading.has(id)) {
    // Not stored yet: the tile goes, and its file is never added (it may still reach storage).
    setKit(brandId, (k) => withoutLogo(k, id))
    removed.add(id)
    cancels.get(id)?.()
    return
  }
  const gone = (state[brandId] ?? EMPTY).logos.find((l) => l.id === id)
  setKit(brandId, (k) => withoutLogo(k, id))
  if (gone?.src.startsWith('blob:')) URL.revokeObjectURL(gone.src)
  send(brandId, 'DELETE', `/logos/${encodeURIComponent(id)}`)
}

/** The brand's kit as it is now, outside React. */
export const kitOf = (brandId: BrandId): Kit => state[brandId] ?? EMPTY

/** True while a logo is still on its way up. */
export const isUploading = (id: string) => uploading.has(id)

function newLogoId(brandId: BrandId): string {
  return remote ? newId() : `${brandId}-logo-${++serial}`
}

/** For tests. */
export function resetBrandKit() {
  uploading.clear()
  cancels.clear()
  removed.clear()
  turns.clear()
  state = initial()
  listeners.forEach((l) => l())
}
