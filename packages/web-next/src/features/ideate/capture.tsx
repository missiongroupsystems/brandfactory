'use client'

import Link from 'next/link'
import * as React from 'react'

import { useBrand } from '@/features/schedule/posts-store'
import { loadBrand, remote, request } from '@/lib/remote'

/**
 * Saving by DM (docs/completions/save-accounts-plan.md): a reel or a post shared to
 * one of the company's save accounts lands under Shared, added by the sender's @handle.
 */

/** An Instagram account that takes shared posts for the company. */
export interface SaveAccount {
  id: string
  username: string
  /** The one brand it saves to; null: it asks which. */
  brand: string | null
  /** Instagram no longer takes our sign-in for it: it must be added again. */
  dead?: boolean
}

/** Someone by their Instagram username (no @), with their name when Instagram gave it. */
export interface SavePerson {
  handle: string
  name: string
  /** The only brands they may save to; null, and for who asks: every brand. */
  brands?: string[] | null
}

/** The company's save accounts, who may save, and who asked to. */
export interface Saving {
  /** The person may change any of it: an owner or admin. Only they get the people. */
  manage: boolean
  accounts: SaveAccount[]
  people: SavePerson[]
  asking: SavePerson[]
}

let known: Partial<Record<string, Saving>> = {}
/** The brands whose settings did not read the last time. */
const failed = new Set<string>()
const listeners = new Set<() => void>()
const listen = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const path = (brandId: string, rest = '') => `/brands/${brandId}/saving${rest}`

/** Each read and change gets the next number; `shown` holds, by brand, the last one that counts. */
let turn = 0
const shown = new Map<string, number>()

/** Reads the brand's company's settings again; a failed read keeps what was shown. */
export async function loadSaving(brandId: string) {
  const mine = ++turn
  // Read before a change, or before what is shown: it says nothing new.
  const late = () => mine < (shown.get(brandId) ?? 0)
  try {
    const saving = await request<Saving>('GET', path(brandId))
    // Another answer than the settings is no settings.
    if (!Array.isArray(saving?.accounts)) throw new Error('The save accounts did not read.')
    if (late()) return
    shown.set(brandId, mine)
    known = { ...known, [brandId]: saving }
    failed.delete(brandId)
  } catch (err) {
    if (late()) return
    failed.add(brandId)
    throw err
  } finally {
    listeners.forEach((l) => l())
  }
}

/**
 * One change, then the settings as the server keeps them. When they do not read after a change it
 * took, the old ones are not shown: the next change would be made from them.
 */
async function change(brandId: string, method: string, rest: string, body?: unknown) {
  let took = false
  try {
    await request(method, path(brandId, rest), body)
    took = true
  } finally {
    shown.set(brandId, ++turn)
    await loadSaving(brandId).catch(() => {
      if (!took) return
      known = { ...known, [brandId]: undefined }
      listeners.forEach((l) => l())
    })
  }
}

export const saveTo = (brandId: string, accountId: string, brand: string | null) =>
  change(brandId, 'PUT', `/accounts/${accountId}`, { brand })
export const removeAccount = (brandId: string, accountId: string) =>
  change(brandId, 'DELETE', `/accounts/${accountId}`)
export const allowPerson = (brandId: string, handle: string) =>
  change(brandId, 'PUT', `/people/${handle}`)
export const letSaveTo = (brandId: string, handle: string, brands: string[] | null) =>
  change(brandId, 'PUT', `/people/${handle}`, { brands })
export const dropPerson = (brandId: string, handle: string) =>
  change(brandId, 'DELETE', `/people/${handle}`)

/** This tab's Facebook sign-in is for a save account: a refused one goes back to its page. */
export const SAVING_KEY = 'brandbase.saving'

/** Sends the browser to Facebook's sign-in for a save account; it comes back to `/connect/meta`. */
export async function connectSaving(brandId: string) {
  const { url } = await request<{ url: string }>('POST', path(brandId, '/connect'))
  sessionStorage.setItem(SAVING_KEY, '1')
  window.location.assign(url)
}

/** The brand's company's settings; null until they are read, or when they cannot be. */
export function useSaving(brandId: string): Saving | null {
  const subscribe = React.useCallback(
    (listener: () => void) => {
      listeners.add(listener)
      if (remote) void loadSaving(brandId).catch(() => undefined)
      return () => {
        listeners.delete(listener)
      }
    },
    [brandId],
  )
  return React.useSyncExternalStore(
    subscribe,
    () => known[brandId] ?? null,
    () => null,
  )
}

/** Whether the last read failed; `loadSaving` tries again. Use beside `useSaving`, which reads. */
export const useSavingFailed = (brandId: string) =>
  React.useSyncExternalStore(
    listen,
    () => failed.has(brandId),
    () => false,
  )

/** Profile pictures for the page, and who to pick from: those who messaged one of the accounts. */
export interface SaveFaces {
  /** By account id. */
  accounts: Partial<Record<string, string>>
  /** By username. */
  people: Partial<Record<string, string>>
  recent: { handle: string; name: string; picture: string | null }[]
}

const NO_FACES: SaveFaces = { accounts: {}, people: {}, recent: [] }

/** Read after the settings, and again when an account or a person is added: Meta may be slow. */
export function useSaveFaces(brandId: string, saving: Saving): SaveFaces {
  const [faces, setFaces] = React.useState(NO_FACES)
  const of = [
    ...saving.accounts.map((a) => a.id),
    ...[...saving.people, ...saving.asking].map((p) => p.handle),
  ]
    .sort()
    .join(' ')
  React.useEffect(() => {
    if (!remote || !of) return
    let here = true
    // With none, each shows its first letter.
    request<SaveFaces>('GET', path(brandId, '/faces')).then(
      (got) => here && setFaces(got),
      () => undefined,
    )
    return () => {
      here = false
    }
  }, [brandId, of])
  return faces
}

/** For tests. */
export function resetSaving() {
  known = {}
  failed.clear()
}

/** What lands by DM shows without a reload: the brand is read again every 10 s while in view. */
export function useSharedRefresh(brandId: string, on: boolean) {
  React.useEffect(() => {
    if (!remote || !on) return
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadBrand(brandId).catch(() => undefined)
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [brandId, on])
}

/** "@a", "@a or @b", "@a, @b or @c". */
function Names({ accounts }: { accounts: SaveAccount[] }) {
  return accounts.map((a, i) => (
    <React.Fragment key={a.id}>
      {i > 0 && (i === accounts.length - 1 ? ' or ' : ', ')}
      <span className="inline-block max-w-full font-medium break-all text-ink-2">
        @{a.username}
      </span>
    </React.Fragment>
  ))
}

const LINK = 'font-medium text-ink-2 underline underline-offset-2 transition-colors hover:text-ink'

/**
 * One line on the moodboard: which account to share a reel or a post to so it lands here. An owner
 * or admin also gets the way to its page (`/saving`); a teammate learns who to ask. An account that
 * saves to another brand is not named here. `under` a paste field, it is the other way to add.
 */
export function CaptureLink({ under = false }: { under?: boolean }) {
  const { brand } = useBrand()
  const saving = useSaving(brand.id)
  if (!saving) return null
  const { accounts, asking, manage } = saving
  const here = accounts.filter((a) => !a.dead && (a.brand === null || a.brand === brand.id))
  if (here.length === 0 && !manage) return null
  return (
    <p className={`text-[12.5px] leading-[1.6] text-ink-4 ${under ? 'px-4' : ''}`}>
      {here.length > 0 ? (
        <>
          {under ? 'Or share' : 'Share'} a reel or a post to <Names accounts={here} /> on Instagram
          to save it here.{' '}
        </>
      ) : (
        `${under ? 'Or save' : 'Save'} reels and posts by sharing them to an Instagram account. `
      )}
      {manage ? (
        <Link href="/saving" className={LINK}>
          {accounts.length === 0
            ? 'Set up'
            : accounts.some((a) => a.dead)
              ? 'An account stopped working'
              : asking.length > 0
                ? `${asking.length} waiting`
                : 'Manage'}
        </Link>
      ) : (
        'Ask an admin to add you.'
      )}
    </p>
  )
}
