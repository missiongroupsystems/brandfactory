'use client'

import Link from 'next/link'
import type * as React from 'react'

import type { CalendarEvent } from '@/data/demo'

import { chipStyle, SourceMark, sourceOf, sourceTitle } from './calendar-look'
import { openDetail, useSources } from './calendar-sources'
import { useBrand } from './posts-store'
import { openTeamEvent } from './team-events'

/**
 * A calendar event in its source's colours (`calendar-look.tsx`). A shoot, a Mission
 * event and a Google event open their detail (a shoot's is a link too, so a new tab opens its call
 * sheet), and the team's own event opens in its editor; a city event or a holiday is a label.
 */
export function EventChip({
  event,
  className,
  style,
  markSize = 16,
  children,
}: {
  event: CalendarEvent
  className: string
  style?: React.CSSProperties
  /** The source mark's size: 12 in the week grid's thin lanes, 16 elsewhere. */
  markSize?: number
  children: React.ReactNode
}) {
  const { brand } = useBrand()
  const brandId = brand.id
  const { calendars } = useSources(brandId)
  const colours = { ...chipStyle(event), ...style }
  const mark = <SourceMark source={sourceOf(event)} brandId={brandId} size={markSize} />
  // A Google event's key is `calendar/id`; a calendar's id holds no slash.
  const calendar = event.googleId
    ? calendars.find((c) => c.id === event.googleId!.split('/')[0])?.name
    : undefined
  const title = sourceTitle(event, brand.name, calendar)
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
        title={title}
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
      <span title={title} className={`${className} gap-1.5`} style={colours}>
        {mark}
        {children}
      </span>
    )
  }
  return (
    <Link
      href={`/shoot/${event.shootId}`}
      title={title}
      aria-label={event.text}
      aria-haspopup="dialog"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
        e.preventDefault()
        openDetail({ brandId, kind: 'shoot', id: event.shootId! })
      }}
      className={`${className} transition-[filter] hover:brightness-95`}
      style={colours}
    >
      {children}
    </Link>
  )
}
