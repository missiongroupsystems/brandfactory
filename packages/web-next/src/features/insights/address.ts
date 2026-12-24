/**
 * What the Insights page's address keeps: the period, the channel, and posts or stories, so a
 * reload or a shared link shows the same numbers. No `'use client'`: the route reads it too.
 */
import { CHANNELS, isDay, PERIODS, type Channel, type PeriodId } from './model'

export interface InsightsView {
  period: PeriodId
  /** Only for the period a person set by hand. */
  from?: string
  to?: string
  on?: Channel
  show: 'posts' | 'stories'
}

export const DEFAULT_VIEW: InsightsView = { period: 'month', show: 'posts' }

export function viewIn(q: URLSearchParams): InsightsView {
  const from = q.get('from')
  const to = q.get('to')
  const custom = isDay(from) && isDay(to)
  return {
    period: custom
      ? 'custom'
      : (PERIODS.find((p) => p.id === q.get('period'))?.id ?? DEFAULT_VIEW.period),
    ...(custom && { from, to }),
    on: CHANNELS.find((c) => c === q.get('on')),
    show: q.get('show') === 'stories' ? 'stories' : 'posts',
  }
}

/** The address of a view; what is the default is left out. `keep` holds what else it had. */
export function insightsUrl(v: InsightsView, keep = new URLSearchParams()): string {
  const q = new URLSearchParams(keep)
  for (const k of ['period', 'from', 'to', 'on', 'show']) q.delete(k)
  if (v.period === 'custom' && v.from && v.to) {
    q.set('from', v.from)
    q.set('to', v.to)
  } else if (v.period !== DEFAULT_VIEW.period && v.period !== 'custom') q.set('period', v.period)
  if (v.on) q.set('on', v.on)
  if (v.show === 'stories') q.set('show', 'stories')
  return q.size ? `/insights?${q}` : '/insights'
}
