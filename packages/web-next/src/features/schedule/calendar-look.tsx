'use client'

import type * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { PlatformLogo } from '@/components/platform-logos'
import type { CalendarEvent } from '@/data/demo'

/**
 * How the calendar tells its three sources apart (the owner's pick, B2): every source's chip is
 * white with a hairline, and a mark leads its name. Mission Events: a rose tile with an M (Mission
 * Events has no logo of its own). The team's own events: the brand's logo, as in the brand
 * switcher. Google Calendar: Google's G. City events, holidays and shoots keep their colours.
 */
export type Source = 'mission' | 'team' | 'google'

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

/** The chip's colours: a source's chip is white with a hairline; a layer keeps its colours. */
export function chipStyle(
  e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId'>,
): React.CSSProperties {
  if (!sourceOf(e)) {
    return { background: `var(--layer-${e.layer})`, color: `var(--layer-${e.layer}-ink)` }
  }
  return {
    background: 'var(--page)',
    color: 'var(--ink)',
    boxShadow: 'inset 0 0 0 1px var(--line-strong)',
  }
}

/**
 * The mark before an event's name, `size` px square: 12 in the week grid, 14 to 16 elsewhere. The
 * team's mark is its brand's logo, so it needs the brand.
 */
export function SourceMark({
  source,
  brandId,
  size = 16,
}: {
  source: Source | null
  brandId?: string
  size?: number
}) {
  if (!source) return null
  if (source === 'team') {
    return brandId ? <BrandMark brandId={brandId} size={size} /> : null
  }
  if (source === 'google') {
    return (
      <span aria-hidden="true" className="flex shrink-0 text-(--src-google)">
        <PlatformLogo platform="google" size={size} />
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center bg-(--src-mission) font-semibold text-page"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.26),
        fontSize: Math.round(size * 0.62),
        lineHeight: 1,
      }}
    >
      M
    </span>
  )
}

/**
 * The hover text of an event's chip: its name, then where it comes from ("Mission Events",
 * "Google Calendar · Team", or the brand's name).
 */
export function sourceTitle(
  e: Pick<CalendarEvent, 'layer' | 'eventId' | 'teamId' | 'googleId' | 'text'>,
  brandName: string,
  calendarName?: string,
): string {
  const source = sourceOf(e)
  if (!source) return e.text
  const from =
    source === 'team'
      ? brandName
      : source === 'google' && calendarName
        ? `${SOURCE_NAME.google} · ${calendarName}`
        : SOURCE_NAME[source]
  return `${e.text}\n${from}`
}

/**
 * The key to the marks, when the calendar shows two sources or more: each source's mark and name.
 * The team's entry shows the brand's logo and name, or "Our events" with up to three brands' logos
 * on All brands.
 */
export function SourceLegend({
  sources,
  brandIds,
  brandName,
  className = '',
}: {
  sources: Source[]
  /** The brands shown: one, or every brand on All brands. */
  brandIds: string[]
  /** The one brand's name; none on All brands. */
  brandName?: string
  className?: string
}) {
  if (sources.length < 2) return null
  return (
    <ul
      aria-label="Event sources"
      className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 ${className}`}
    >
      {sources.map((s) => (
        <li key={s} className="flex items-center gap-1.5 text-[12.5px] text-ink-3">
          {s === 'team' && brandIds.length > 1 ? (
            <span aria-hidden="true" className="flex">
              {brandIds.slice(0, 3).map((id, i) => (
                <span
                  key={id}
                  className="rounded-full shadow-[0_0_0_1.5px_var(--page)]"
                  style={{ marginLeft: i ? -5 : 0, zIndex: 3 - i }}
                >
                  <BrandMark brandId={id} size={14} />
                </span>
              ))}
            </span>
          ) : (
            <SourceMark source={s} brandId={brandIds[0]} size={14} />
          )}
          {s === 'team' && brandName ? brandName : SOURCE_NAME[s]}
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
