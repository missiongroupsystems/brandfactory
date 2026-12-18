'use client'

/**
 * Each brand's Google Business Profile on the core: the Google sign-in (for one brand, or one
 * sign-in for every brand from All brands), the locations (outlets) the brand's reviews come from,
 * and Disconnect. Kept in memory outside React, like `tiktok.ts`, and filled from each brand's
 * state (`google`: the account's name and the locations picked). The static demo never calls these.
 */

import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { loadBrand, onState, platformOn, remote, request } from '@/lib/remote'

export interface GoogleAccount {
  /** The Google account's own name. */
  name: string
  /** The locations picked, in Google's order; empty until one is picked. */
  locations: { id: string; title: string }[]
  /** What a row shows: the one location's name, or the first and how many more; null for none. */
  location: string | null
}

/** One location's name, or the first and how many more ("Casa Vostra - Jem + 3 more"). */
export function locationsLabel(locations: { title: string }[]): string | null {
  const [first, ...more] = locations
  if (!first) return null
  return more.length ? `${first.title} + ${more.length} more` : first.title
}

/** An account as the brand's state gives it; a core before 1.37.0 gives one location's name. */
function accountOf(v: unknown): GoogleAccount | null {
  if (!v || typeof v !== 'object') return null
  const a = v as { name?: unknown; locations?: unknown; location?: unknown }
  const locations = Array.isArray(a.locations)
    ? a.locations.flatMap((l: { id?: unknown; title?: unknown } | null) =>
        l && typeof l.id === 'string' && typeof l.title === 'string'
          ? [{ id: l.id, title: l.title }]
          : [],
      )
    : typeof a.location === 'string'
      ? [{ id: '', title: a.location }]
      : []
  return {
    name: typeof a.name === 'string' ? a.name : '',
    locations,
    location: locationsLabel(locations),
  }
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
  /** Every location the brand reads now; absent on a server before 1.37.0 (`location` only). */
  picked?: { account: string; id: string; title: string }[]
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

/**
 * Per brand and Google account, for the page session: whether the account lists no location at all
 * (Google knows no outlet on it). Asked once: each ask reads Google live, on the reviews job's
 * quota. A failed ask is forgotten, so a later look asks again.
 */
const listsNone = new Map<string, Promise<boolean>>()
const noneKey = (brandId: string, accountName: string) => `${brandId}\n${accountName}`

export function accountListsNone(brandId: BrandId, accountName: string): Promise<boolean> {
  const key = noneKey(brandId, accountName)
  let got = listsNone.get(key)
  if (!got) {
    got = googleSetup(brandId).then((setup) => setup.canPick && setup.locations.length === 0)
    got.catch(() => listsNone.delete(key))
    listsNone.set(key, got)
  }
  return got
}

function forgetListsNone(brandId: string) {
  for (const key of listsNone.keys()) if (key.startsWith(`${brandId}\n`)) listsNone.delete(key)
}

if (remote) {
  onState((brandId, s) => {
    const account = accountOf(s.google)
    // Another account (or none): what the old one listed no longer holds.
    if (accounts[brandId as BrandId]?.name !== account?.name) forgetListsNone(brandId)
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

/** The brand's account, its locations, and every location the account manages. */
export const googleSetup = (brandId: BrandId) =>
  request<GoogleSetup>('GET', `/brands/${brandId}/google`)

/** The ids of the locations a brand reads now, from its setup. */
export const pickedIds = (setup: GoogleSetup): string[] =>
  (setup.picked ?? (setup.location ? [setup.location] : [])).map((l) => l.id)

/** Keeps the locations (one or more) a brand's reviews come from, in place of the ones before. */
export async function pickLocations(brandId: BrandId, picked: GoogleLocation[]) {
  const got = await request<{ locations?: { id: string; title: string }[] }>(
    'PUT',
    `/brands/${brandId}/google/location`,
    { locations: picked.map((l) => ({ account: l.account, id: l.id })) },
  )
  const locations = (got?.locations ?? picked).map((l) => ({ id: l.id, title: l.title }))
  accounts = {
    ...accounts,
    [brandId]: {
      name: accounts[brandId]?.name ?? '',
      locations,
      location: locationsLabel(locations),
    },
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

/** A name's words, in lower case with no accents, of two letters or more. */
const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 1),
  )

/** The location whose name holds most of the brand's words, as the server suggests it. */
export function suggest(brandName: string, locations: GoogleLocation[]): string | null {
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

/** The most locations one brand reads, as the server keeps it (`MAX_LOCATIONS` in connect). */
export const MAX_LOCATIONS = 50

/**
 * Every location whose name holds as many of the brand's words as the closest one, in Google's
 * order: all of a brand's outlets when their names hold the brand's name ("Casa Vostra - Jem",
 * "Casa Vostra - Raffles City").
 */
export function suggestAll(brandName: string, locations: GoogleLocation[]): string[] {
  const want = words(brandName)
  if (want.size === 0) return []
  const scored = locations.map((l) => {
    const have = words(l.title)
    return { id: l.id, n: [...want].filter((w) => have.has(w)).length }
  })
  const top = Math.max(0, ...scored.map((x) => x.n))
  if (top / want.size < 0.5) return []
  return scored
    .filter((x) => x.n === top)
    .map((x) => x.id)
    .slice(0, MAX_LOCATIONS)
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
  listsNone.clear()
  pickNext = null
  changed()
}
