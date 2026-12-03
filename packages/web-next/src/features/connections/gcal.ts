'use client'

/**
 * Each brand's Google Calendar: the Google sign-in (for one brand, or one for every brand from All
 * brands; its own grant, so it may be another Google account than the reviews'), the calendars
 * the brand reads, and Disconnect. The account and the calendars live with the brand's events
 * (`schedule/calendar-sources.ts`), filled from each brand's state. In the static demo the
 * sign-in is a pretend one and the calendars are the demo's.
 */

import { DEMO_GOOGLE_CALENDARS } from '@/data/calendar-sources'
import type { BrandId } from '@/data/brands'
import {
  type GoogleCalendarInfo,
  setGoogleCalendar,
  sourcesOf,
  useAllSources,
  useSources,
} from '@/features/schedule/calendar-sources'
import { loadBrand, platformOn, remote, request } from '@/lib/remote'

/** A calendar the signed-in Google account reads, as the server lists it live. */
export interface GcalEntry {
  id: string
  name: string
  colour: string | null
  primary: boolean
}

/** What `GET /brands/:b/gcal` answers. */
export interface GcalSetup {
  account: { name: string } | null
  calendars: GcalEntry[]
  /** False for a member who did not sign in and is no owner or admin. */
  canPick: boolean
}

/** The most calendars a brand reads. */
export const MAX_CALENDARS = 10

/** True when Google Calendar can be connected: the server has the Google client, or the demo. */
export const gcalOn = () => !remote || platformOn('gcal')

/** The brand's Google Calendar: the account and the calendars it reads. */
export function useGcal(brandId: string) {
  const s = useSources(brandId)
  return { account: s.account, calendars: s.calendars }
}

/** Every brand's Google Calendar account, by brand. */
export function useGcalAll(): Record<string, { account: { name: string } | null; count: number }> {
  const all = useAllSources()
  return Object.fromEntries(
    Object.entries(all).map(([b, s]) => [b, { account: s.account, count: s.calendars.length }]),
  )
}

const FLOW = 'bb-gcal-flow'
const DEMO_ACCOUNT = { name: 'team@missiongroup.com' }

function keepFlow(flow: 'all' | 'brand') {
  try {
    window.sessionStorage.setItem(FLOW, flow)
  } catch {
    // No storage: the return page leads to one brand's Connections.
  }
}

export function gcalFlow(): 'all' | 'brand' {
  try {
    return window.sessionStorage.getItem(FLOW) === 'all' ? 'all' : 'brand'
  } catch {
    return 'brand'
  }
}

/**
 * Sends the browser to Google's sign-in for one brand; it comes back to `/connect/google`. The
 * demo links its pretend account at once: answers true when the picker should open now.
 */
export async function connectGcal(brandId: BrandId): Promise<boolean> {
  if (!remote) {
    const was = sourcesOf(brandId)
    setGoogleCalendar(brandId, DEMO_ACCOUNT, was.account ? was.calendars : [])
    return true
  }
  const { url } = await request<{ url: string }>('POST', `/brands/${brandId}/gcal/connect`)
  keepFlow('brand')
  window.location.assign(url)
  return false
}

/** One Google sign-in for every brand named; the server skips a brand the person cannot change. */
export async function connectGcalAll(brandIds: BrandId[]): Promise<boolean> {
  if (!remote) {
    for (const b of brandIds) setGoogleCalendar(b, DEMO_ACCOUNT, sourcesOf(b).calendars)
    return true
  }
  const { url } = await request<{ url: string; skipped: BrandId[] }>('POST', '/gcal/connect-all', {
    brands: brandIds,
  })
  keepFlow('all')
  window.location.assign(url)
  return false
}

/** The end of the sign-in: the brand it started from, or the brands it linked. */
export const finishGcal = (code: string, state: string) =>
  request<{ brandId?: BrandId; brandIds?: BrandId[]; skipped?: BrandId[]; name: string }>(
    'POST',
    '/gcal/callback',
    { code, state },
  )

/** The brand's account and every calendar it reads. */
export async function gcalSetup(brandId: BrandId): Promise<GcalSetup> {
  if (!remote) {
    const s = sourcesOf(brandId)
    return { account: s.account, calendars: s.account ? DEMO_GOOGLE_CALENDARS : [], canPick: true }
  }
  return request<GcalSetup>('GET', `/brands/${brandId}/gcal`)
}

/** Keeps the calendars a brand reads, in the order given. */
export async function pickCalendars(brandId: BrandId, picked: GcalEntry[]) {
  const was = sourcesOf(brandId)
  let kept: GoogleCalendarInfo[] = picked.map(({ id, name, colour }) => ({ id, name, colour }))
  if (remote) {
    const res = await request<{ calendars: GoogleCalendarInfo[] }>(
      'PUT',
      `/brands/${brandId}/gcal/calendars`,
      { calendars: picked.map((c) => c.id) },
    )
    kept = res.calendars
  }
  // The demo's pretend account only in the demo: on the core the brand's own stays.
  setGoogleCalendar(brandId, was.account ?? (remote ? null : DEMO_ACCOUNT), kept)
  // The first read of a new calendar comes with the next state.
  if (remote) void loadBrand(brandId).catch(() => undefined)
}

/** Forgets the brand's account, its calendars and its events; the other brands keep theirs. */
export async function disconnectGcal(brandId: BrandId) {
  setGoogleCalendar(brandId, null, [])
  if (!remote) return
  try {
    await request('DELETE', `/brands/${brandId}/gcal`)
  } catch (err) {
    await loadBrand(brandId).catch(() => undefined)
    throw err
  }
}

/** The calendars whose names hold most of the brand's words: a first pick on All brands. */
export function suggestCalendars(brandName: string, calendars: GcalEntry[]): string[] {
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((w) => w.length > 1),
    )
  const want = words(brandName)
  if (want.size === 0) return []
  return calendars
    .filter((c) => {
      const have = words(c.name)
      return [...want].filter((w) => have.has(w)).length / want.size >= 0.5
    })
    .map((c) => c.id)
}

/** The picker to open when Connections shows next: set by the return from Google's sign-in. */
let pickNext: 'brand' | 'all' | null = null
export const openGcalPickerNext = (which: 'brand' | 'all') => {
  pickNext = which
}
export const peekGcalPickerNext = () => pickNext
export function takeGcalPickerNext() {
  const next = pickNext
  pickNext = null
  return next
}
