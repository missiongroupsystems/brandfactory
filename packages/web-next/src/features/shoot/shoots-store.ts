'use client'

import * as React from 'react'

import type { BrandId } from '@/data/brands'
import type { Week } from '@/data/demo'
import {
  OUTLETS,
  REPLY_OF,
  SHOOTS_BY_BRAND,
  USUAL_CREW,
  type CrewMember,
  type Reply,
  type Shoot,
} from '@/data/shoots'

import { clockTime, clockToday, todayDate } from '@/lib/dates'
import {
  demoOf,
  newId,
  onState,
  push,
  quietly,
  remote,
  request,
  sent,
  timezoneOf,
} from '@/lib/remote'

import { freeShootDay, moveStart } from './model'

// The demo's outlets and usual crew, in the static demo only: on the core a brand has none on
// record yet, and one that shares a demo id must not get the demo's people.
const outletOf = (brandId: BrandId) => demoOf(OUTLETS, brandId)?.[0] ?? ''
const usualCrew = (brandId: BrandId): CrewMember[] => demoOf(USUAL_CREW, brandId) ?? []

/**
 * The shoots, in memory and outside React, like the ideas (`ideas-store.ts`): the ideas page
 * plans one, the call sheet edits it, and the calendar and the idea's page show it after the
 * navigation. A reload starts over.
 *
 * An idea is in one shoot at most: joining a shoot takes it out of the one it was in.
 */

/** What each invited person answered, by shoot and name. */
type Replies = Record<string, Record<string, Reply>>

interface State {
  shoots: Record<BrandId, Shoot[]>
  replies: Replies
  /** The brands a Launchpad calendar read in the last day, by id. */
  linked: Record<string, boolean>
  /** The brands a Launchpad calendar ever read, by id. */
  met: Record<string, boolean>
  /** What Launchpad could not do for each brand's shoots, deleted ones included (pack 1.46.0). */
  problems: Record<string, LaunchpadProblem[]>
}

/** What Launchpad could not do for a shoot, as it told Brand Base (`launchpad.problem`). */
export type ProblemKind =
  | 'not_made'
  | 'no_google'
  | 'google_refused'
  | 'guests_off'
  | 'meeting_deleted'
  | 'cancel_stuck'

export interface LaunchpadProblem {
  /** The shoot's id: its row outlives a shoot deleted here. */
  shootId: string
  problem: ProblemKind
  /** The Launchpad person who can mend it, by name. */
  who: string | null
  /** A deleted shoot's title and day, as it had them. */
  title: string | null
  day: string | null
}

function initial(): State {
  // On the core a brand's shoots are the server's; the demo's dated shoots never show there.
  const shoots = remote
    ? (Object.fromEntries(
        Object.keys(SHOOTS_BY_BRAND).map((id) => [id, [] as Shoot[]]),
      ) as State['shoots'])
    : { ...SHOOTS_BY_BRAND }
  return { shoots, replies: {}, linked: {}, met: {}, problems: {} }
}

let state: State = initial()
let serial = 0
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

function update(brandId: BrandId, fn: (shoots: Shoot[]) => Shoot[]) {
  set({ ...state, shoots: { ...state.shoots, [brandId]: fn(state.shoots[brandId]) } })
}

// ── The server ───────────────────────────────────────────────────────────────────────────────

/** Crew ids by shoot, in crew order: the call sheet removes a person by place in the list. */
const crewIds: Record<string, string[]> = {}

const send = (brandId: BrandId, method: string, path: string, body?: unknown) =>
  push(brandId, () => request(method, `/brands/${brandId}/shoots${path}`, body))

/** A crew list with ids for the server, remembered for removal by place. */
function withIds(shootId: string, crew: CrewMember[]) {
  const ids = crew.map(() => newId())
  crewIds[shootId] = ids
  return crew.map((c, i) => ({ id: ids[i]!, name: c.name, role: c.role, email: c.email ?? null }))
}

interface ServerShoot {
  id: string
  title: string
  day: string
  start: string
  end: string
  place: string
  origin: 'planned' | 'manual' | 'lark'
  ideaIds: string[]
  crew: {
    id: string
    name: string
    role: string
    email?: string | null
    invitedAt: string | null
    reply: Reply | null
  }[]
}

/** The guest share page: the shoots the link shows, as the server shows them to a guest. */
export function showShoots(brandId: BrandId, shoots: Shoot[]) {
  set({ ...state, shoots: { ...state.shoots, [brandId]: shoots } })
}

const useState = () =>
  React.useSyncExternalStore(
    subscribe,
    () => state,
    () => state,
  )

/** A brand's shoots, in date order as the seed and the planner add them. */
export function useShoots(brandId: BrandId): Shoot[] {
  return useState().shoots[brandId] ?? NONE
}

/** Every brand's shoots, by brand: the calendar of all brands. */
export function useAllShoots(): Record<string, Shoot[]> {
  return useState().shoots
}

/** A brand made on the core, before its state loads. One list, so a reader's memo holds. */
const NONE: Shoot[] = []

/** Any brand's shoot, for a link that carries only the id. */
export function useShootById(id: string): { brandId: BrandId; shoot: Shoot } | null {
  const { shoots } = useState()
  for (const [brandId, list] of Object.entries(shoots) as Array<[BrandId, Shoot[]]>) {
    const shoot = list.find((s) => s.id === id)
    if (shoot) return { brandId, shoot }
  }
  return null
}

/** The shoot an idea is in, or undefined. */
export const shootOfIdea = (shoots: Shoot[], ideaId: string) =>
  shoots.find((s) => s.ideaIds.includes(ideaId))

export function useShootOf(brandId: BrandId, ideaId: string): Shoot | undefined {
  return shootOfIdea(useShoots(brandId), ideaId)
}

/** How long a Launchpad read keeps a brand linked: the rule `shoot.launchpad_linked`'s day. */
const LINKED_MS = 24 * 60 * 60 * 1000

/**
 * Whether Send invites can go out: a Launchpad calendar read the brand in the last day. The demo
 * has no Launchpad, and its invites go nowhere, so every brand there is linked.
 */
export function useLaunchpadLinked(brandId: BrandId): boolean {
  const linked = useState().linked[brandId]
  return remote ? linked === true : true
}

const NO_REPLIES: Record<string, Reply> = {}
const NO_PROBLEMS: LaunchpadProblem[] = []

/** What Launchpad could not do for the brand's shoots: none in the demo, which has no Launchpad. */
export function useLaunchpadProblems(brandId: BrandId): LaunchpadProblem[] {
  return useState().problems[brandId] ?? NO_PROBLEMS
}

/** What Launchpad could not do for this shoot, or null. */
export function useShootProblem(brandId: BrandId, shootId: string): LaunchpadProblem | null {
  return useLaunchpadProblems(brandId).find((p) => p.shootId === shootId) ?? null
}

/**
 * Puts a problem away once someone has seen to it: gone at once, and Launchpad says it again only
 * if what it cannot do changes.
 */
export function dismissProblem(brandId: BrandId, shootId: string) {
  const list = state.problems[brandId] ?? []
  if (!list.some((p) => p.shootId === shootId)) return
  set({
    ...state,
    problems: { ...state.problems, [brandId]: list.filter((p) => p.shootId !== shootId) },
  })
  if (!remote) return
  // Kept away until the core has it: a load that lands before the delete would bring the row back for a moment.
  const key = `${brandId}/${shootId}`
  putAway.add(key)
  void sent(brandId, () =>
    request('DELETE', `/brands/${brandId}/shoots/${shootId}/launchpad-problem`),
  ).finally(() => putAway.delete(key))
}

/** Problems put away whose delete the core may not have yet, by brand and shoot. */
const putAway = new Set<string>()

/** The answers to a shoot's invite, by name. */
export function useReplies(shootId: string): Record<string, Reply> {
  return useState().replies[shootId] ?? NO_REPLIES
}

/**
 * Shoots planned from ideas in the demo: one exists only for its ideas. A shoot from Lark, or one
 * added by hand on the calendar, stays with none.
 */
const planned = new Set<string>()

/**
 * Whether a shoot left with no ideas goes: one planned from them, with nobody on it but the crew
 * every shoot starts with. Someone added or invited keeps it, as the server does: their meeting
 * must not be called off because an idea moved. The team deletes it on purpose (`dropShoot`).
 */
const emptied = (brandId: BrandId, s: Shoot) =>
  s.ideaIds.length === 0 &&
  planned.has(s.id) &&
  !s.crew.some((c) => c.invited || !usualCrew(brandId).some((u) => u.name === c.name))

/**
 * Takes ideas out of whatever shoot holds them. A planned shoot left with no ideas goes too, so
 * moving an idea to another day does not leave an empty shoot behind; a shoot from Lark stays.
 */
const without = (brandId: BrandId, shoots: Shoot[], ideaIds: string[]) =>
  shoots
    .map((s) =>
      s.ideaIds.some((i) => ideaIds.includes(i))
        ? { ...s, ideaIds: s.ideaIds.filter((i) => !ideaIds.includes(i)) }
        : s,
    )
    .filter((s) => !emptied(brandId, s))

/**
 * A new shoot for ideas picked on the ideas page, at the brand's own room with its usual crew,
 * on the first free day ahead. Returns its id; its call sheet sets the rest.
 */
export function planShoot(
  brandId: BrandId,
  weeks: Week[],
  ideaIds: string[],
  when: { date?: string; start?: string } = {},
): string {
  const id = remote ? newId() : `${brandId}-shoot-${++serial}`
  const shoots = state.shoots[brandId]
  const shoot: Shoot = {
    id,
    title: 'New shoot',
    date: when.date ?? freeShootDay(weeks, shoots),
    ...moveStart({ start: '12:00', end: '17:00' }, when.start ?? '12:00'),
    place: outletOf(brandId),
    crew: usualCrew(brandId),
    ideaIds,
  }
  planned.add(id)
  update(brandId, (list) => [...without(brandId, list, ideaIds), shoot])
  send(brandId, 'POST', '', {
    id,
    title: shoot.title,
    origin: 'planned',
    day: shoot.date,
    start: shoot.start,
    end: shoot.end,
    place: shoot.place,
    ideaIds,
    crew: withIds(id, shoot.crew),
  })
  return id
}

/**
 * A shoot added by hand on the calendar, as the team keeps one in Lark: a name, a place, a day
 * and its hours, with the brand's usual crew. It has no ideas yet; they join from an idea's page.
 * Returns its id.
 */
export function addShoot(
  brandId: BrandId,
  fields: Pick<Shoot, 'title' | 'place' | 'date' | 'start' | 'end'>,
): string {
  const id = remote ? newId() : `${brandId}-shoot-${++serial}`
  update(brandId, (list) => [...list, { id, ...fields, crew: usualCrew(brandId), ideaIds: [] }])
  send(brandId, 'POST', '', {
    id,
    title: fields.title,
    origin: 'manual',
    day: fields.date,
    start: fields.start,
    end: fields.end,
    place: fields.place,
    crew: withIds(id, usualCrew(brandId)),
  })
  return id
}

/**
 * The shoot day picked on an idea's page: the idea joins the shoot already on that day, or a new
 * shoot starts there for it at the time picked.
 */
export function shootIdeaOn(
  brandId: BrandId,
  weeks: Week[],
  ideaId: string,
  date: string,
  start: string,
) {
  const there = state.shoots[brandId].find((s) => s.date === date)
  if (!there) {
    // The server decides the same way: the shoot on that day, else a new one with this id.
    const id = quietly(() => planShoot(brandId, weeks, [ideaId], { date, start }))
    const made = state.shoots[brandId].find((s) => s.id === id)!
    send(brandId, 'POST', '/on-day', {
      ideaId,
      day: date,
      start,
      newShootId: id,
      title: made.title,
      place: made.place,
      crew: made.crew.map((c, i) => ({ id: crewIds[id]?.[i] ?? newId(), ...c })),
    })
    return id
  }
  if (!there.ideaIds.includes(ideaId)) {
    send(brandId, 'POST', '/on-day', {
      ideaId,
      day: date,
      start,
      newShootId: newId(),
    })
  }
  if (!there.ideaIds.includes(ideaId)) {
    update(brandId, (list) =>
      without(brandId, list, [ideaId]).map((s) =>
        s.id === there.id ? { ...s, ideaIds: [...s.ideaIds, ideaId] } : s,
      ),
    )
  }
  return there.id
}

/**
 * An idea picked on a shoot's own page joins it, and leaves the shoot it was on. Its shoot day
 * and hours are this shoot's from then on: the idea page reads them from the shoot.
 */
export function addIdeaToShoot(brandId: BrandId, shootId: string, ideaId: string) {
  send(brandId, 'POST', `/${shootId}/ideas`, { ideaId })
  // The idea lands first, then the shoot it left is pruned: the target may itself be a planned
  // shoot with no idea left, which must not go.
  update(brandId, (list) =>
    list
      .map((s) => {
        const rest = s.ideaIds.filter((i) => i !== ideaId)
        return s.id === shootId ? { ...s, ideaIds: [...rest, ideaId] } : { ...s, ideaIds: rest }
      })
      .filter((s) => !emptied(brandId, s)),
  )
}

/**
 * The order the ideas are shot in, from a drag of a group on the call sheet. An id the shoot does
 * not hold is ignored; one the new order leaves out keeps its place at the end.
 */
export function setIdeaOrder(brandId: BrandId, shootId: string, ideaIds: string[]) {
  send(brandId, 'PUT', `/${shootId}/order`, { ideaIds })
  update(brandId, (list) =>
    list.map((s) =>
      s.id === shootId
        ? {
            ...s,
            ideaIds: [
              ...ideaIds.filter((i) => s.ideaIds.includes(i)),
              ...s.ideaIds.filter((i) => !ideaIds.includes(i)),
            ],
          }
        : s,
    ),
  )
}

/**
 * An idea taken off a shoot on the shoot's own page. The shoot stays, with its crew and hours,
 * even with no idea left: the team is looking at it.
 */
export function removeIdeaFromShoot(brandId: BrandId, shootId: string, ideaId: string) {
  send(brandId, 'DELETE', `/${shootId}/ideas/${ideaId}`)
  update(brandId, (list) =>
    list.map((s) =>
      s.id === shootId ? { ...s, ideaIds: s.ideaIds.filter((i) => i !== ideaId) } : s,
    ),
  )
}

/** The idea leaves its shoot; a shoot from Lark stays on the calendar for the others. */
export function leaveShoot(brandId: BrandId, ideaId: string) {
  const from = shootOfIdea(state.shoots[brandId], ideaId)
  if (from) send(brandId, 'DELETE', `/${from.id}/ideas/${ideaId}?leave=1`)
  update(brandId, (list) => without(brandId, list, [ideaId]))
}

/**
 * Deletes a shoot for good, once the server has: its crew, comments and share link go with it and
 * its ideas stay. Launchpad sees it at its next read, calls the meeting off and tells everyone
 * invited. `gone` runs just before the shoot leaves the screen. Returns the refusal, or null; a
 * refusal reloads the brand, so a shoot a colleague deleted first leaves then.
 */
export async function dropShoot(
  brandId: BrandId,
  id: string,
  gone?: () => void,
): Promise<string | null> {
  const refused = await sent(brandId, () => request('DELETE', `/brands/${brandId}/shoots/${id}`))
  if (refused !== null) return refused
  gone?.()
  update(brandId, (list) => list.filter((s) => s.id !== id))
  return null
}

/**
 * Whether Launchpad holds a meeting for the shoot, which it calls off once the shoot is deleted or
 * nobody on it is invited. A brand Launchpad never read has none: its invites are from before
 * Launchpad sent them. One it stopped reading may still have: it calls them off when it is back. A
 * shoot that is over keeps its meeting.
 */
export function hasMeeting(brandId: BrandId, shoot: Shoot): boolean {
  if (!shoot.crew.some((c) => c.invited)) return false
  if (!remote) return shoot.date >= todayDate()
  const zone = timezoneOf(brandId)
  const today = clockToday(new Date(), zone)
  return (
    state.met[brandId] === true &&
    (shoot.date > today || (shoot.date === today && shoot.end > clockTime(zone)))
  )
}

/** The people Launchpad tells, by the email it wrote to. In the demo nobody has one. */
export const toldOf = (shoot: Shoot) => shoot.crew.filter((c) => c.invited && (c.email || !remote))

/** A person's id on the server, by their place in the crew: a reload may move their place. */
export const crewIdAt = (id: string, index: number): string | undefined => crewIds[id]?.[index]

/** Where that person is in the crew now, or -1 once they have left it. */
export const crewPlace = (id: string, crewId: string) => crewIds[id]?.indexOf(crewId) ?? -1

export type ShootEdit = Partial<Pick<Shoot, 'title' | 'date' | 'start' | 'end' | 'place'>>

export function editShoot(brandId: BrandId, id: string, fields: ShootEdit) {
  const { date, ...rest } = fields
  send(brandId, 'PATCH', `/${id}`, { ...rest, ...(date && { day: date }) })
  update(brandId, (list) => list.map((s) => (s.id === id ? { ...s, ...fields } : s)))
}

/** Gives a person on the crew an email, or takes it away, by their place in the list. */
export function setCrewEmail(brandId: BrandId, id: string, index: number, email: string | null) {
  const crewId = crewIds[id]?.[index]
  const clean = email?.trim().toLowerCase() || null
  if (crewId) send(brandId, 'PUT', `/${id}/crew/${crewId}/email`, { email: clean })
  update(brandId, (list) =>
    list.map((s) =>
      s.id === id
        ? { ...s, crew: s.crew.map((c, i) => (i === index ? { ...c, email: clean } : c)) }
        : s,
    ),
  )
}

export function addCrew(brandId: BrandId, id: string, person: CrewMember) {
  const crewId = newId()
  crewIds[id] = [...(crewIds[id] ?? []), crewId]
  send(brandId, 'POST', `/${id}/crew`, {
    id: crewId,
    name: person.name,
    role: person.role,
    email: person.email ?? null,
  })
  update(brandId, (list) =>
    list.map((s) => (s.id === id ? { ...s, crew: [...s.crew, person] } : s)),
  )
}

export function removeCrew(brandId: BrandId, id: string, index: number) {
  const crewId = crewIds[id]?.[index]
  if (crewIds[id]) crewIds[id] = crewIds[id].filter((_, i) => i !== index)
  if (crewId) send(brandId, 'DELETE', `/${id}/crew/${crewId}`)
  update(brandId, (list) =>
    list.map((s) => (s.id === id ? { ...s, crew: s.crew.filter((_, i) => i !== index) } : s)),
  )
}

/** How long the crew takes to answer an invite in the demo. */
export const REPLY_DELAY = 1500

/**
 * Send invites marks everyone on the crew invited, in the name of the person who pressed it.
 * On the core, Launchpad reads the shoot within a minute and sends each person with an email a
 * Google Calendar invite; their answers come back through Launchpad. In the demo nothing leaves
 * the browser: the answers come in a moment later, from `REPLY_OF`.
 */
export function sendInvites(brandId: BrandId, id: string) {
  const shoot = state.shoots[brandId].find((s) => s.id === id)
  if (!shoot) return
  const names = shoot.crew.map((c) => c.name)
  update(brandId, (list) =>
    list.map((s) =>
      s.id === id ? { ...s, crew: s.crew.map((c) => ({ ...c, invited: true })) } : s,
    ),
  )
  if (remote) {
    // The answers come from Launchpad, read on the next load; nothing is invented here.
    send(brandId, 'POST', `/${id}/invites`)
    return
  }
  setTimeout(() => {
    // A reset in between (a test) un-invites everyone: no answer arrives then.
    const now = state.shoots[brandId].find((s) => s.id === id)?.crew ?? []
    const asked = names.filter((n) => REPLY_OF[n] && now.some((c) => c.name === n && c.invited))
    if (asked.length === 0) return
    const answers = Object.fromEntries(asked.map((n) => [n, REPLY_OF[n]!]))
    set({ ...state, replies: { ...state.replies, [id]: { ...state.replies[id], ...answers } } })
  }, REPLY_DELAY)
}

const KINDS = new Set<string>([
  'not_made',
  'no_google',
  'google_refused',
  'guests_off',
  'meeting_deleted',
  'cancel_stuck',
])

/** The state's rows, each a shoot's: a kind this build does not know is left out, not guessed at. */
function problemsOf(raw: unknown): LaunchpadProblem[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((r: Record<string, unknown>) => {
    const key = typeof r?.key === 'string' ? /^shoot:(.+)$/.exec(r.key) : null
    if (!key || typeof r.problem !== 'string' || !KINDS.has(r.problem)) return []
    const text = (v: unknown) => (typeof v === 'string' && v ? v : null)
    return [
      {
        shootId: key[1]!,
        problem: r.problem as ProblemKind,
        who: text(r.who),
        title: text(r.title),
        day: text(r.day),
      },
    ]
  })
}

/** For tests: a brand's problems as the core would send them. */
export function setProblems(brandId: BrandId, problems: LaunchpadProblem[]) {
  set({ ...state, problems: { ...state.problems, [brandId]: problems } })
}

// The demo has no Launchpad to tell it anything: in `next dev` only, a screenshot script may.
if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined') {
  ;(window as unknown as { __launchpadProblems?: typeof setProblems }).__launchpadProblems =
    setProblems
}

/** For tests. */
export function resetShoots() {
  set(initial())
}

// Registered last: the loader writes to state declared above.
if (remote) {
  onState((brandId, s) => {
    const list = s.shoots as ServerShoot[]
    const replies: Replies = { ...state.replies }
    for (const shoot of list) {
      crewIds[shoot.id] = shoot.crew.map((c) => c.id)
      if (shoot.origin === 'planned') planned.add(shoot.id)
      replies[shoot.id] = Object.fromEntries(
        shoot.crew.flatMap((c) => (c.reply ? [[c.name, c.reply]] : [])),
      )
    }
    const seen = (s.brand as { launchpadSeenAt?: unknown } | undefined)?.launchpadSeenAt
    set({
      shoots: {
        ...state.shoots,
        // A shoot with no day has nowhere to draw; it waits off the calendar.
        [brandId]: list.flatMap((sh) => {
          const date: string | null = sh.day
          return date
            ? [
                {
                  id: sh.id,
                  title: sh.title,
                  date,
                  start: sh.start,
                  end: sh.end,
                  place: sh.place,
                  crew: sh.crew.map((c) => ({
                    name: c.name,
                    role: c.role,
                    email: c.email ?? null,
                    invited: c.invitedAt !== null,
                  })),
                  ideaIds: sh.ideaIds,
                },
              ]
            : []
        }),
      },
      replies,
      linked: {
        ...state.linked,
        [brandId]: typeof seen === 'string' && Date.now() - Date.parse(seen) < LINKED_MS,
      },
      met: { ...state.met, [brandId]: typeof seen === 'string' },
      problems: {
        ...state.problems,
        [brandId]: problemsOf(s.launchpadProblems).filter(
          (p) => !putAway.has(`${brandId}/${p.shootId}`),
        ),
      },
    })
  })
}
