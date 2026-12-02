import { expect, vi } from 'vitest'
import { googleApp } from './google'
import { googleCalendarApp } from './google-calendar'
import { calendarJob } from './google-calendar-sync'
import { serve } from './test-core'

// The fake Google Calendar the calendar tests share (google-calendar.test.ts).
export type Json = Record<string, unknown>

/** An event as Google Calendar lists it. */
export function gEvent(id: string, extra: Json = {}): Json {
  return {
    id,
    iCalUID: `${id}@google.com`,
    status: 'confirmed',
    summary: `Event ${id}`,
    description: 'Private words that never leave Google',
    htmlLink: `https://www.google.com/calendar/event?eid=${id}`,
    start: { dateTime: '2026-10-09T19:00:00+08:00' },
    end: { dateTime: '2026-10-09T21:00:00+08:00' },
    eventType: 'default',
    ...extra,
  }
}

/**
 * A stand-in for Google's OAuth and the Calendar API: the code names the Google user
 * (`code-222` signs in as user 222). Each calendar's events carry a version; a sync token is the
 * version it was given at, and a read with it answers what changed since, cancelled ones too.
 * Every request is kept; one it does not know fails the test.
 */
export function fakeCalendar() {
  const calls: string[] = []
  const queries: URLSearchParams[] = []
  let issued = 0
  let version = 0
  const state = {
    refreshRefused: false,
    /** The events read answers with this status while set, with this reason. */
    status: null as number | null,
    reason: 'rateLimitExceeded',
    /** Sync tokens Google no longer takes (410). */
    expired: new Set<string>(),
    /** Events a page. */
    pageSize: 250,
    calendars: [
      {
        id: 'team@missiongroup.com',
        summary: 'team@missiongroup.com',
        backgroundColor: '#039BE5',
        primary: true,
        accessRole: 'owner',
      },
      { id: 'c_events@group.calendar.google.com', summary: 'Events', backgroundColor: '#d50000' },
      { id: 'c_bad', summary: 'No colour', backgroundColor: 'red' },
    ] as Json[],
    events: {} as Record<string, { event: Json; v: number }[]>,
  }
  /** Adds or changes an event of a calendar, as a change Google reports after the next token. */
  function put(calendar: string, event: Json) {
    const list = (state.events[calendar] ??= [])
    const at = list.findIndex((x) => x.event.id === event.id)
    const entry = { event, v: ++version }
    if (at >= 0) list[at] = entry
    else list.push(entry)
  }
  /** Removes an event from Google with no trace in the changes (a full read finds it gone). */
  const vanish = (calendar: string, id: string) => {
    version++
    state.events[calendar] = (state.events[calendar] ?? []).filter((x) => x.event.id !== id)
  }
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
  const idToken = (sub: string) =>
    [
      Buffer.from('{"alg":"RS256"}').toString('base64url'),
      Buffer.from(
        JSON.stringify({ sub, iss: 'https://accounts.google.com', aud: 'client-id' }),
      ).toString('base64url'),
      'sig',
    ].join('.')

  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    calls.push(`${method} ${url.host}${url.pathname}`)
    if (url.href === 'https://oauth2.googleapis.com/token') {
      const p = new URLSearchParams(String(init?.body))
      expect(p.get('client_id')).toBe('client-id')
      if (p.get('grant_type') === 'refresh_token') {
        if (state.refreshRefused) return json({ error: 'invalid_grant' }, 400)
        const acct = p.get('refresh_token')!.split(':')[1]!
        issued++
        return json({ access_token: `access:${acct}:${issued}`, expires_in: 3599 })
      }
      expect(p.get('redirect_uri')).toBe('https://brandbase.test/connect/google')
      const acct = p.get('code')!.replace('code-', '')
      issued++
      return json({
        access_token: `access:${acct}:${issued}`,
        refresh_token: `refresh:${acct}:${issued}`,
        expires_in: 3599,
        scope: 'openid https://www.googleapis.com/auth/calendar.readonly',
        id_token: idToken(acct),
      })
    }
    const auth = new Headers(init?.headers).get('authorization') ?? ''
    if (!/^Bearer access:\d+:\d+$/.test(auth)) {
      return json({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401)
    }
    expect(url.host).toBe('www.googleapis.com')
    if (url.pathname === '/calendar/v3/users/me/calendarList') {
      expect(url.searchParams.get('minAccessRole')).toBe('reader')
      // Google leaves a calendar hidden in its list out unless it is asked for.
      const all = url.searchParams.get('showHidden') === 'true'
      return json({ items: state.calendars.filter((c) => all || c.hidden !== true) })
    }
    const ev = /^\/calendar\/v3\/calendars\/([^/]+)\/events$/.exec(url.pathname)
    if (ev && method === 'GET') {
      const calendar = decodeURIComponent(ev[1]!)
      const q = url.searchParams
      queries.push(q)
      expect(q.get('singleEvents')).toBe('true')
      if (state.status) {
        return json(
          { error: { code: state.status, errors: [{ reason: state.reason }], message: 'x' } },
          state.status,
        )
      }
      const token = q.get('syncToken')
      if (token) {
        // Google refuses a window with a sync token.
        expect(q.has('timeMin') || q.has('timeMax') || q.has('orderBy')).toBe(false)
        if (state.expired.has(token)) return json({ error: { code: 410, message: 'Gone' } }, 410)
      } else {
        expect(q.get('timeMin')).toMatch(/Z$/)
        expect(q.get('timeMax')).toMatch(/Z$/)
      }
      const since = token ? Number(token.replace('sync:', '')) : -1
      const all = (state.events[calendar] ?? [])
        .filter((x) => (token ? x.v > since : x.event.status !== 'cancelled'))
        .map((x) => x.event)
      const from = Number(q.get('pageToken') ?? 0)
      const page = all.slice(from, from + state.pageSize)
      const more = from + state.pageSize < all.length
      return json({
        kind: 'calendar#events',
        items: page,
        ...(more
          ? { nextPageToken: String(from + state.pageSize) }
          : { nextSyncToken: `sync:${version}` }),
      })
    }
    throw new Error(`unexpected request ${method} ${url.href}`)
  })
  const config = {
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUrl: 'https://brandbase.test/connect/google',
    masterKey: Buffer.alloc(32, 9),
    fetch: fetch as unknown as typeof globalThis.fetch,
  }
  return {
    app: googleCalendarApp(config),
    reviews: googleApp(config),
    calls,
    queries,
    state,
    put,
    vanish,
    fetch,
  }
}

export async function setupCalendar() {
  const g = fakeCalendar()
  const t = await serve({ gcal: g.app, google: g.reviews })
  /** Signs `brand` in as `token`, through the routes. */
  async function connect(brand = 'casa', token = 'member', code = 'code-222') {
    const start = await t.call('POST', `/brands/${brand}/gcal/connect`, undefined, token)
    expect(start.status).toBe(200)
    const st = new URL(start.data.url as string).searchParams.get('state')!
    return t.call('POST', '/gcal/callback', { code, state: st }, token)
  }
  const pick = (calendars = ['team@missiongroup.com'], brand = 'casa', token = 'member') =>
    t.call('PUT', `/brands/${brand}/gcal/calendars`, { calendars }, token)
  const sleeps: number[] = []
  const job = () =>
    calendarJob(t.core, g.app, { as: 'both' }, { sleep: async (ms) => void sleeps.push(ms) })
  const events = () =>
    t.db.query<{ brand_id: string; calendar_id: string; event_id: string; title: string }>(
      'select brand_id, calendar_id, event_id, title from brandbase.gcal_events order by brand_id, calendar_id, event_id',
    )
  const calendars = () =>
    t.db.query<{
      calendar_id: string
      sync_token: string | null
      failures: number
      error: string | null
      next_at: Date | null
    }>(
      'select calendar_id, sync_token, failures, error, next_at from brandbase.gcal_calendars order by calendar_id',
    )
  return { ...t, g, connect, pick, job, events, calendars, sleeps }
}
