'use client'

import * as React from 'react'

import { REVIEWS_BY_BRAND, type Review } from '@/data/reviews'
import { demoOf } from '@/lib/remote'

import { counts, type ReviewWork, type Work } from './model'

/**
 * What the team did on the Reviews page, in memory and outside React, so the nav's count and the
 * page agree and a trip to another page keeps the work: each review's edited draft, the draft
 * Regenerate reached, and the posted reply. Keyed by review id, which is unique across brands. A
 * reload starts over. Phase 1 is the demo only: on the core no review is read yet.
 */
let work: Work = {}
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function update(id: string, fn: (w: ReviewWork) => ReviewWork) {
  work = { ...work, [id]: fn(work[id] ?? { turn: 0 }) }
  listeners.forEach((l) => l())
}

/** A brand's reviews: the demo's, none on the core (Google Business Profile is not read yet). */
export const reviewsOf = (brandId: string): Review[] => demoOf(REVIEWS_BY_BRAND, brandId) ?? NONE
const NONE: Review[] = []

/** The work as it stands, outside React. */
export const reviewWork = (): Work => work

export function useWork(): Work {
  return React.useSyncExternalStore(
    subscribe,
    () => work,
    () => work,
  )
}

/**
 * How many reviews still wait for a posted reply: the nav's quiet count. The brand's, or every
 * brand's on the Reviews page's All brands, so the nav and the page say the same number.
 */
export function useToReply(brandIds: string[]): number {
  const w = useWork()
  return counts(allReviews(brandIds), w).toReply
}

/** The team edits the draft. An emptied box puts the review back to "needs reply". */
export function editDraft(id: string, text: string) {
  update(id, (w) => ({ ...w, draft: text }))
}

/** The AI writes the review's first draft, where it had none. */
export function writeDraft(r: Review) {
  update(r.id, (w) => ({ ...w, shown: true, draft: r.drafts[w.turn % r.drafts.length] ?? '' }))
}

/**
 * The AI writes another draft, over any edit: the review's next one, round again after its last.
 * A review that loaded with a draft shows the first, so its first Regenerate gives the second.
 */
export function regenerate(r: Review) {
  if (r.drafts.length === 0) return
  update(r.id, (w) => {
    // No AI draft seen yet (none, or only the team's own words): Regenerate writes the first.
    const fresh = !w.shown && r.status !== 'drafted'
    const turn = fresh ? w.turn : w.turn + 1
    return { ...w, turn, shown: true, draft: r.drafts[turn % r.drafts.length]! }
  })
}

/** The reply goes up on Google (simulated in the demo). */
export function postReply(id: string, text: string) {
  const reply = text.trim()
  if (!reply) return
  update(id, (w) => ({ ...w, posted: reply }))
}

/** Tests start from what the demo loads with. */
export function resetReviews() {
  work = {}
  listeners.forEach((l) => l())
}

/** Every brand's reviews, for All brands. */
export function allReviews(brandIds: string[]): Review[] {
  return brandIds.flatMap((id) => reviewsOf(id))
}
