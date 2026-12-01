'use client'

/**
 * Each brand's Google Business Profile on the core: the Google sign-in (for one brand, or one
 * sign-in for every brand from All brands), the location the brand's reviews come from, and
 * Disconnect. Kept in memory outside React, like `tiktok.ts`, and filled from each brand's state
 * (`google`: the account's name and the location picked). The static demo never calls these.
 */

import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { loadBrand, onState, platformOn, remote, request } from '@/lib/remote'

export interface GoogleAccount {
  /** The Google account's own name. */
  name: string
  /** The location's name on Google, or null until one is picked. */
  location: string | null
}

/** A location the signed-in Google account manages, as the server reads it live. */
export interface GoogleLocation {
  account: string
  id: string
  title: string
  address: string
}

/** What `GET /brands/:b/google` answers. */
export interface GoogleSetup {
  account: { name: string } | null
  location: { account: string; id: string; title: string } | null
  locations: GoogleLocation[]
  suggested: string | null
  /** False for a member who did not sign in and is no owner or admin: the location's name only. */
  canPick: boolean
}

/** True when the server has the Google client set up (`GET /platforms`). */
export const googleOn = () => remote && platformOn('gbp')

/** True when the server writes AI drafts of the replies (an OpenRouter key is set). */
export const draftsOn = () => remote && platformOn('reviewDrafts')

let accounts: Partial<Record<BrandId, GoogleAccount>> = {}
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

if (remote) {
  onState((brandId, s) => {
    const account = s.google as GoogleAccount | null | undefined
    const { [brandId as BrandId]: _, ...others } = accounts
    accounts = account ? { ...others, [brandId]: account } : others
    changed()
  })
}

/** The brand's linked Google account and its location, or null. */
export function useGoogleAccount(brandId: BrandId): GoogleAccount | null {
  const read = () => accounts[brandId] ?? null
  return React.useSyncExternalStore(subscribe, read, read)
}

/** Every brand's Google account, by brand. */
export function useGoogleAccounts(): Partial<Record<BrandId, GoogleAccount>> {
  return React.useSyncExternalStore(
    subscribe,
    () => accounts,
    () => accounts,
  )
}

const FLOW = 'bb-google-flow'

/** Which sign-in left for Google, so the return page leads back to where it started. */
function keepFlow(flow: 'all' | 'brand') {
  try {
    window.sessionStorage.setItem(FLOW, flow)
  } catch {
    // No storage: the return page leads to one brand's Connections.
  }
}

export function googleFlow(): 'all' | 'brand' {
  try {
    return window.sessionStorage.getItem(FLOW) === 'all' ? 'all' : 'brand'
  } catch {
    return 'brand'
  }
}

/** Sends the browser to Google's sign-in for one brand; it comes back to `/connect/google`. */
export async function connectGoogle(brandId: BrandId) {
  const { url } = await request<{ url: string }>('POST', `/brands/${brandId}/google/connect`)
  keepFlow('brand')
  window.location.assign(url)
}

/** One Google sign-in for every brand named; the server skips a brand the person cannot change. */
export async function connectGoogleAll(brandIds: BrandId[]) {
  const { url } = await request<{ url: string; skipped: BrandId[] }>(
    'POST',
    '/google/connect-all',
    { brands: brandIds },
  )
  keepFlow('all')
  window.location.assign(url)
}

/** The end of the sign-in: the brand it started from, or the brands it linked. */
export const finishGoogle = (code: string, state: string) =>
  request<{ brandId?: BrandId; brandIds?: BrandId[]; skipped?: BrandId[]; name: string }>(
    'POST',
    '/google/callback',
    { code, state },
  )

/** The brand's account, its location, and every location the account manages. */
export const googleSetup = (brandId: BrandId) =>
  request<GoogleSetup>('GET', `/brands/${brandId}/google`)

/** Keeps the location a brand's reviews come from. */
export async function pickLocation(brandId: BrandId, location: GoogleLocation) {
  await request('PUT', `/brands/${brandId}/google/location`, {
    account: location.account,
    id: location.id,
  })
  accounts = {
    ...accounts,
    [brandId]: { name: accounts[brandId]?.name ?? '', location: location.title },
  }
  changed()
}

/** Forgets the brand's account and its reviews; the other brands of the sign-in keep theirs. */
export async function disconnectGoogle(brandId: BrandId) {
  const { [brandId]: _, ...others } = accounts
  accounts = others
  changed()
  try {
    await request('DELETE', `/brands/${brandId}/google`)
  } catch (err) {
    await loadBrand(brandId).catch(() => undefined)
    throw err
  }
}

/** The location whose name holds most of the brand's words, as the server suggests it. */
export function suggest(brandName: string, locations: GoogleLocation[]): string | null {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length > 1),
    )
  const want = words(brandName)
  if (want.size === 0) return null
  let best: { id: string; score: number } | null = null
  for (const l of locations) {
    const have = words(l.title)
    const score = [...want].filter((w) => have.has(w)).length / want.size
    if (score >= 0.5 && (!best || score > best.score)) best = { id: l.id, score }
  }
  return best?.id ?? null
}

/**
 * The picker to open when Connections shows next: set by the return from Google's sign-in, read
 * once by the page.
 */
let pickNext: 'brand' | 'all' | null = null
export const openPickerNext = (which: 'brand' | 'all') => {
  pickNext = which
}
export const peekPickerNext = () => pickNext
export function takePickerNext() {
  const next = pickNext
  pickNext = null
  return next
}

/** For tests. */
export function resetGoogle() {
  accounts = {}
  pickNext = null
  changed()
}
