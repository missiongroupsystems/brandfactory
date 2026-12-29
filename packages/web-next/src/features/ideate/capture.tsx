'use client'

import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'
import { loadBrand, remote, request } from '@/lib/remote'

import { SaveSheet } from './save-sheet'

/**
 * Saving by DM on the Ideas page (docs/completions/save-accounts-plan.md): a reel or a post shared to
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
}

/** The company's save accounts, who may save, and who asked to. */
export interface Saving {
  /** The person may add, change and remove accounts: an owner or admin. */
  manage: boolean
  accounts: SaveAccount[]
  people: SavePerson[]
  asking: SavePerson[]
}

let known: Partial<Record<string, Saving>> = {}
const listeners = new Set<() => void>()
const path = (brandId: string, rest = '') => `/brands/${brandId}/saving${rest}`

/** Reads the brand's company's settings again; a failed read keeps what was shown. */
export async function loadSaving(brandId: string) {
  const saving = await request<Saving>('GET', path(brandId))
  known = { ...known, [brandId]: saving }
  listeners.forEach((l) => l())
}

/** One change, then the settings as the server keeps them. */
async function change(brandId: string, method: string, rest: string, body?: unknown) {
  try {
    await request(method, path(brandId, rest), body)
  } finally {
    await loadSaving(brandId).catch(() => undefined)
  }
}

export const saveTo = (brandId: string, accountId: string, brand: string | null) =>
  change(brandId, 'PUT', `/accounts/${accountId}`, { brand })
export const removeAccount = (brandId: string, accountId: string) =>
  change(brandId, 'DELETE', `/accounts/${accountId}`)
export const allowPerson = (brandId: string, handle: string) =>
  change(brandId, 'PUT', `/people/${handle}`)
export const dropPerson = (brandId: string, handle: string) =>
  change(brandId, 'DELETE', `/people/${handle}`)

/** Sends the browser to Facebook's sign-in for a save account; it comes back to `/connect/meta`. */
export async function connectSaving(brandId: string) {
  const { url } = await request<{ url: string }>('POST', path(brandId, '/connect'))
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

/** Back from Facebook's sign-in for a save account: Shared opens, with the settings on it. */
let openNext = false
export const openSavingNext = () => {
  openNext = true
}
export const peekSavingNext = () => openNext

/** For tests. */
export function resetSaving() {
  known = {}
  openNext = false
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
 * One line under the paste field: which account to share a reel or a post to so it lands here,
 * and the way to its settings. An account that saves to another brand is not named here.
 */
export function CaptureLink() {
  const { brand } = useBrand()
  const saving = useSaving(brand.id)
  const [open, setOpen] = React.useState(peekSavingNext)
  React.useEffect(() => {
    openNext = false
  }, [])
  if (!saving) return null
  const here = saving.accounts.filter((a) => a.brand === null || a.brand === brand.id)
  if (saving.accounts.length === 0 && !saving.manage) return null
  const waiting = saving.accounts.length > 0 ? saving.asking.length : 0
  return (
    <>
      <p className="px-4 text-[12px] leading-[1.6] text-ink-4">
        {here.length > 0 ? (
          <>
            Or share a reel or a post to <Names accounts={here} /> on Instagram.{' '}
          </>
        ) : (
          'Or save by sharing posts to an Instagram account. '
        )}
        <button type="button" onClick={() => setOpen(true)} className={LINK}>
          {saving.accounts.length === 0 ? 'Set up' : waiting > 0 ? `${waiting} waiting` : 'Manage'}
        </button>
      </p>
      {open && (
        <SaveSheet brandId={brand.id as BrandId} saving={saving} onClose={() => setOpen(false)} />
      )}
    </>
  )
}
