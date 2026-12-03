'use client'

import Link from 'next/link'
import type * as React from 'react'

import type { CalendarEvent } from '@/data/demo'

import { chipStyle, SourceMark, sourceOf, useCalendarLook } from './calendar-look'
import { openDetail } from './calendar-sources'
import { useBrand } from './posts-store'
import { openTeamEvent } from './team-events'

/**
 * A calendar event in its source's colours (`calendar-look.tsx`). A shoot's event is a link to its
 * call sheet, the team's own event opens in its editor, and a Mission or Google event opens its
 * detail; a city event or a holiday is a label.
 */
export function EventChip({
  event,
  className,
  style,
  markSize = 14,
  children,
}: {
  event: CalendarEvent
  className: string
  style?: React.CSSProperties
  /** The source mark's size: smaller in the week grid's thin lanes. */
  markSize?: number
  children: React.ReactNode
}) {
  const brandId = useBrand().brand.id
  const look = useCalendarLook()
  const colours = { ...chipStyle(event, look), ...style }
  const mark = <SourceMark source={sourceOf(event)} size={markSize} />
  const detail = event.eventId
    ? { kind: 'mission' as const, id: event.eventId }
    : event.googleId
      ? { kind: 'google' as const, id: event.googleId }
      : null
  if (event.teamId || detail) {
    const teamId = event.teamId
    return (
      <button
        type="button"
        title={event.text}
        aria-label={teamId ? `Edit ${event.text}` : `${event.text}, details`}
        onClick={() =>
          teamId ? openTeamEvent({ brandId, id: teamId }) : openDetail({ brandId, ...detail! })
        }
        className={`${className} cursor-pointer gap-1.5 text-left transition-[filter] hover:brightness-95`}
        style={colours}
      >
        {mark}
        {children}
      </button>
    )
  }
  if (!event.shootId) {
    return (
      <span title={event.text} className={`${className} gap-1.5`} style={colours}>
        {mark}
        {children}
      </span>
    )
  }
  return (
    <Link
      href={`/shoot/${event.shootId}`}
      title={event.text}
      aria-label={event.text}
      className={`${className} transition-[filter] hover:brightness-95`}
      style={colours}
    >
      {children}
    </Link>
  )
}
