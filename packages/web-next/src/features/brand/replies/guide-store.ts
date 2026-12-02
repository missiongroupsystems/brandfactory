'use client'

import * as React from 'react'

import {
  REVIEW_GUIDES,
  type ReplyCase,
  type ReviewGuide,
  type Sentiment,
} from '@/data/review-guides'
import { onState, remote, report, request } from '@/lib/remote'

/**
 * Each brand's guide for its replies to Google reviews, in memory and outside React, as the kit's
 * (`brand-store.ts`). In the demo it starts at `data/review-guides.ts`; on the core it comes with
 * the brand's state (`kit.reviewGuide`), and its version from `GET /brands/:b/kit/review-guide`.
 * A save is a new version (`kit.review_guide_save`), refused when someone saved one meanwhile.
 */

export interface GuideState {
  guide: ReviewGuide | null
  /** The latest saved version; 0 before the first. Null on the core until it is read. */
  n: number | null
  /** Who saved the latest version, and when (as the core gives it). */
  by?: string
  at?: string
}

// On the core the version is not known until `loadGuide` reads it; a save waits for it.
const EMPTY: GuideState = { guide: null, n: remote ? null : 0 }

const initial = (): Record<string, GuideState> =>
  remote
    ? {}
    : Object.fromEntries(
        Object.entries(REVIEW_GUIDES).map(([id, guide]) => [
          id,
          { guide, n: 1, by: 'Brand Autoreply Templates' },
        ]),
      )

let state: Record<string, GuideState> = initial()
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((l) => l())

function set(brandId: string, next: Partial<GuideState>) {
  state = { ...state, [brandId]: { ...(state[brandId] ?? EMPTY), ...next } }
  changed()
}

if (remote) {
  onState((brandId, s) => {
    if (!s.kit) return
    const guide = (s.kit.reviewGuide ?? null) as ReviewGuide | null
    const before = state[brandId]
    if (before && JSON.stringify(before.guide) === JSON.stringify(guide)) return
    // Another guide than the one shown: its version is read again before an edit builds on it.
    set(brandId, { guide, n: null })
    loadGuide(brandId).catch((err: unknown) => console.error('review guide', err))
  })
}

/** The guide as it is now, outside React. */
export const guideState = (brandId: string): GuideState => state[brandId] ?? EMPTY

export function useGuide(brandId: string): GuideState {
  return React.useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    () => state[brandId] ?? EMPTY,
    () => state[brandId] ?? EMPTY,
  )
}

interface CoreGuide {
  guide: ReviewGuide | null
  versions: { n: number; by: string; note: string; createdAt: string }[]
}

/** On the core: reads the guide and its latest version, so a save knows what it builds on. */
export async function loadGuide(brandId: string) {
  if (!remote) return
  const got = await request<CoreGuide>(
    'GET',
    `/brands/${encodeURIComponent(brandId)}/kit/review-guide`,
  )
  const [latest] = got.versions
  const n = latest?.n ?? 0
  // A read that left before a save landed is older than what the page holds: it changes nothing.
  const held = state[brandId]?.n
  if (held != null && n < held) return
  set(brandId, { guide: got.guide, n, by: latest?.by, at: latest?.createdAt })
}

/** The guide as a save sends it: every text trimmed, blank parts left out (as the pack does). */
export function cleaned(g: ReviewGuide): ReviewGuide {
  return {
    tone: g.tone.trim(),
    pairs: g.pairs
      .map((p) => ({ adopt: p.adopt.trim(), avoid: p.avoid.trim() }))
      .filter((p) => p.adopt || p.avoid),
    email: g.email.trim(),
    emails: g.emails
      .map((e) => ({ label: e.label.trim(), email: e.email.trim(), location: e.location }))
      .filter((e) => e.email),
    cases: g.cases
      .map((c) => ({ ...c, label: c.label.trim(), when: c.when.trim(), text: c.text.trim() }))
      .filter((c) => c.text),
  }
}

/** True for an email the pack takes: empty, or one address. */
export const emailOk = (email: string) =>
  email.trim() === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

/** Why a guide cannot be saved, in one line; null when it can. */
export function problemOf(g: ReviewGuide): string | null {
  if (g.pairs.length > 30) return 'A guide keeps at most 30 pairs.'
  if (g.emails.length > 20) return 'A guide keeps at most 20 outlet emails.'
  if (g.cases.length > 60) return 'A guide keeps at most 60 templates.'
  if (!emailOk(g.email)) return 'The default email is not an email address.'
  const bad = g.emails.find((e) => !emailOk(e.email))
  if (bad) return `${bad.label || 'An outlet'}’s email is not an email address.`
  // A row the person named is not left out without a word.
  const noEmail = g.emails.find((e) => e.label.trim() && !e.email.trim())
  if (noEmail) return `${noEmail.label.trim()} needs its email.`
  if (g.cases.some((c) => c.text.trim() && !c.label.trim())) return 'Each template needs a name.'
  const noWords = g.cases.find((c) => c.label.trim() && !c.text.trim())
  if (noWords) return `${noWords.label.trim()} needs its words.`
  return null
}

/**
 * Saves the guide as a new version, on top of version `base`: the one the edit opened on (a save
 * on top of a newer one is refused). Answers true when it is saved.
 */
export async function saveGuide(
  brandId: string,
  guide: ReviewGuide,
  base: number | null,
): Promise<boolean> {
  const problem = problemOf(guide)
  if (problem) {
    report(problem)
    return false
  }
  const next = cleaned(guide)
  const before = state[brandId] ?? EMPTY
  if (remote && base === null) {
    // The version this edit builds on is not read yet: a save now could be refused as stale.
    report('The review replies are still loading. Try again in a moment.')
    loadGuide(brandId).catch(() => undefined)
    return false
  }
  if (!remote) {
    if (base !== before.n) {
      report('Someone saved the review replies since you opened them.')
      return false
    }
    set(brandId, { guide: next, n: (before.n ?? 0) + 1, by: 'You', at: undefined })
    return true
  }
  try {
    const got = await request<{
      guide: ReviewGuide
      version: { n: number; by: string; createdAt: string }
    }>('PUT', `/brands/${encodeURIComponent(brandId)}/kit/review-guide`, {
      guide: next,
      base,
    })
    set(brandId, {
      guide: got.guide,
      n: got.version.n,
      by: got.version.by,
      at: got.version.createdAt,
    })
    return true
  } catch (err) {
    report(
      err instanceof Error && err.message ? sentence(err.message) : 'The replies did not save.',
    )
    // Someone saved meanwhile: the page shows theirs.
    loadGuide(brandId).catch(() => undefined)
    return false
  }
}

function sentence(text: string) {
  const capital = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

// ── Pieces of a guide ────────────────────────────────────────────────────────────────────────

/** A template's length, at most, as the pack takes it. */
export const MAX_TEMPLATE = 1000

export const SENTIMENTS: Array<{ value: Sentiment; label: string }> = [
  { value: 'positive', label: 'Positive' },
  { value: 'mixed', label: 'Mixed' },
  { value: 'negative', label: 'Negative' },
]

export const BLANK_GUIDE: ReviewGuide = { tone: '', pairs: [], email: '', emails: [], cases: [] }

/** A new, empty template of a sentiment, with an id no other template of the guide has. */
export function newCase(guide: ReviewGuide, sentiment: Sentiment): ReplyCase {
  let i = guide.cases.length + 1
  while (guide.cases.some((c) => c.id === `template-${i}`)) i++
  return {
    id: `template-${i}`,
    sentiment,
    label: '',
    when: '',
    noText: false,
    minStars: 1,
    maxStars: 5,
    text: '',
  }
}

/** When a template applies, in a few words: its own hint, else the rating it takes with no words. */
export function whenOf(c: ReplyCase): string {
  if (c.when) return c.when
  if (!c.noText) return ''
  return c.minStars === c.maxStars
    ? `No written review; ${c.minStars} ${c.minStars === 1 ? 'star' : 'stars'}`
    : `No written review; ${c.minStars}–${c.maxStars} stars`
}

/** For tests. */
export function resetGuides() {
  state = initial()
  changed()
}
