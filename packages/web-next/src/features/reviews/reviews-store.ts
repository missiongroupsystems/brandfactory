'use client'

import * as React from 'react'

import { REVIEWS_BY_BRAND, type Review, type Stars } from '@/data/reviews'
import { demoOf, onState, remote, RemoteError, request } from '@/lib/remote'

import { type ReviewWork, type Work } from './model'

/**
 * What the team did on the Reviews page, in memory and outside React, so the nav's count and the
 * page agree and a trip to another page keeps the work: each review's edited draft, the draft
 * Regenerate reached, and the posted reply. Keyed by review id, unique across brands (on the core the brand and Google’s id). A
 * reload starts over.
 *
 * In the demo the reviews are `data/reviews.ts`, and the AI and Google are simulated. On the core
 * each brand's reviews come from `GET /brands/:b/reviews` (`review.list`: what the server's job
 * read from the brand's Google Business Profile locations), a review with no draft asks the server for
 * one by itself when it opens, Regenerate asks for another, and Post reply waits for Google's answer.
 */
let work: Work = {}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** Something on the page changed: a new snapshot, so every reader draws again. */
function changed() {
  work = { ...work }
  listeners.forEach((l) => l())
}

function update(id: string, fn: (w: ReviewWork) => ReviewWork) {
  work = { ...work, [id]: fn(work[id] ?? { turn: 0 }) }
  listeners.forEach((l) => l())
}

// ── On the core ──────────────────────────────────────────────────────────────────────────────

/** A brand's reviews on the core, and whether a location is linked at all. */
export interface BrandReviews {
  linked: boolean
  /** The names of the locations (outlets) the brand reads. */
  locations: string[]
  /** The last read's error code (`GOOGLE_RECONNECT`), or null. */
  error: string | null
  reviews: Review[]
}

/** A review as `review.list` answers it. */
interface CoreReview {
  id: string
  /** The name of the location the review came from (a core from 1.37.0). */
  location?: string | null
  author: string
  anonymous: boolean
  /** The reviewer's photo, or null (a core from 1.42.0). */
  photo?: string | null
  /** Where the review's location shows its reviews on Google, or null (a core from 1.42.0). */
  link?: string | null
  stars: number
  text: string
  createdAt: string
  /** It came on its location's first read, so it is read on arrival (a core from 1.38.0). */
  read?: boolean
  reply: { text: string; at: string | null; state: string | null } | null
  draft: { text: string; n: number; template?: string | null; free?: boolean } | null
  job: { status: 'sending' | 'sent' | 'failed'; reason: string | null; text: string } | null
}

interface CoreList {
  linked: boolean
  locations?: string[]
  /** A core before 1.37.0: its one location's name. */
  location?: string | null
  sync: { at: string | null; error: string | null } | null
  reviews: CoreReview[]
}

let loaded: Partial<Record<string, BrandReviews>> = {}
/** When each brand last loaded, so a burst of state loads reads the reviews once. */
const loadedAt = new Map<string, number>()
const AGAIN_MS = 30_000

const minutesSince = (at: string | null, now: number) =>
  at ? Math.max(0, Math.floor((now - Date.parse(at)) / 60_000)) : 0

/** A review from the core in the page's shape. */
function reviewOf(brandId: string, r: CoreReview, now: number, several: boolean): Review {
  return {
    id: `${brandId}:${r.id}`,
    googleId: r.id,
    // The outlet shows only where the brand reads several.
    outlet: several && r.location ? r.location : undefined,
    brandId: brandId as Review['brandId'],
    author: r.author,
    stars: Math.min(5, Math.max(1, r.stars)) as Stars,
    text: r.text,
    minutes: minutesSince(r.createdAt, now),
    status: r.reply ? 'posted' : r.draft ? 'drafted' : 'needs-reply',
    drafts: r.draft ? [r.draft.text] : [],
    templates: r.draft ? [r.draft.template ?? null] : [],
    reply: r.reply ? { text: r.reply.text, minutes: minutesSince(r.reply.at, now) } : undefined,
    job: r.job ?? undefined,
    readOnArrival: r.read === true ? true : undefined,
    photo: photoOf(r.photo),
    link: linkOf(r.link),
  }
}

/** A reviewer's photo the page may load: https on one of Google's image hosts, else none. */
export function photoOf(v: unknown): string | undefined {
  return typeof v === 'string' && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(v)
    ? v
    : undefined
}

/**
 * A link to Google the page may open: a place's reviews, or its Maps page (maps.google.com,
 * www.google.com/maps or maps.app.goo.gl), else none.
 */
export function linkOf(v: unknown): string | undefined {
  return typeof v === 'string' &&
    /^https:\/\/(search\.google\.com\/local\/reviews\?placeid=|maps\.google\.com\/|www\.google\.com\/maps([/?]|$)|maps\.app\.goo\.gl\/)/.test(
      v,
    )
    ? v
    : undefined
}

/** The brands whose last load failed: the page says so, not that nothing is linked. */
const failedLoads = new Set<string>()

/** Reads a brand's reviews from the core. */
export async function loadReviews(brandId: string) {
  if (!remote) return
  loadedAt.set(brandId, Date.now())
  let got: CoreList
  try {
    got = await request<CoreList>('GET', `/brands/${encodeURIComponent(brandId)}/reviews`)
  } catch (err) {
    failedLoads.add(brandId)
    changed()
    throw err
  }
  failedLoads.delete(brandId)
  const now = Date.now()
  const before = new Map((loaded[brandId]?.reviews ?? []).map((r) => [r.id, r]))
  const locations = got.locations ?? (got.location ? [got.location] : [])
  loaded = {
    ...loaded,
    [brandId]: {
      linked: got.linked,
      locations,
      error: got.sync?.error ?? null,
      reviews: got.reviews.map((x) =>
        kept(reviewOf(brandId, x, now, locations.length > 1), before.get(`${brandId}:${x.id}`)),
      ),
    },
  }
  changed()
}

/**
 * A list that answers late (asked before a draft came) has no draft where this visit already has
 * one: the review keeps that draft, so its box does not empty.
 */
function kept(r: Review, was: Review | undefined): Review {
  if (!was || r.status !== 'needs-reply' || r.drafts.length > 0 || was.drafts.length === 0) return r
  return { ...r, drafts: was.drafts, templates: was.templates }
}

if (remote) {
  // Each brand's reviews load with its state (at most every 30 seconds), so the nav's count is
  // right before the Reviews page opens.
  onState((brandId) => {
    if (Date.now() - (loadedAt.get(brandId) ?? 0) < AGAIN_MS) return
    loadReviews(brandId).catch((err: unknown) => console.error('reviews', err))
  })
}

/** A brand's reviews on the core as last loaded, or null before they load; null in the demo. */
export function useBrandReviews(brandId: string): BrandReviews | null {
  useWork()
  return remote ? (loaded[brandId] ?? null) : null
}

/** On the core: whether a brand's reviews have loaded, or failed to. */
export const reviewsState = (brandId: string): 'loading' | 'failed' | 'loaded' =>
  loaded[brandId] ? 'loaded' : failedLoads.has(brandId) ? 'failed' : 'loading'

/** True on the core once a brand's reviews loaded with a location linked. */
export const reviewsLinked = (brandId: string) => loaded[brandId]?.linked === true

/** A brand's reviews: the demo's, or the core's as last loaded. */
export const reviewsOf = (brandId: string): Review[] =>
  remote ? (loaded[brandId]?.reviews ?? NONE) : (demoOf(REVIEWS_BY_BRAND, brandId) ?? NONE)
const NONE: Review[] = []

function keepReview(r: Review, fn: (r: Review) => Review) {
  const brand = loaded[r.brandId]
  if (!brand) return
  loaded = {
    ...loaded,
    [r.brandId]: { ...brand, reviews: brand.reviews.map((x) => (x.id === r.id ? fn(x) : x)) },
  }
}

// ── The team's work ──────────────────────────────────────────────────────────────────────────

/** The work as it stands, outside React. */
export const reviewWork = (): Work => work

export function useWork(): Work {
  return React.useSyncExternalStore(
    subscribe,
    () => work,
    () => work,
  )
}

/** The team edits the draft. An emptied box puts the review back to "needs reply". */
export function editDraft(id: string, text: string) {
  update(id, (w) => ({ ...w, draft: text }))
}

/** On the core: a new AI draft from the server, on the review and in its box. */
export async function askDraft(r: Review) {
  const got = await serverDraft(r)
  update(r.id, (w) => ({ ...w, shown: true, draft: got.text, turn: w.turn + 1 }))
}

/**
 * The server writes a draft of the review, and the review keeps it. `first`: the draft the review
 * has on the server if it has one (the job may have written it since the list loaded), else a new
 * one, so a stale list never pays for a second.
 */
async function serverDraft(r: Review, first = false) {
  const got = await request<{
    text: string
    n: number
    template?: string | null
    free?: boolean
  }>(
    'POST',
    `/brands/${encodeURIComponent(r.brandId)}/reviews/${encodeURIComponent(r.googleId ?? r.id)}/draft`,
    first ? { first: true } : undefined,
  )
  keepReview(r, (x) => ({
    ...x,
    drafts: [got.text],
    templates: [got.template ?? null],
  }))
  return got
}

/**
 * The reviews whose first draft this visit asked for by itself, each with its answer: never twice,
 * also after a remount, which waits on the same answer.
 */
const autoAsked = new Map<string, Promise<string | null>>()
/**
 * Refusals that hold for every review (the day's cap, the brand's half of it, no AI): once one
 * came, this visit asks for no more drafts by itself, and says so once.
 */
const STOPS = new Set(['DRAFTS_BUDGET', 'DRAFTS_DOWN', 'DRAFTS_OFF'])
let autoStopped: string | null = null

/** True when an open review on the core is to get its first draft by itself, with no click. */
export function wantsAutoDraft(r: Review, w: ReviewWork | undefined, aiOn: boolean): boolean {
  return (
    remote &&
    aiOn &&
    autoStopped === null &&
    r.status === 'needs-reply' &&
    r.drafts.length === 0 &&
    !r.job &&
    w?.draft === undefined &&
    w?.posted === undefined &&
    !autoAsked.has(r.id)
  )
}

/**
 * On the core: the server writes the first draft of a review that opened with none, once in this
 * visit; a draft it has already is the answer. The box stays open to the team meanwhile, and their
 * own words win: a draft that comes after they typed stays on the review for Regenerate and never
 * goes over them. The server's daily cap still holds.
 *
 * Resolves to what to tell the person, or null: nothing when the draft came, when the team typed,
 * or when a refusal for every review was told already.
 */
export function autoDraft(r: Review): Promise<string | null> {
  const asked = autoAsked.get(r.id)
  if (asked) return asked
  const job = (async () => {
    update(r.id, (w) => ({ ...w, writing: true }))
    try {
      await serverDraft(r, true)
      return null
    } catch (err) {
      const code = err instanceof RemoteError ? err.code : null
      if (code && STOPS.has(code)) {
        if (autoStopped !== null) return null
        autoStopped = code
      }
      if (work[r.id]?.draft !== undefined) return null
      return err instanceof Error && err.message ? sentence(err.message) : 'No draft came.'
    } finally {
      update(r.id, (w) => ({ ...w, writing: undefined }))
    }
  })()
  autoAsked.set(r.id, job)
  return job
}

/** The reviews whose automatic ask was told to the person: once each. */
const told = new Set<string>()

/** True the first time only: the one place a review's automatic refusal is said. */
export function tellOnce(id: string): boolean {
  if (told.has(id)) return false
  told.add(id)
  return true
}

/** A sentence: a capital first, a stop last. */
function sentence(text: string) {
  const capital = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

/**
 * The AI writes another draft, over any edit: the review's next one, round again after its last.
 * A review that loaded with a draft shows the first, so its first Regenerate gives the second. On
 * the core the server writes a new one each time.
 */
export function regenerate(r: Review) {
  if (r.drafts.length === 0) return
  update(r.id, (w) => {
    // A review to reply to shows its first draft from the start, so Regenerate gives the next.
    const turn = w.turn + 1
    return { ...w, turn, shown: true, draft: r.drafts[turn % r.drafts.length]! }
  })
}

/** The reply goes up on Google (simulated in the demo). */
export function postReply(id: string, text: string) {
  const reply = text.trim()
  if (!reply) return
  update(id, (w) => ({ ...w, posted: reply, editing: false, draft: undefined }))
}

/** What a failed Post reply says, in one short line, from the server's refusal. */
function failure(err: unknown): string {
  const text = err instanceof Error && err.message ? err.message : 'The reply did not post'
  const capital = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

/**
 * The reply goes to Google and waits for its answer: posted, or a short reason and Retry. Only a
 * person's press calls this.
 */
export async function sendReply(r: Review, text: string): Promise<boolean> {
  const reply = text.trim()
  if (!reply) return false
  if (!remote) {
    postReply(r.id, reply)
    return true
  }
  update(r.id, (w) => ({ ...w, draft: reply, sending: true, failed: undefined }))
  try {
    const got = await request<{ reply: { text: string } }>(
      'POST',
      `/brands/${encodeURIComponent(r.brandId)}/reviews/${encodeURIComponent(r.googleId ?? r.id)}/reply`,
      { text: reply },
    )
    keepReview(r, (x) => ({ ...x, job: undefined }))
    update(r.id, (w) => ({ ...w, sending: false, failed: undefined }))
    postReply(r.id, got.reply?.text || reply)
    return true
  } catch (err) {
    update(r.id, (w) => ({ ...w, sending: false, failed: failure(err) }))
    return false
  }
}

/** The posted reply opens in the box again, to edit; Post reply replaces it on Google. */
export function editReply(r: Review, text: string) {
  update(r.id, (w) => ({ ...w, editing: true, draft: text, failed: undefined }))
}

/** Back to the posted reply, with no change. */
export function cancelEdit(id: string) {
  update(id, (w) => ({ ...w, editing: false, draft: undefined, failed: undefined }))
}

/** Tests start from what the demo loads with. */
export function resetReviews() {
  work = {}
  loaded = {}
  autoAsked.clear()
  autoStopped = null
  told.clear()
  loadedAt.clear()
  failedLoads.clear()
  listeners.forEach((l) => l())
}

/** Every brand's reviews, for All brands. */
export function allReviews(brandIds: string[]): Review[] {
  return brandIds.flatMap((id) => reviewsOf(id))
}
