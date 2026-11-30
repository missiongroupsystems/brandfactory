'use client'

import * as React from 'react'

import { BRAND_CONTENT } from '@/data/brands'
import type { CalendarEvent, Week } from '@/data/demo'
import { newId, onState, push, remote, request } from '@/lib/remote'

/**
 * The team's own events ("Our events"), which anyone on the brand adds, edits and removes on the
 * calendar. In memory and outside React, like the shoots: the server's, brand by brand, on the
 * core (`brand.state`'s `teamEvents`); the demo's own events in the static demo. The events from
 * Mission Events sit on the same row but are not the team's: they open nothing.
 */
export interface TeamEvent {
  id: string
  name: string
  /** The first and the last day, `YYYY-MM-DD`, in the brand's zone. */
  day: string
  lastDay: string
  /** "HH:MM", or null for an all-day event. */
  start: string | null
  end: string | null
}

export type TeamEventFields = Omit<TeamEvent, 'id'>

type State = Record<string, TeamEvent[]>

/** The demo's "Our events", each made a team event on the days its week shows it. */
function demoEvents(): State {
  return Object.fromEntries(
    BRAND_CONTENT.map((c) => [
      c.brand.id,
      c.weeks.flatMap((w, wi) =>
        w.events
          .filter((e) => e.layer === 'ours')
          .map((e, i): TeamEvent => {
            const first = w.days[e.col - 1]!.date
            const last = w.days[Math.min(e.col - 1 + e.span - 1, 6)]!.date
            return {
              id: `demo-${c.brand.id}-${wi}-${i}`,
              name: e.text,
              day: first,
              lastDay: last,
              start: null,
              end: null,
            }
          }),
      ),
    ]),
  )
}

let state: State = remote ? {} : demoEvents()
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

const sorted = (events: TeamEvent[]) =>
  [...events].sort(
    (a, b) =>
      a.day.localeCompare(b.day) ||
      (a.start ?? '').localeCompare(b.start ?? '') ||
      a.id.localeCompare(b.id),
  )

onState((brandId, s) => {
  const events = Array.isArray(s.teamEvents) ? (s.teamEvents as TeamEvent[]) : []
  set({ ...state, [brandId]: sorted(events) })
})

const NONE: TeamEvent[] = []

/** A brand's own events, by day. */
export function useTeamEvents(brandId: string): TeamEvent[] {
  return React.useSyncExternalStore(
    subscribe,
    () => state[brandId] ?? NONE,
    () => state[brandId] ?? NONE,
  )
}

/** Every brand's own events, by brand. */
export function useAllTeamEvents(): State {
  return React.useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )
}

const send = (brandId: string, method: string, path: string, body?: unknown) =>
  push(brandId, () => request(method, `/brands/${brandId}/events${path}`, body))

/** Adds an event and answers its id. */
export function addTeamEvent(brandId: string, fields: TeamEventFields): string {
  const id = newId()
  set({ ...state, [brandId]: sorted([...(state[brandId] ?? []), { ...fields, id }]) })
  send(brandId, 'POST', '', {
    id,
    name: fields.name,
    day: fields.day,
    ...(fields.lastDay !== fields.day && { lastDay: fields.lastDay }),
    ...(fields.start && { start: fields.start }),
    ...(fields.start && fields.end && { end: fields.end }),
  })
  return id
}

/** Changes an event; only what differs goes to the server. */
export function editTeamEvent(brandId: string, id: string, given: TeamEventFields) {
  const before = (state[brandId] ?? []).find((e) => e.id === id)
  if (!before) return
  // As the server keeps it: no end without a start.
  const fields = { ...given, end: given.start ? given.end : null }
  const changed = (Object.keys(fields) as Array<keyof TeamEventFields>).filter(
    (k) => fields[k] !== before[k],
  )
  if (changed.length === 0) return
  set({
    ...state,
    [brandId]: sorted((state[brandId] ?? []).map((e) => (e.id === id ? { ...fields, id } : e))),
  })
  // The days go together, so a new first day never moves the last day on the server.
  const days = changed.includes('day') || changed.includes('lastDay')
  send(brandId, 'PATCH', `/${id}`, {
    ...(changed.includes('name') && { name: fields.name }),
    ...(days && { day: fields.day, lastDay: fields.lastDay }),
    ...((changed.includes('start') || changed.includes('end')) && {
      start: fields.start,
      end: fields.start ? fields.end : null,
    }),
  })
}

export function dropTeamEvent(brandId: string, id: string) {
  set({ ...state, [brandId]: (state[brandId] ?? []).filter((e) => e.id !== id) })
  send(brandId, 'DELETE', `/${id}`)
}

/** "Wine night · 19:00": the name, and the start time when it has one. */
export const teamEventText = (e: TeamEvent) => (e.start ? `${e.name} · ${e.start}` : e.name)

/**
 * The weeks with the team's own events on the "Our events" row, each cut to its week: an event
 * over Sunday night shows in both weeks. The demo's events of the row give way to them (they are
 * the same events, made editable); the events from Mission Events stay.
 */
export function withTeamEvents(weeks: Week[], events: TeamEvent[]): Week[] {
  return weeks.map((week) => {
    const days = week.days.filter((d) => !d.outside)
    const own = events.flatMap((e): CalendarEvent[] => {
      const cols = week.days
        .map((d, i) => (!d.outside && d.date >= e.day && d.date <= e.lastDay ? i : -1))
        .filter((i) => i >= 0)
      if (cols.length === 0 || days.length === 0) return []
      return [
        {
          layer: 'ours',
          text: teamEventText(e),
          col: cols[0]! + 1,
          span: cols.at(-1)! - cols[0]! + 1,
          teamId: e.id,
        },
      ]
    })
    const kept = week.events.filter((e) => e.layer !== 'ours' || e.eventId)
    return { ...week, events: [...kept, ...own] }
  })
}

// ── The editor ──────────────────────────────────────────────────────────────────────────────

/** The event open in the editor: one being made (on a day), or one of a brand's to change. */
export type Editing = {
  brandId: string
  id?: string
  date?: string
  /** What takes the focus back once the editor closes, when what opened it is gone. */
  returnTo?: HTMLElement | null
} | null

let editing: Editing = null
const editors = new Set<() => void>()

export function openTeamEvent(next: Editing) {
  editing = next
  editors.forEach((l) => l())
}

export function useEditing(): Editing {
  return React.useSyncExternalStore(
    (l) => {
      editors.add(l)
      return () => {
        editors.delete(l)
      }
    },
    () => editing,
    () => null,
  )
}
