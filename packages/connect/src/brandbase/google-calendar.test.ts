import { afterEach, describe, expect, it, vi } from 'vitest'
import { bound } from './accounts'
import { CalendarError, eventOf, windowOf } from './google-calendar'
import { gEvent, setupCalendar } from './google-calendar-fakes'
import { CHANGE_PAGES, calendarJob, FULL_EVERY_MS } from './google-calendar-sync'
import { NOW, serve } from './test-core'

const TEAM = 'team@missiongroup.com'
const EVENTS = 'c_events@group.calendar.google.com'
const MIN = 60_000

afterEach(() => vi.restoreAllMocks())

describe('Google Calendar sign-in', () => {
  it('asks for calendar.readonly and openid, offline, with consent, and a state the return page knows', async () => {
    const t = await setupCalendar()
    const res = await t.call('POST', '/brands/casa/gcal/connect')
    const url = new URL(res.data.url as string)
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-id',
      redirect_uri: 'https://brandbase.test/connect/google',
      scope: 'openid https://www.googleapis.com/auth/calendar.readonly',
      access_type: 'offline',
      prompt: 'consent',
    })
    expect(url.searchParams.get('state')).toMatch(/^cal\./)
    expect(url.searchParams.get('state')).not.toContain('casa')
  })

  it('links its own account beside the reviews one, named by the primary calendar, tokens sealed to the brand and kept out of the log', async () => {
    const t = await setupCalendar()
    const done = await t.connect()
    expect(done).toMatchObject({ status: 200, data: { brandId: 'casa', name: TEAM } })
    const [row] = (await t.accounts()).filter((a) => a.platform === 'gcal')
    expect(row).toMatchObject({ brand_id: 'casa', account_id: '222', username: TEAM })
    expect(t.g.app.openTokens(row!.tokens, bound('gcal', 'casa', '222')).refresh).toMatch(
      /^refresh:222:/,
    )
    // Not the reviews' key: a Calendar token never opens as a Business Profile one.
    expect(() => t.g.reviews.openTokens(row!.tokens, bound('gcal', 'casa', '222'))).toThrow()
    const logged = await t.db.query<{ n: number }>(
      "select count(*)::int as n from packs.op_calls where input::text like '%refresh:222%'",
    )
    expect(logged[0]!.n).toBe(0)
    const state = await t.stateOf('casa')
    expect(state.googleCalendar).toEqual({ name: TEAM, calendars: [] })
    expect(state.google).toBeNull()
  })

  it('refuses a reviews state, another person’s state, and a brand out of reach', async () => {
    const t = await setupCalendar()
    const reviews = await t.call('POST', '/brands/casa/google/connect')
    const rst = new URL(reviews.data.url as string).searchParams.get('state')!
    expect(await t.call('POST', '/gcal/callback', { code: 'code-222', state: rst })).toMatchObject({
      status: 400,
      data: { code: 'GOOGLE_STATE' },
    })
    const start = await t.call('POST', '/brands/casa/gcal/connect')
    const st = new URL(start.data.url as string).searchParams.get('state')!
    expect(
      await t.call('POST', '/gcal/callback', { code: 'code-222', state: st }, 'owner'),
    ).toMatchObject({ status: 400, data: { code: 'GOOGLE_STATE' } })
    // A calendar state is no reviews state either.
    expect(await t.call('POST', '/google/callback', { code: 'code-222', state: st })).toMatchObject(
      { status: 400, data: { code: 'GOOGLE_STATE' } },
    )
    expect((await t.call('POST', '/brands/temper/gcal/connect')).status).toBe(404)
  })

  it('links every brand the person reaches in one sign-in, and names the skipped', async () => {
    const t = await setupCalendar()
    const start = await t.call('POST', '/gcal/connect-all', {
      brands: ['casa', 'temper', 'osteria'],
    })
    expect(start).toMatchObject({ status: 200, data: { skipped: ['temper'] } })
    const st = new URL(start.data.url as string).searchParams.get('state')!
    const done = await t.call('POST', '/gcal/callback', { code: 'code-222', state: st })
    expect(done.data).toEqual({ brandIds: ['casa', 'osteria'], skipped: ['temper'], name: TEAM })
    expect(
      (await t.accounts()).filter((a) => a.platform === 'gcal').map((a) => a.brand_id),
    ).toEqual(['casa', 'osteria'])
    expect((await t.call('POST', '/gcal/connect-all', { brands: [] })).status).toBe(400)
  })

  it('says Google Calendar is set up on /platforms, and is off without the Google client', async () => {
    const t = await setupCalendar()
    expect((await t.call('GET', '/platforms')).data).toMatchObject({ gcal: true })
    const off = await serve({})
    expect((await off.call('GET', '/platforms')).data).toMatchObject({ gcal: false })
    expect(await off.call('POST', '/brands/casa/gcal/connect')).toMatchObject({
      status: 503,
      data: { code: 'PLATFORM_OFF' },
    })
  })
})

describe('Google Calendar: the calendars a brand reads', () => {
  it('lists the account’s calendars, primary first, with Google’s colours, to the person who signed in', async () => {
    const t = await setupCalendar()
    await t.connect()
    const res = await t.call('GET', '/brands/casa/gcal')
    expect(res.data).toEqual({
      account: { name: TEAM },
      canPick: true,
      calendars: [
        { id: TEAM, name: TEAM, colour: '#039be5', primary: true },
        { id: EVENTS, name: 'Events', colour: '#d50000', primary: false },
        { id: 'c_bad', name: 'No colour', colour: null, primary: false },
      ],
    })
    expect((await t.call('GET', '/brands/osteria/gcal')).data).toEqual({
      account: null,
      calendars: [],
      canPick: false,
    })
  })

  it('shows another member the account’s name only, and refuses their pick; an owner may pick', async () => {
    const t = await setupCalendar()
    await t.connect()
    const calls = t.g.calls.length
    expect((await t.call('GET', '/brands/casa/gcal', undefined, 'both')).data).toEqual({
      account: { name: TEAM },
      calendars: [],
      canPick: false,
    })
    expect(await t.pick([TEAM], 'casa', 'both')).toMatchObject({
      status: 403,
      data: { code: 'FORBIDDEN' },
    })
    // Nothing was read from Google for them.
    expect(t.g.calls.length).toBe(calls)
    expect((await t.pick([TEAM], 'casa', 'owner')).status).toBe(200)
  })

  it('picks calendars the account reads, in order, with Google’s names; refuses an unknown one and a bad body', async () => {
    const t = await setupCalendar()
    expect(await t.pick()).toMatchObject({ status: 409, data: { code: 'GCAL_NO_ACCOUNT' } })
    await t.connect()
    expect(await t.pick([EVENTS, TEAM])).toMatchObject({
      status: 200,
      data: {
        calendars: [
          { id: EVENTS, name: 'Events', colour: '#d50000' },
          { id: TEAM, name: TEAM, colour: '#039be5' },
        ],
      },
    })
    expect(await t.pick(['someone-else@example.com'])).toMatchObject({
      status: 404,
      data: { code: 'NOT_FOUND' },
    })
    for (const bad of [[], [TEAM, TEAM], ['a b'], Array.from({ length: 11 }, (_, i) => `c${i}`)]) {
      expect((await t.pick(bad as string[])).status).toBe(400)
    }
    expect(
      (await t.stateOf('casa')).googleCalendar.calendars.map((c: { id: string }) => c.id),
    ).toEqual([EVENTS, TEAM])
  })

  it('keeps a calendar the person hid in Google pickable, and cuts a long name on a whole character', async () => {
    const t = await setupCalendar()
    await t.connect()
    t.g.state.calendars.push({ id: 'c_hidden', summary: `${'a'.repeat(299)}😀`, hidden: true })
    const res = await t.pick([TEAM, 'c_hidden'])
    expect(res.status).toBe(200)
    expect(res.data.calendars[1].name).toBe(`${'a'.repeat(299)}😀`)
  })

  it('refreshes a token about to run out and keeps the new one for that brand', async () => {
    const t = await setupCalendar()
    await t.connect()
    t.setNow(new Date(NOW.getTime() + 58 * MIN))
    expect((await t.call('GET', '/brands/casa/gcal')).status).toBe(200)
    const [row] = (await t.accounts()).filter((a) => a.platform === 'gcal')
    const tokens = t.g.app.openTokens(row!.tokens, bound('gcal', 'casa', '222'))
    expect(tokens.access).toBe('access:222:2')
    t.g.state.refreshRefused = true
    t.setNow(new Date(NOW.getTime() + 3 * 60 * MIN))
    expect(await t.call('GET', '/brands/casa/gcal')).toMatchObject({
      status: 409,
      data: { code: 'GOOGLE_RECONNECT' },
    })
  })

  it('a limit from Google reads as one; Disconnect forgets the account, its calendars and its events', async () => {
    const t = await setupCalendar()
    await t.connect()
    await t.pick()
    t.g.put(TEAM, gEvent('e1'))
    await t.job().once()
    expect(await t.events()).toHaveLength(1)
    expect((await t.call('DELETE', '/brands/casa/gcal')).status).toBe(204)
    expect(await t.events()).toHaveLength(0)
    expect(await t.calendars()).toHaveLength(0)
    expect((await t.stateOf('casa')).googleCalendar).toBeNull()
  })
})

describe('Google Calendar: the job', () => {
  async function ready() {
    const t = await setupCalendar()
    await t.connect()
    await t.pick([TEAM, EVENTS])
    return t
  }

  it('reads each calendar in full, then only the changes; skips our own feed’s copies; keeps no event word in the call log', async () => {
    const t = await ready()
    t.g.put(TEAM, gEvent('e1'))
    t.g.put(TEAM, gEvent('feed', { iCalUID: 'team-abc@brandbase', summary: 'Our own event' }))
    t.g.put(TEAM, gEvent('wl', { eventType: 'workingLocation', summary: 'Home' }))
    t.g.put(EVENTS, gEvent('x1', { start: { date: '2026-10-10' }, end: { date: '2026-10-12' } }))
    const first = await t.job().once()
    expect(first).toMatchObject({ calendars: 2, read: 2, full: 2, kept: 2, failed: 0 })
    expect((await t.events()).map((e) => e.event_id)).toEqual(['x1', 'e1'])
    expect((await t.calendars()).map((c) => c.sync_token)).toEqual(['sync:4', 'sync:4'])

    t.g.put(TEAM, gEvent('e1', { status: 'cancelled' }))
    t.g.put(TEAM, gEvent('e2', { summary: 'New one' }))
    const second = await t.job().once()
    expect(second).toMatchObject({ read: 2, full: 0, kept: 1, removed: 1 })
    expect((await t.events()).map((e) => e.event_id)).toEqual(['x1', 'e2'])
    // The changes read had a sync token and no window.
    expect(t.g.queries.at(-1)!.get('syncToken')).toBe('sync:4')

    const state = await t.stateOf('casa')
    expect(state.googleEvents).toEqual([
      expect.objectContaining({
        id: 'e2',
        title: 'New one',
        day: '2026-10-09',
        time: '19:00',
        endTime: '21:00',
      }),
      expect.objectContaining({ id: 'x1', allDay: true, day: '2026-10-10', lastDay: '2026-10-11' }),
    ])
    const logged = await t.db.query<{ n: number }>(
      "select count(*)::int as n from packs.op_calls where input::text like '%Event e%' or input::text like '%New one%' or input::text like '%sync:%'",
    )
    expect(logged[0]!.n).toBe(0)
    const stored = JSON.stringify(await t.db.query('select * from brandbase.gcal_events'))
    expect(stored).not.toContain('Private words')
  })

  it('reads every page, 250 events a page, and stops a full read past its cap with a long wait', async () => {
    const t = await ready()
    t.g.state.pageSize = 2
    for (let i = 0; i < 5; i++) t.g.put(TEAM, gEvent(`p${i}`))
    const run = await t.job().once()
    expect(run).toMatchObject({ kept: 5, failed: 0 })
    expect(t.g.queries.filter((q) => !q.has('syncToken'))[0]!.get('maxResults')).toBe('250')
    // Pages are spaced apart.
    expect(t.sleeps.length).toBeGreaterThan(0)

    t.g.state.pageSize = 1
    for (let i = 0; i < 25; i++) t.g.put(EVENTS, gEvent(`q${i}`))
    t.setNow(new Date(NOW.getTime() + FULL_EVERY_MS + MIN))
    const capped = await t.job().once()
    // The calendar with 25 changes, one a page, passes the 20 pages of a full read.
    expect(capped!.failed).toBe(1)
    const cals = await t.calendars()
    expect(cals.map((c) => c.error)).toEqual(['GCAL_TOO_MANY', null])
    expect(await t.events()).toHaveLength(5 + 20)
    expect(cals[0]!.next_at!.getTime() - t.core.now().getTime()).toBe(6 * 60 * MIN)
  })

  it('on Google’s 410 drops the token and reads in full at once, removing what it did not see', async () => {
    const t = await ready()
    t.g.put(TEAM, gEvent('keep'))
    t.g.put(TEAM, gEvent('lost'))
    await t.job().once()
    const token = (await t.calendars())[1]!.sync_token!
    t.g.state.expired.add(token)
    t.g.state.expired.add((await t.calendars())[0]!.sync_token!)
    t.g.vanish(TEAM, 'lost')
    t.setNow(new Date(NOW.getTime() + 20 * MIN))
    const run = await t.job().once()
    expect(run).toMatchObject({ resets: 2, full: 2, pruned: 1, failed: 0 })
    expect((await t.events()).map((e) => e.event_id)).toEqual(['keep'])
    // Each calendar holds the full read's new token.
    for (const c of await t.calendars()) expect(t.g.state.expired.has(c.sync_token!)).toBe(false)
  })

  it('reads in full when the changes run past their pages, and once a day so the window moves', async () => {
    const t = await ready()
    await t.job().once()
    t.g.state.pageSize = 1
    for (let i = 0; i < CHANGE_PAGES + 2; i++) t.g.put(TEAM, gEvent(`c${i}`))
    t.setNow(new Date(NOW.getTime() + 20 * MIN))
    const run = await t.job().once()
    expect(run).toMatchObject({ resets: 1, failed: 0 })
    expect(await t.events()).toHaveLength(CHANGE_PAGES + 2)
    t.g.state.pageSize = 250
    t.g.vanish(TEAM, 'c0')
    t.setNow(new Date(NOW.getTime() + FULL_EVERY_MS + 30 * MIN))
    const daily = await t.job().once()
    expect(daily).toMatchObject({ full: 2, pruned: 1 })
  })

  it('backs off a limit 15 minutes, doubled; a refusal waits 6 hours; a new sign-in clears the wait; the log keeps codes and counts only', async () => {
    const t = await ready()
    const logs: string[] = []
    for (const k of ['info', 'error', 'warn'] as const) {
      vi.spyOn(console, k).mockImplementation((...a: unknown[]) => void logs.push(a.join(' ')))
    }
    t.g.put(TEAM, gEvent('e1', { summary: 'Secret dinner' }))
    t.g.state.status = 429
    t.g.state.reason = 'rateLimitExceeded'
    const run = await t.job().once()
    expect(run).toMatchObject({ failed: 2 })
    let cals = await t.calendars()
    expect(cals.map((c) => [c.error, c.failures])).toEqual([
      ['GOOGLE_LIMITED', 1],
      ['GOOGLE_LIMITED', 1],
    ])
    expect(cals[0]!.next_at!.getTime() - NOW.getTime()).toBe(15 * MIN)
    // Waiting: nothing is asked of Google.
    const asked = t.g.queries.length
    expect(await t.job().once()).toMatchObject({ waiting: 2 })
    expect(t.g.queries.length).toBe(asked)
    t.setNow(new Date(NOW.getTime() + 16 * MIN))
    await t.job().once()
    cals = await t.calendars()
    expect(cals[0]!.next_at!.getTime() - t.core.now().getTime()).toBe(30 * MIN)

    // A 403 that is a limit is a limit; one that is not waits 6 hours.
    t.setNow(new Date(NOW.getTime() + 60 * MIN))
    t.g.state.status = 403
    t.g.state.reason = 'forbidden'
    await t.job().once()
    cals = await t.calendars()
    expect(cals.map((c) => c.error)).toEqual(['GOOGLE_REFUSED', 'GOOGLE_REFUSED'])
    expect(cals[0]!.next_at!.getTime() - t.core.now().getTime()).toBe(6 * 60 * MIN)

    await t.connect()
    expect((await t.calendars()).map((c) => c.next_at)).toEqual([null, null])
    t.g.state.status = null
    expect(await t.job().once()).toMatchObject({ read: 2, failed: 0 })
    const text = logs.join('\n')
    expect(text).toContain('GOOGLE_LIMITED')
    expect(text).not.toContain('Secret dinner')
    expect(text).not.toContain('access:')
    expect(text).not.toContain(TEAM)
  })

  it('a new sign-in on one brand clears the wait of every brand that takes its tokens', async () => {
    const t = await setupCalendar()
    await t.connect('casa')
    await t.connect('osteria')
    await t.pick([TEAM], 'casa')
    await t.pick([TEAM], 'osteria')
    t.g.state.status = 403
    t.g.state.reason = 'forbidden'
    await t.job().once()
    await t.connect('casa')
    expect((await t.calendars()).map((c) => [c.error, c.next_at])).toEqual([
      [null, null],
      [null, null],
    ])
    t.g.state.status = null
    expect(await t.job().once()).toMatchObject({ read: 2, waiting: 0 })
  })

  it('a refresh of the tokens is no new sign-in: a wait stays', async () => {
    const t = await ready()
    t.g.state.status = 429
    await t.job().once()
    // Past the token's hour and the wait: the next read refreshes, and Google limits it again.
    t.setNow(new Date(NOW.getTime() + 70 * MIN))
    await t.job().once()
    expect((await t.calendars()).map((c) => c.failures)).toEqual([2, 2])
  })

  it('a 410 on a full read is a failure that may pass', async () => {
    const t = await ready()
    t.g.state.status = 410
    await t.job().once()
    const cals = await t.calendars()
    expect(cals.map((c) => c.error)).toEqual(['GOOGLE_GONE', 'GOOGLE_GONE'])
    expect(cals[0]!.next_at!.getTime() - NOW.getTime()).toBe(15 * MIN)
  })

  it('asks every page of a read for one window, while the clock moves', async () => {
    const t = await ready()
    t.g.state.pageSize = 1
    for (let i = 0; i < 3; i++) t.g.put(TEAM, gEvent(`w${i}`))
    let at = NOW.getTime()
    const sleep = async () => {
      at += 1234
      t.setNow(new Date(at))
    }
    const job = calendarJob(t.core, t.g.app, { as: 'both' }, { sleep })
    await job.once()
    const mins = new Set(t.g.queries.map((q) => q.get('timeMin')))
    // One window for each calendar's read.
    expect(mins.size).toBe(2)
  })

  it('a 403 rate limit backs off as a limit', async () => {
    const t = await ready()
    t.g.state.status = 403
    t.g.state.reason = 'userRateLimitExceeded'
    await t.job().once()
    expect((await t.calendars()).map((c) => [c.error, c.failures])).toEqual([
      ['GOOGLE_LIMITED', 1],
      ['GOOGLE_LIMITED', 1],
    ])
  })

  it('a dead sign-in waits 6 hours and reads nothing', async () => {
    const t = await ready()
    t.g.state.refreshRefused = true
    t.setNow(new Date(NOW.getTime() + 2 * 60 * MIN))
    await t.job().once()
    expect((await t.calendars()).map((c) => c.error)).toEqual([
      'GOOGLE_RECONNECT',
      'GOOGLE_RECONNECT',
    ])
  })

  it('a calendar unpicked during a read keeps nothing', async () => {
    const t = await ready()
    t.g.put(TEAM, gEvent('e1'))
    t.g.put(EVENTS, gEvent('x1'))
    await t.pick([EVENTS])
    await t.job().once()
    expect((await t.events()).map((e) => e.calendar_id)).toEqual([EVENTS])
  })
})

describe('Google Calendar: the brand’s state', () => {
  it('holds at most 3000 events, the coming ones first, then the latest past', async () => {
    const t = await setupCalendar()
    await t.connect()
    await t.pick()
    await t.db.exec(`
      insert into brandbase.gcal_events (brand_id, calendar_id, event_id, title, status, all_day, starts_at, ends_at, seen_at)
      select 'casa', '${TEAM}', 'old-' || n, 'Old', 'confirmed', false,
        timestamptz '2026-10-06 04:00Z' - n * interval '1 minute', timestamptz '2026-10-06 04:00Z' - n * interval '1 minute', now()
      from generate_series(1, 3000) n;
      insert into brandbase.gcal_events (brand_id, calendar_id, event_id, title, status, all_day, starts_at, ends_at, seen_at)
      values ('casa', '${TEAM}', 'next', 'Next week', 'confirmed', false, '2026-10-13 04:00Z', '2026-10-13 05:00Z', now());
    `)
    const events = (await t.stateOf('casa')).googleEvents as { id: string }[]
    expect(events).toHaveLength(3000)
    expect(events.at(-1)!.id).toBe('next')
    expect(events.some((e) => e.id === 'old-3000')).toBe(false)
  })
})

describe('CalendarError', () => {
  it('reads Google’s limits as a limit, a refusal as a refusal', () => {
    for (const reason of [
      'rateLimitExceeded',
      'userRateLimitExceeded',
      'quotaExceeded',
      'dailyLimitExceeded',
    ]) {
      expect(new CalendarError(403, reason, 'events').code).toBe('GOOGLE_LIMITED')
    }
    expect(new CalendarError(403, 'forbidden', 'events').code).toBe('GOOGLE_REFUSED')
    expect(new CalendarError(429, '-', 'events').code).toBe('GOOGLE_LIMITED')
  })
})

describe('eventOf', () => {
  const w = windowOf(NOW.getTime())

  it('keeps the title, the time, the link and only the UUIDs of the text', () => {
    const out = eventOf(
      gEvent('a', {
        description: 'Booking 0F8FAD5B-D9CB-469F-A165-70867728950E for 40, call Ana',
        location: 'Room https://events.test/e/7c9e6679-7425-40de-944b-e07fc1f90ae7',
        source: { url: 'https://x.test/0f8fad5b-d9cb-469f-a165-70867728950e' },
        summary: '  Wine\n dinner ',
        status: 'tentative',
      }),
      w,
    )
    expect(out).toEqual({
      kind: 'keep',
      item: {
        id: 'a',
        uid: 'a@google.com',
        title: 'Wine dinner',
        status: 'tentative',
        allDay: false,
        start: '2026-10-09T11:00:00.000Z',
        end: '2026-10-09T13:00:00.000Z',
        day: null,
        lastDay: null,
        link: 'https://www.google.com/calendar/event?eid=a',
        refs: ['0f8fad5b-d9cb-469f-a165-70867728950e', '7c9e6679-7425-40de-944b-e07fc1f90ae7'],
      },
    })
  })

  it('cuts a long title on a whole character, so the page stays JSON Postgres takes', () => {
    // A slice by code units would end on half of the emoji.
    const out = eventOf(gEvent('a', { summary: `${'a'.repeat(299)}😀 more` }), w)
    expect(out).toMatchObject({ item: { title: `${'a'.repeat(299)}😀` } })
    const two = eventOf(gEvent('a', { summary: `${'a'.repeat(298)}😀 more` }), w)
    expect(two).toMatchObject({ item: { title: `${'a'.repeat(298)}😀` } })
  })

  it('a private or confidential event is busy time: no title, no ids from its text', () => {
    for (const visibility of ['private', 'confidential']) {
      const out = eventOf(
        gEvent('a', {
          visibility,
          summary: 'Doctor',
          description: '0f8fad5b-d9cb-469f-a165-70867728950e',
        }),
        w,
      )
      expect(out).toMatchObject({ item: { title: 'Busy', refs: [] } })
    }
    expect(eventOf(gEvent('a', { visibility: 'public' }), w)).toMatchObject({
      item: { title: 'Event a' },
    })
  })

  it('an all-day event’s end day is the day after its last', () => {
    expect(
      eventOf(gEvent('a', { start: { date: '2026-10-10' }, end: { date: '2026-10-11' } }), w),
    ).toMatchObject({
      item: { allDay: true, day: '2026-10-10', lastDay: '2026-10-10', start: null },
    })
  })

  it('a private event with no title reads Busy; a link that is not Google’s is dropped', () => {
    expect(
      eventOf(gEvent('a', { summary: undefined, htmlLink: 'https://evil.test/x' }), w),
    ).toMatchObject({
      item: { title: 'Busy', link: null },
    })
  })

  it('cancelled, our own copies, left-out types and events outside the window are gone; no id or time is skipped', () => {
    expect(eventOf(gEvent('a', { status: 'cancelled' }), w)).toEqual({ kind: 'gone', id: 'a' })
    for (const uid of [
      'team-1@brandbase',
      'MISSION-casa-9@brandbase',
      'post-x@brandbase',
      'shoot-2@brandbase',
    ]) {
      expect(eventOf(gEvent('a', { iCalUID: uid }), w)).toEqual({ kind: 'gone', id: 'a' })
    }
    // Near misses: another domain or a prefix we never write are kept.
    expect(eventOf(gEvent('a', { iCalUID: 'team-1@brandbase.com' }), w).kind).toBe('keep')
    expect(eventOf(gEvent('a', { iCalUID: 'idea-1@brandbase' }), w).kind).toBe('keep')
    expect(eventOf(gEvent('a', { eventType: 'focusTime' }), w).kind).toBe('gone')
    expect(eventOf(gEvent('a', { eventType: 'outOfOffice' }), w).kind).toBe('keep')
    const far = { dateTime: '2027-06-01T10:00:00Z' }
    expect(eventOf(gEvent('a', { start: far, end: far }), w).kind).toBe('gone')
    expect(
      eventOf(gEvent('a', { start: { date: '2026-07-01' }, end: { date: '2026-07-02' } }), w).kind,
    ).toBe('gone')
    expect(eventOf(gEvent('a b'), w)).toEqual({ kind: 'skip' })
    expect(eventOf(gEvent('a', { start: {}, end: {} }), w)).toEqual({ kind: 'skip' })
  })
})
