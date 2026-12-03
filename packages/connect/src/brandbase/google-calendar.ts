import { deriveKey, openExpiring, seal, sealExpiring, unseal } from './crypto'
import {
  type GoogleConfig,
  GoogleError,
  GoogleReconnect,
  googleTokens,
  plain,
  type SignIn,
  type Tokens,
} from './google'

// Google Calendar (docs/completions/google-calendar-proposal.md, "The API calls"), checked against
// Google's documentation on 2 December 2026. Read only: nothing is written to Google.
const AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth'
const API = 'https://www.googleapis.com/calendar/v3'
export const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly'
/** `openid` adds an ID token to the code exchange: its subject is the Google user's own id. */
const SCOPES = `openid ${CALENDAR_SCOPE}`
/** A calendar sign-in's state starts with this, so `/connect/google` knows which callback it is. */
export const STATE_PREFIX = 'cal.'
const STATE_TTL_MS = 10 * 60 * 1000
/** Events a page (Google's default; at most 2500). The pack keeps 250 a call. */
export const EVENT_PAGE = 250
/** The calendar list's largest page, and the most pages a picker reads. */
const LIST_PAGE = 250
const LIST_PAGES = 4
/** The window a full read asks for, and the events kept: 60 days back, 180 days ahead. */
export const DAYS_BACK = 60
export const DAYS_AHEAD = 180
const DAY_MS = 24 * 60 * 60 * 1000

/** A calendar the signed-in account reads, as the picker shows it. */
export interface CalendarEntry {
  id: string
  name: string
  /** Google's colour for it, `#rrggbb`, or null. */
  colour: string | null
  primary: boolean
}

/** An event as the pack keeps it (`gcal.store`). */
export interface StoredEvent {
  id: string
  uid: string | null
  title: string
  status: 'confirmed' | 'tentative'
  allDay: boolean
  /** A timed event's start and end, ISO in UTC. */
  start: string | null
  end: string | null
  /** An all-day event's first and last day (Google's end day is the day after the last). */
  day: string | null
  lastDay: string | null
  link: string | null
  /** The UUIDs in the event's description, location or source address, at most five. */
  refs: string[]
}

/** One page of a calendar's events: what to keep, what is gone, and where to go on. */
export interface EventPage {
  items: StoredEvent[]
  gone: string[]
  /** Events Google gave that the pack cannot keep (no id it takes, no time). */
  skipped: number
  next: string | null
  syncToken: string | null
}

/** Google said the sync token is no good (410 GONE): read the calendar in full again. */
export class CalendarGone extends Error {
  readonly code = 'GOOGLE_GONE'
}

/** Calendar's own reasons for a 403 that is a limit, not a refusal. */
const LIMIT_REASONS = new Set([
  'rateLimitExceeded',
  'userRateLimitExceeded',
  'quotaExceeded',
  'dailyLimitExceeded',
])

/** A Calendar answer that failed: a 403 that is a limit reads as a limit. */
export class CalendarError extends GoogleError {
  override get code() {
    if (this.status === 403 && LIMIT_REASONS.has(this.word)) return 'GOOGLE_LIMITED'
    return super.code
  }
}

type Json = Record<string, unknown>
const obj = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})
const str = (v: unknown) => (typeof v === 'string' ? v : '')
const DIGITS = /^[0-9]{1,40}$/
/** The event ids the pack takes. Google's are a-v and 0-9; an imported one may hold more. */
const EVENT_ID = /^[A-Za-z0-9_@.:+=-]{1,1024}$/
const CALENDAR_ID = /^[^\s/]{1,1024}$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const COLOUR = /^#[0-9a-f]{6}$/
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi
const LINK = /^https:\/\/(www|calendar)\.google\.com\//
/**
 * The UID our own calendar feed gives each item (`ics.ts`): a Google event with it is a copy of a
 * Brand Base event, shown on the calendar already.
 */
export const OWN_UID = /^(shoot|team|mission|post)-[^@\s]+@brandbase$/i
/** Event types that are no event on a brand's calendar. */
const LEFT_OUT = new Set(['workingLocation', 'focusTime', 'birthday'])

/** The first `n` characters of a text, never half of one (a cut emoji is JSON Postgres refuses). */
export const cut = (s: string, n: number) => [...plain(s)].slice(0, n).join('')

/** Event visibilities whose title and text stay with their owner: the calendar shows "Busy". */
const PRIVATE = new Set(['private', 'confidential'])

/** Calendar's reason (`errors[0].reason`), or the status word, from a failed answer. */
async function reasonOf(res: Response) {
  const body = obj(await res.json().catch(() => null))
  const e = obj(body.error)
  const first = obj(Array.isArray(e.errors) ? e.errors[0] : null)
  const word = str(first.reason) || str(e.status) || str(body.error) || '-'
  return /^[A-Za-z_]{1,40}$/.test(word) ? word : '-'
}

/** "2026-10-11" → "2026-10-10". */
function dayBefore(day: string) {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

const instant = (v: unknown) => {
  const t = Date.parse(str(v))
  return Number.isNaN(t) ? null : new Date(t).toISOString()
}

/** The window of a read at `now`: instants and days. */
export function windowOf(now: number) {
  const from = new Date(now - DAYS_BACK * DAY_MS)
  const to = new Date(now + DAYS_AHEAD * DAY_MS)
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    fromDay: from.toISOString().slice(0, 10),
    toDay: to.toISOString().slice(0, 10),
  }
}

export type EventOutcome =
  | { kind: 'keep'; item: StoredEvent }
  | { kind: 'gone'; id: string }
  | { kind: 'skip' }

/**
 * One event as Google lists it: kept as the pack keeps it, gone (cancelled, a type the calendar
 * does not show, a copy of a Brand Base event, outside the window), or skipped (no id or time the
 * pack takes). Only the title and the UUIDs of its text are kept, never its description.
 */
export function eventOf(raw: unknown, window: ReturnType<typeof windowOf>): EventOutcome {
  const x = obj(raw)
  const id = str(x.id)
  if (!EVENT_ID.test(id)) return { kind: 'skip' }
  const uidRaw = plain(str(x.iCalUID))
  const uid = uidRaw && uidRaw.length <= 1024 ? uidRaw : null
  if (
    x.status === 'cancelled' ||
    LEFT_OUT.has(str(x.eventType)) ||
    (uid !== null && OWN_UID.test(uid))
  ) {
    return { kind: 'gone', id }
  }
  const start = obj(x.start)
  const end = obj(x.end)
  let timing: Pick<StoredEvent, 'allDay' | 'start' | 'end' | 'day' | 'lastDay'>
  if (DATE.test(str(start.date))) {
    const day = str(start.date)
    const after = str(end.date)
    const lastDay = DATE.test(after) && after > day ? dayBefore(after) : day
    if (lastDay < window.fromDay || day > window.toDay) return { kind: 'gone', id }
    timing = { allDay: true, start: null, end: null, day, lastDay }
  } else {
    const from = instant(start.dateTime)
    if (!from) return { kind: 'skip' }
    const given = instant(end.dateTime)
    const to = given && given >= from ? given : from
    if (to < window.from || from > window.to) return { kind: 'gone', id }
    timing = { allDay: false, start: from, end: to, day: null, lastDay: null }
  }
  // A private event shows to the whole brand as busy time: no title, no ids from its text.
  const hidden = PRIVATE.has(str(x.visibility))
  const text = hidden ? '' : [str(x.description), str(x.location), str(obj(x.source).url)].join(' ')
  const refs = [...new Set((text.match(UUID) ?? []).map((u) => u.toLowerCase()))].slice(0, 5)
  const link = str(x.htmlLink)
  return {
    kind: 'keep',
    item: {
      id,
      uid,
      title: hidden
        ? 'Busy'
        : cut(str(x.summary).replace(/\s+/g, ' ').trim(), 300).trim() || 'Busy',
      status: x.status === 'tentative' ? 'tentative' : 'confirmed',
      ...timing,
      link: LINK.test(link) && link.length <= 2000 ? link : null,
      refs,
    },
  }
}

/**
 * Google Calendar, for the Google account each brand links for its calendar: the sign-in, the
 * tokens, the calendars the account reads and a page of a calendar's events. The same OAuth
 * client as Business Profile, with its own grant, scopes, state and token keys.
 */
export function googleCalendarApp(config: GoogleConfig) {
  const { send, token } = googleTokens(config)
  const stateKey = deriveKey(config.masterKey, 'gcal-state')
  const tokenKey = deriveKey(config.masterKey, 'gcal-tokens')

  async function call(access: string, url: string, what: string) {
    const res = await send(url, { headers: { authorization: `Bearer ${access}` } }, what)
    if (res.status === 401) {
      void res.body?.cancel().catch(() => undefined)
      throw new GoogleReconnect(`Google ${what}: the token was refused`)
    }
    if (res.status === 410) {
      void res.body?.cancel().catch(() => undefined)
      throw new CalendarGone(`Google ${what}: the sync token is gone`)
    }
    if (!res.ok) throw new CalendarError(res.status, await reasonOf(res), what)
    return obj(await res.json().catch(() => null))
  }

  async function calendars(access: string): Promise<CalendarEntry[]> {
    const out = new Map<string, CalendarEntry>()
    let page = ''
    for (let i = 0; i < LIST_PAGES; i++) {
      const q = new URLSearchParams({
        minAccessRole: 'reader',
        // A calendar hidden in Google's list may be one the brand reads already.
        showHidden: 'true',
        maxResults: String(LIST_PAGE),
        ...(page && { pageToken: page }),
      })
      const body = await call(access, `${API}/users/me/calendarList?${q}`, 'calendar list')
      for (const c of Array.isArray(body.items) ? body.items : []) {
        const e = obj(c)
        const id = str(e.id)
        if (!CALENDAR_ID.test(id) || out.has(id)) continue
        const colour = str(e.backgroundColor).toLowerCase()
        out.set(id, {
          id,
          name: cut(str(e.summaryOverride) || str(e.summary) || id, 300),
          colour: COLOUR.test(colour) ? colour : null,
          primary: e.primary === true,
        })
      }
      page = str(body.nextPageToken)
      if (!page) break
    }
    return [...out.values()].sort(
      (a, b) => Number(b.primary) - Number(a.primary) || a.name.localeCompare(b.name),
    )
  }

  return {
    authorizeUrl(state: string) {
      const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUrl,
        response_type: 'code',
        scope: SCOPES,
        access_type: 'offline',
        prompt: 'consent',
        state,
      })
      return `${AUTHORIZE}?${params}`
    },

    sealState: (value: SignIn, now: number) =>
      STATE_PREFIX + sealExpiring(stateKey, 'gcal-state', value, now + STATE_TTL_MS),
    openState: (sealed: string, now: number) =>
      sealed.startsWith(STATE_PREFIX)
        ? openExpiring<SignIn>(stateKey, 'gcal-state', sealed.slice(STATE_PREFIX.length), now)
        : null,

    sealTokens: (tokens: Tokens, bound: string) => seal(tokenKey, JSON.stringify(tokens), bound),
    openTokens: (sealed: string, bound: string) =>
      JSON.parse(unseal(tokenKey, sealed, bound)) as Tokens,

    /**
     * The code from the redirect, for the tokens and the Google user: the user's own id (the ID
     * token's subject) names the sign-in; the primary calendar's id (the account's address) shows
     * on Connections.
     */
    async exchange(code: string, now: number) {
      const { tokens, subject } = await token(
        { grant_type: 'authorization_code', code, redirect_uri: config.redirectUrl },
        now,
        null,
      )
      if (!subject || !DIGITS.test(subject)) throw new GoogleError(200, 'NO_SUBJECT', 'token')
      const primary = (await calendars(tokens.access)).find((c) => c.primary)
      return { accountId: subject, name: cut(primary?.id ?? '', 200) || 'Google account', tokens }
    },

    refresh: async (tokens: Tokens, now: number) =>
      (
        await token(
          { grant_type: 'refresh_token', refresh_token: tokens.refresh },
          now,
          tokens.refresh,
        )
      ).tokens,

    /** Every calendar the account reads (reader or more), the primary first, then by name. */
    calendars,

    /**
     * One page of a calendar's events: a full read (the window, no token) or the changes since
     * `syncToken`, which Google takes with no window. Recurring events come as their instances.
     */
    async events(
      access: string,
      calendarId: string,
      read: { syncToken: string | null; page: string | null; now: number },
    ): Promise<EventPage> {
      const window = windowOf(read.now)
      const q = new URLSearchParams({
        maxResults: String(EVENT_PAGE),
        singleEvents: 'true',
        ...(read.syncToken
          ? { syncToken: read.syncToken }
          : { timeMin: window.from, timeMax: window.to }),
        ...(read.page && { pageToken: read.page }),
      })
      const body = await call(
        access,
        `${API}/calendars/${encodeURIComponent(calendarId)}/events?${q}`,
        'events',
      )
      const items: StoredEvent[] = []
      const gone: string[] = []
      let skipped = 0
      for (const raw of Array.isArray(body.items) ? body.items : []) {
        const out = eventOf(raw, window)
        if (out.kind === 'keep') items.push(out.item)
        else if (out.kind === 'gone') gone.push(out.id)
        else skipped++
      }
      return {
        items,
        gone,
        skipped,
        next: str(body.nextPageToken) || null,
        syncToken: str(body.nextSyncToken) || null,
      }
    },
  }
}

export type GoogleCalendarApp = ReturnType<typeof googleCalendarApp>
