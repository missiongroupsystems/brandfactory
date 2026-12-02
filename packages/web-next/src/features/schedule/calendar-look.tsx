'use client'

import * as React from 'react'

import { PlatformLogo } from '@/components/platform-logos'
import type { CalendarEvent } from '@/data/demo'

/**
 * How the calendar tells its three sources apart: Mission Events, the team's own events and
 * Google Calendar. City events, holidays and shoots keep their colours. Three looks are up for the
 * owner to pick, behind `?look=a|b|c`; one ships and the others go.
 *
 * - A, colour by source: Mission rose, the team's green, Google white with a thin line; a legend.
 * - B, edge and mark: every source chip quiet, a coloured left edge, and a small mark (M, G).
 * - C, Google's own colours: Mission solid rose, the team's green, each Google event in a tint of
 *   its Google calendar's colour with Google's G before it; a legend.
 */
export type Look = 'a' | 'b' | 'c'
export type Source = 'mission' | 'team' | 'google'

const LOOKS: Look[] = ['a', 'b', 'c']

let look: Look | null = null

/** The look the address names, read once; A without one. */
export function calendarLook(): Look {
  if (look) return look
  if (typeof window === 'undefined') return 'a'
  const asked = new URLSearchParams(window.location.search).get('look') as Look | null
  look = asked && LOOKS.includes(asked) ? asked : 'a'
  return look
}

const never = () => () => undefined

/** The look, as a hook: the server's first render is A, then the address's. */
export const useCalendarLook = (): Look =>
  React.useSyncExternalStore(never, calendarLook, () => 'a')

/** For tests. */
export const setCalendarLook = (next: Look | null) => {
  look = next
}

/** Which source an event comes from, or null for a city event, a holiday or a shoot. */
export function sourceOf(e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId'>): Source | null {
  if (e.layer === 'google') return 'google'
  if (e.eventId) return 'mission'
  if (e.layer === 'ours') return 'team'
  return null
}

export const SOURCE_NAME: Record<Source, string> = {
  mission: 'Mission Events',
  team: 'Our events',
  google: 'Google Calendar',
}

/** The edge colour of a source: its strongest colour, for a bar or a dot. */
export function edgeOf(source: Source, colour: string | undefined, l: Look = calendarLook()) {
  if (source === 'mission') return 'var(--src-mission-edge)'
  if (source === 'team') return 'var(--layer-ours-ink)'
  return l === 'c' && colour ? colour : 'var(--src-google-edge)'
}

/** The chip's colours for an event of a source, in a look. */
export function chipStyle(
  e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId' | 'colour'>,
  l: Look = calendarLook(),
): React.CSSProperties {
  const source = sourceOf(e)
  if (!source) {
    return { background: `var(--layer-${e.layer})`, color: `var(--layer-${e.layer}-ink)` }
  }
  if (l === 'b') {
    return {
      background: 'var(--surface)',
      color: 'var(--ink-2)',
      boxShadow: `inset 2px 0 0 ${edgeOf(source, e.colour, l)}`,
    }
  }
  if (source === 'team') {
    return { background: 'var(--layer-ours)', color: 'var(--layer-ours-ink)' }
  }
  if (source === 'mission') {
    return l === 'c'
      ? { background: 'var(--src-mission-solid)', color: 'var(--page)' }
      : { background: 'var(--src-mission)', color: 'var(--src-mission-ink)' }
  }
  if (l === 'c') {
    const c = e.colour ?? 'var(--src-google-edge)'
    return {
      background: `color-mix(in srgb, ${c} 16%, var(--page))`,
      color: `color-mix(in srgb, ${c} 55%, var(--ink))`,
      boxShadow: `inset 2px 0 0 ${c}`,
    }
  }
  return {
    background: 'var(--page)',
    color: 'var(--ink-2)',
    boxShadow: 'inset 0 0 0 1px var(--line-strong)',
  }
}

/** The mark before an event's name: Mission's M and Google's G in B, Google's G in C. */
export function SourceMark({
  e,
  size = 9,
}: {
  e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId'>
  size?: number
}) {
  const source = sourceOf(e)
  const l = useCalendarLook()
  // B marks Mission and Google; C marks Google, whose own colours could be any source's.
  if (!source || source === 'team' || l === 'a' || (l === 'c' && source !== 'google')) return null
  if (source === 'google') {
    return (
      <span aria-hidden="true" className="flex shrink-0">
        <PlatformLogo platform="google" size={size} />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-[3px] bg-(--src-mission-edge) font-semibold text-page"
      style={{ width: size + 3, height: size + 3, fontSize: size - 1, lineHeight: 1 }}
    >
      M
    </span>
  )
}

/**
 * The key to the colours, in looks A and C: one dot and name per source the calendar shows. B's
 * marks say it on each event.
 */
export function SourceLegend({
  sources,
  className = '',
}: {
  sources: Source[]
  className?: string
}) {
  const l = useCalendarLook()
  if (l === 'b' || sources.length < 2) return null
  return (
    <ul
      aria-label="Event colours"
      className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${className}`}
    >
      {sources.map((s) => (
        <li key={s} className="flex items-center gap-1.5 text-[11.5px] text-ink-3">
          <span
            aria-hidden="true"
            className="size-2 rounded-full"
            style={
              s === 'google' && l === 'a'
                ? { boxShadow: 'inset 0 0 0 1.5px var(--ink-4)' }
                : { background: edgeOf(s, undefined, l) }
            }
          />
          {SOURCE_NAME[s]}
        </li>
      ))}
    </ul>
  )
}

/** The sources a run of weeks shows, in the legend's order. */
export function sourcesIn(events: CalendarEvent[]): Source[] {
  const seen = new Set(events.map(sourceOf))
  return (['mission', 'team', 'google'] as const).filter((s) => seen.has(s))
}
