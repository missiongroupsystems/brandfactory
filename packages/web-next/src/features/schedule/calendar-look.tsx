'use client'

import * as React from 'react'

import { PlatformLogo } from '@/components/platform-logos'
import type { CalendarEvent } from '@/data/demo'

/**
 * How the calendar tells its three sources apart: Mission Events (rose, an M), the team's own
 * events (green) and Google Calendar (blue, Google's G). City events, holidays and shoots keep
 * their colours. The owner picked look B (a quiet chip and a mark); three refinements of it are up
 * for the owner to pick, behind `?look=b1|b2|b3`; one ships and the others go.
 *
 * - B1, tint: each chip a flat, light tint of its source's colour, the mark in that colour.
 * - B2, dot: a white chip with a hairline, a dot in the source's colour (the M or the G instead).
 * - B3, tile: a neutral chip led by a small tile in the source's colour, holding M, G or nothing.
 */
export type Look = 'b1' | 'b2' | 'b3'
export type Source = 'mission' | 'team' | 'google'

const LOOKS: Look[] = ['b1', 'b2', 'b3']
const FIRST: Look = 'b1'

let look: Look | null = null

/** The look the address names, read once; B1 without one. */
export function calendarLook(): Look {
  if (look) return look
  if (typeof window === 'undefined') return FIRST
  const asked = new URLSearchParams(window.location.search).get('look') as Look | null
  look = asked && LOOKS.includes(asked) ? asked : FIRST
  return look
}

const never = () => () => undefined

/** The look, as a hook: the server's first render is B1, then the address's. */
export const useCalendarLook = (): Look =>
  React.useSyncExternalStore(never, calendarLook, () => FIRST)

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

/** Each source's one colour. */
export const SOURCE_COLOUR: Record<Source, string> = {
  mission: 'var(--src-mission)',
  team: 'var(--src-team)',
  google: 'var(--src-google)',
}

/** The chip's colours for an event of a source, in a look. */
export function chipStyle(
  e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId'>,
  l: Look = calendarLook(),
): React.CSSProperties {
  const source = sourceOf(e)
  if (!source) {
    return { background: `var(--layer-${e.layer})`, color: `var(--layer-${e.layer}-ink)` }
  }
  if (l === 'b1') {
    return {
      background: `color-mix(in srgb, ${SOURCE_COLOUR[source]} 8%, var(--page))`,
      color: 'var(--ink)',
    }
  }
  if (l === 'b2') {
    return {
      background: 'var(--page)',
      color: 'var(--ink)',
      boxShadow: 'inset 0 0 0 1px var(--line-strong)',
    }
  }
  return { background: 'var(--surface)', color: 'var(--ink)' }
}

/**
 * The mark before an event's name. `alone` is a mark with no chip around it (a list row, the
 * detail): there the team's mark is an empty green tile, as a dot would read as a post's stage.
 */
export function SourceMark({
  source,
  size = 14,
  alone = false,
}: {
  source: Source | null
  size?: number
  alone?: boolean
}) {
  const l = useCalendarLook()
  if (!source) return null
  const colour = SOURCE_COLOUR[source]
  if (l === 'b3') {
    return (
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center text-page"
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.28),
          background: colour,
        }}
      >
        {source === 'mission' && <Letter size={size} />}
        {source === 'google' && <PlatformLogo platform="google" size={Math.round(size * 0.58)} />}
      </span>
    )
  }
  const tile = Math.round(size * 0.82)
  if (source === 'team') {
    if (alone) {
      return (
        <span
          aria-hidden="true"
          className="shrink-0"
          style={{
            width: tile,
            height: tile,
            borderRadius: Math.round(tile * 0.26),
            background: colour,
          }}
        />
      )
    }
    if (l === 'b1') return null
    return (
      <span aria-hidden="true" className="flex shrink-0 items-center justify-center">
        <span className="size-1.5 rounded-full" style={{ background: colour }} />
      </span>
    )
  }
  if (source === 'google') {
    return (
      <span aria-hidden="true" className="flex shrink-0" style={{ color: colour }}>
        <PlatformLogo platform="google" size={Math.round(size * 0.72)} />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center text-page"
      style={{
        width: tile,
        height: tile,
        borderRadius: Math.round(tile * 0.26),
        background: colour,
      }}
    >
      <Letter size={tile} />
    </span>
  )
}

/** Mission's M, white, sized to its tile. */
function Letter({ size }: { size: number }) {
  return (
    <span
      className="font-semibold"
      style={{ fontSize: Math.round(size * 0.64), lineHeight: 1, letterSpacing: '-0.02em' }}
    >
      M
    </span>
  )
}

/** The key to the marks: each source's mark and name, quiet, when the calendar shows two or more. */
export function SourceLegend({
  sources,
  className = '',
}: {
  sources: Source[]
  className?: string
}) {
  const l = useCalendarLook()
  if (sources.length < 2) return null
  return (
    <ul
      aria-label="Event sources"
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}
    >
      {sources.map((s) => (
        <li key={s} className="flex items-center gap-1.5 text-[11px] text-ink-4">
          {/* B2's chips mark the team with a dot; B1's chips have none, so its key shows a tile. */}
          <SourceMark source={s} size={12} alone={l === 'b1'} />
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
