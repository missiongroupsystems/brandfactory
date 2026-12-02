/**
 * Each real event once (docs/completions/google-calendar-proposal.md, "Deconflict"). A brand's
 * Google Calendar can hold copies of what Brand Base shows already: of its own events, through
 * the calendar feed a person subscribes to in Google, and of the company's Mission events, when
 * someone keeps those in Google too. These rules decide which Google events show.
 *
 * 1. A Google event whose UID is one of our feed's (`team-…@brandbase`, `mission-…`, `shoot-…`,
 *    `post-…`) is a copy of a Brand Base event: it never shows.
 * 2. A Google event that is a copy of a Mission event, by a stable id: the Mission event's id is
 *    the Google event's UID or starts it (`<id>@…`), or it is one of the UUIDs in its text and the
 *    two have the same title or the very same start (another event may link the Mission event); and
 *    the two share a day (a recurring series that names the id never hides more than that day).
 * 3. Else by the title and the time: the same normalised title (case, accents, punctuation, `&`
 *    and a "(tentative)" tail do not count), and a start within 15 minutes for timed events, or
 *    the same first day for all-day events. A timed event never matches an all-day one. Without
 *    the same title nothing matches: an event is never hidden on a weak match.
 * 4. On a match the Mission event shows, marked "Also in Google Calendar"; the Google copy does not.
 * 5. The same Google event in two picked calendars (one UID, one start) shows once.
 *
 * Pure: no store, no React. Times are the brand's own (day and "HH:MM"), as `brand.state` gives
 * both kinds of event.
 */

/** A Mission event, as `brand.state`'s `events` gives it. */
export interface MissionEvent {
  id: string
  name: string
  status: 'tentative' | 'confirmed' | 'completed'
  day: string
  lastDay: string
  /** "HH:MM" in the brand's zone, or null for an all-day event. */
  time: string | null
  allDay: boolean
  roomName?: string | null
  guestCount: number | null
}

/** A Google Calendar event, as `brand.state`'s `googleEvents` gives it. */
export interface GoogleEvent {
  /** The Google calendar it is in. */
  calendar: string
  id: string
  uid: string | null
  title: string
  status: 'confirmed' | 'tentative'
  allDay: boolean
  day: string
  lastDay: string
  time: string | null
  endTime: string | null
  link: string | null
  /** The UUIDs its text held, lower case. */
  refs: string[]
}

/** The most two starts may differ, in minutes, for one event. */
export const START_SLACK_MIN = 15
/** A stable id this short could match by chance: ids shorter than this match by title only. */
const MIN_ID = 8

const OWN_UID = /^(shoot|team|mission|post)-[^@\s]+@brandbase$/i

/** True for a Google event that is a copy of a Brand Base event from our own calendar feed. */
export const ownCopy = (uid: string | null) => uid !== null && OWN_UID.test(uid.trim())

/** A title as two copies of one event share it: "Wine Pairing Night!" → "wine pairing night". */
export function normalTitle(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\(\s*tentative\s*\)\s*$/, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** Minutes from a fixed day, for a day and "HH:MM" in one zone. */
function minutesOf(day: string, time: string): number {
  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = time.split(':').map(Number)
  return Date.UTC(y!, m! - 1, d!) / 60_000 + (h ?? 0) * 60 + (min ?? 0)
}

const overlap = (g: GoogleEvent, m: MissionEvent) => g.day <= m.lastDay && g.lastDay >= m.day

/**
 * The same start, within `slack` minutes, for timed events; the same first day for all-day ones.
 */
function sameStart(g: GoogleEvent, m: MissionEvent, slack = START_SLACK_MIN): boolean {
  if (g.allDay !== m.allDay) return false
  if (g.allDay) return g.day === m.day
  if (!g.time || !m.time) return false
  return Math.abs(minutesOf(g.day, g.time) - minutesOf(m.day, m.time)) <= slack
}

const sameTitle = (g: GoogleEvent, m: MissionEvent) => {
  const title = normalTitle(g.title)
  return title !== '' && title === normalTitle(m.name)
}

/**
 * Rule 2: the Mission event's own id as the Google event's UID, on a shared day; or the id in the
 * Google event's text, with the same title or the very same start (another event can link it: a
 * briefing a quarter of an hour before the dinner it prepares).
 */
export function sameById(g: GoogleEvent, m: MissionEvent): boolean {
  const id = m.id.trim().toLowerCase()
  if (id.length < MIN_ID || !overlap(g, m)) return false
  const uid = (g.uid ?? '').trim().toLowerCase()
  if (uid === id || uid.startsWith(`${id}@`)) return true
  return g.refs.some((r) => r.toLowerCase() === id) && (sameTitle(g, m) || sameStart(g, m, 0))
}

/** Rule 3: the same title and the same start (15 minutes), or the same first day all day. */
export function sameByTitle(g: GoogleEvent, m: MissionEvent): boolean {
  return sameTitle(g, m) && sameStart(g, m)
}

export interface Deduped {
  /** The Google events to show, in their order. */
  google: GoogleEvent[]
  /** The Mission events a Google event copies, by id. */
  alsoInGoogle: Set<string>
}

/** The Google events to show beside the Mission events, and the Mission events they copy. */
export function dedupe(mission: MissionEvent[], google: GoogleEvent[]): Deduped {
  const alsoInGoogle = new Set<string>()
  const seen = new Set<string>()
  const shown: GoogleEvent[] = []
  for (const g of google) {
    if (ownCopy(g.uid)) continue
    // Rule 5: one Google event in two calendars.
    const key = g.uid ? `${g.uid.trim().toLowerCase()} ${g.day} ${g.time ?? ''}` : null
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    const copied = mission.find((m) => sameById(g, m)) ?? mission.find((m) => sameByTitle(g, m))
    if (copied) {
      alsoInGoogle.add(copied.id)
      continue
    }
    shown.push(g)
  }
  return { google: shown, alsoInGoogle }
}
