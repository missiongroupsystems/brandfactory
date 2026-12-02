'use client'

import * as React from 'react'

import { DEMO_CALENDAR_SOURCES, type DemoCalendar } from '@/data/calendar-sources'
import type { CalendarEvent, Week } from '@/data/demo'
import { addDays, weekdayOf } from '@/lib/dates'
import { onState, remote } from '@/lib/remote'

import { dedupe, type GoogleEvent, type MissionEvent } from './calendar-dedupe'
import { ourEvents } from './remote-calendar'

/**
 * The calendar's events from outside Brand Base, per brand: the company's Mission events and the
 * brand's Google Calendar events, with the Google account and the calendars it reads. In memory
 * and outside React, like the team's events: on the core from each brand's state (`events`,
 * `googleEvents`, `googleCalendar`); the demo's own in the static demo. `withSources` puts them on
 * the weeks, each real event once (`calendar-dedupe.ts`).
 */
export type GoogleCalendarInfo = DemoCalendar & { syncedAt?: string | null; error?: string | null }

export interface Sources {
  mission: MissionEvent[]
  google: GoogleEvent[]
  account: { name: string } | null
  calendars: GoogleCalendarInfo[]
}

type State = Record<string, Sources>

const EMPTY: Sources = { mission: [], google: [], account: null, calendars: [] }

let state: State = remote ? {} : { ...DEMO_CALENDAR_SOURCES }
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function set(next: State) {
  state = next
  listeners.forEach((l) => l())
}

const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : [])

onState((brandId, s) => {
  const cal = s.googleCalendar as { name: string; calendars: GoogleCalendarInfo[] } | null
  set({
    ...state,
    [brandId]: {
      mission: list<MissionEvent>(s.events).map((e) => ({
        ...e,
        allDay: e.allDay === true,
        time: e.time ?? null,
      })),
      google: list<GoogleEvent>(s.googleEvents),
      account: cal ? { name: cal.name } : null,
      calendars: cal ? list<GoogleCalendarInfo>(cal.calendars) : [],
    },
  })
})

/** A brand's sources. */
export function useSources(brandId: string): Sources {
  return React.useSyncExternalStore(
    subscribe,
    () => state[brandId] ?? EMPTY,
    () => state[brandId] ?? EMPTY,
  )
}

/** Every brand's sources, by brand. */
export function useAllSources(): State {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
}

export const sourcesOf = (brandId: string): Sources => state[brandId] ?? EMPTY

/** Changes a brand's Google account and calendars (Connections, after a pick or Disconnect). */
export function setGoogleCalendar(
  brandId: string,
  account: Sources['account'],
  calendars: GoogleCalendarInfo[],
) {
  const was = state[brandId] ?? EMPTY
  const kept = new Set(calendars.map((c) => c.id))
  set({
    ...state,
    [brandId]: {
      ...was,
      account,
      calendars,
      // A calendar no longer read takes its events with it.
      google: account ? was.google.filter((g) => kept.has(g.calendar)) : [],
    },
  })
}

/** For tests. */
export function resetSources(next: State = remote ? {} : { ...DEMO_CALENDAR_SOURCES }) {
  set(next)
}

/** "Wine dinner · 19:00": the title, and the start time when it has one. */
export const googleText = (g: GoogleEvent) => (g.time ? `${g.title} · ${g.time}` : g.title)

/** A Google event's key on the calendar: its calendar and Google's id. */
export const googleKey = (g: Pick<GoogleEvent, 'calendar' | 'id'>) => `${g.calendar}/${g.id}`

/** The Google event a calendar event stands for, or the Mission event. */
export const googleOf = (s: Sources, key: string) => s.google.find((g) => googleKey(g) === key)
export const missionOf = (s: Sources, id: string) => s.mission.find((m) => m.id === id)

/**
 * The weeks with a brand's Mission events on the "Our events" row and its Google events on their
 * own, each cut to its week. A Mission event that a Google event copies is marked `alsoGoogle`;
 * the copy does not show, unless the Mission events are filtered out (`missionShown`). The weeks' own Mission and Google events give way to these.
 */
export function withSources(weeks: Week[], sources: Sources, missionShown = true): Week[] {
  // With "Our events" filtered out, a Mission event's Google copy is the one left to show it.
  const mission = missionShown ? sources.mission : []
  const { google, alsoInGoogle } = dedupe(mission, sources.google)
  const colours = new Map(sources.calendars.map((c) => [c.id, c.colour]))
  return weeks.map((week) => {
    const monday = week.days[0]!.date
    const sunday = addDays(monday, 6)
    const missions = ourEvents(mission, monday).map((e) =>
      e.eventId && alsoInGoogle.has(e.eventId) ? { ...e, alsoGoogle: true } : e,
    )
    const own = google
      .filter((g) => g.day <= sunday && g.lastDay >= monday)
      .map((g): CalendarEvent => {
        const first = g.day < monday ? monday : g.day
        const last = g.lastDay > sunday ? sunday : g.lastDay
        const colour = colours.get(g.calendar)
        return {
          layer: 'google',
          text: googleText(g),
          col: weekdayOf(first) + 1,
          span: weekdayOf(last) - weekdayOf(first) + 1,
          googleId: googleKey(g),
          ...(colour && { colour }),
        }
      })
    const kept = week.events.filter((e) => !e.eventId && e.layer !== 'google')
    return { ...week, events: [...kept, ...missions, ...own] }
  })
}

// ── The detail ─────────────────────────────────────────────────────────────────────────────

/** The Mission or Google event open in its detail. */
export type Detail = {
  brandId: string
  kind: 'mission' | 'google'
  /** The Mission event's id, or the Google event's key (`googleKey`). */
  id: string
} | null

let detail: Detail = null
const watchers = new Set<() => void>()

export function openDetail(next: Detail) {
  detail = next
  watchers.forEach((l) => l())
}

export function useDetail(): Detail {
  return React.useSyncExternalStore(
    (l) => {
      watchers.add(l)
      return () => {
        watchers.delete(l)
      }
    },
    () => detail,
    () => null,
  )
}
