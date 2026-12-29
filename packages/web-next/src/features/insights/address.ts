/**
 * What the Insights page's address keeps: the period, what it is compared with, the channel, and
 * which of posts, reels and stories, so a reload or a shared link shows the same page. No `'use client'`.
 */
import { CHANNELS, FEED, showsIn, type Channel, type Show } from './model'
import { STEPS, isDay, type By, type Span, type Versus } from './periods'

export interface InsightsView {
  by: By
  /** A day in the period; today's where there is none. */
  at?: string
  /** The dates a person chose, for `custom`. */
  span?: Span
  versus: Versus
  on?: Channel
  /** Never empty. */
  show: Show[]
}

export const DEFAULT_VIEW: InsightsView = { by: 'month', versus: 'year', show: FEED }

/** "2026-01-01..2026-08-31" */
function spanIn(s: string | null): Span | undefined {
  const [from, to] = (s ?? '').split('..')
  return isDay(from) && isDay(to) && from <= to ? { from, to } : undefined
}
const spanOut = (s: Span) => `${s.from}..${s.to}`

export function viewIn(q: URLSearchParams): InsightsView {
  const span = spanIn(q.get('dates'))
  const at = q.get('at')
  return {
    by: span ? 'custom' : (STEPS.find((s) => s.value === q.get('by'))?.value ?? DEFAULT_VIEW.by),
    at: !span && isDay(at) ? at : undefined,
    span,
    versus: q.get('with') === 'none' ? 'none' : (spanIn(q.get('with')) ?? DEFAULT_VIEW.versus),
    on: CHANNELS.find((c) => c === q.get('on')),
    show: showsIn(q.get('show')),
  }
}

/** The address of a view; what is the default is left out. `keep` holds what else it had. */
export function insightsUrl(v: InsightsView, keep = new URLSearchParams()): string {
  const q = new URLSearchParams(keep)
  for (const k of ['by', 'at', 'dates', 'with', 'on', 'show', 'period', 'from', 'to']) q.delete(k)
  if (v.by === 'custom' && v.span) q.set('dates', spanOut(v.span))
  else {
    if (v.by !== DEFAULT_VIEW.by && v.by !== 'custom') q.set('by', v.by)
    if (v.at) q.set('at', v.at)
  }
  if (v.versus !== 'year') q.set('with', v.versus === 'none' ? 'none' : spanOut(v.versus))
  if (v.on) q.set('on', v.on)
  if (v.show.join() !== FEED.join()) q.set('show', v.show.join())
  return q.size ? `/insights?${q}` : '/insights'
}
