import { createCore } from '@brandfactory/core/src/app'
import { resetGuestLimits } from '@brandfactory/core/src/guest'
import { beforeEach, describe, expect, it } from 'vitest'
import { calendarFeedRoutes, resetCalendarMisses } from './calendar-feed'
import { escapeText, fold, icsOf, type FeedItem } from './ics'
import { testCore } from './test-core'

/** The feed's lines as a calendar app reads them: CRLF ends, folded lines joined again. */
function unfolded(text: string): string[] {
  expect(text.endsWith('\r\n')).toBe(true)
  // No bare line feed: every line ends in CRLF.
  expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/)
  const raw = text.slice(0, -2).split('\r\n')
  for (const line of raw) expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75)
  return raw.reduce<string[]>((out, line) => {
    if (line.startsWith(' ')) out[out.length - 1] += line.slice(1)
    else out.push(line)
    return out
  }, [])
}

/** Each VEVENT as its properties, by name (with parameters), after a check the blocks nest. */
function events(text: string): Array<Record<string, string>> {
  const lines = unfolded(text)
  expect(lines[0]).toBe('BEGIN:VCALENDAR')
  expect(lines.at(-1)).toBe('END:VCALENDAR')
  const out: Array<Record<string, string>> = []
  let current: Record<string, string> | null = null
  for (const line of lines.slice(1, -1)) {
    const at = line.indexOf(':')
    expect(at).toBeGreaterThan(0)
    const [name, value] = [line.slice(0, at), line.slice(at + 1)]
    if (line === 'BEGIN:VEVENT') {
      expect(current).toBeNull()
      current = {}
    } else if (line === 'END:VEVENT') {
      expect(current).not.toBeNull()
      for (const key of ['UID', 'DTSTAMP', 'SUMMARY']) expect(current).toHaveProperty(key)
      out.push(current!)
      current = null
    } else if (current) {
      current[name] = value
    }
  }
  expect(current).toBeNull()
  return out
}

const item = (over: Partial<FeedItem>): FeedItem => ({
  uid: 'post-1',
  kind: 'post',
  brand: 'casa',
  brandName: 'Casa Vostra',
  title: 'Reel: The crust',
  place: null,
  start: '2026-10-12T10:00:00.000Z',
  end: null,
  day: null,
  lastDay: null,
  updated: '2026-10-01T00:00:00.000Z',
  ...over,
})

describe('the iCalendar text', () => {
  it('escapes text and folds long lines without cutting a character', () => {
    expect(escapeText('a\\b; c, d\ne')).toBe('a\\\\b\\; c\\, d\\ne')
    // Control characters the format does not allow go; a tab stays.
    expect(escapeText('bell\u0007 nul\u0000 del\u007f\ttab')).toBe('bell nul del\ttab')
    const long = `SUMMARY:${'é'.repeat(80)}`
    const folded = fold(long)
    for (const line of folded.split('\r\n')) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75)
    }
    expect(
      folded
        .split('\r\n')
        .map((l, i) => (i === 0 ? l : l.slice(1)))
        .join(''),
    ).toBe(long)
  })

  it('writes a post for 30 minutes, an all-day event to the day after its last, and skips an item with no time', () => {
    const text = icsOf(
      [
        item({}),
        item({
          uid: 'team-1',
          kind: 'event',
          title: 'Harvest, weekend',
          start: null,
          day: '2026-10-31',
          lastDay: '2026-11-01',
        }),
        item({
          uid: 'shoot-1',
          kind: 'shoot',
          title: 'Pasta',
          place: 'Raffles City; L2',
          start: '2026-10-08T02:00:00.000Z',
          end: '2026-10-08T02:00:00.000Z',
        }),
        item({ uid: 'team-2', kind: 'event', start: null, day: null }),
      ],
      new Date('2026-10-06T04:00:00Z'),
    )
    const [post, event, shoot, ...rest] = events(text)
    expect(rest).toEqual([])
    expect(post).toMatchObject({
      UID: 'post-1@brandbase',
      DTSTART: '20261012T100000Z',
      DTEND: '20261012T103000Z',
      SUMMARY: 'Casa Vostra · Reel: The crust',
      CATEGORIES: 'Post',
    })
    expect(event).toMatchObject({
      'DTSTART;VALUE=DATE': '20261031',
      'DTEND;VALUE=DATE': '20261102',
      SUMMARY: 'Casa Vostra · Harvest\\, weekend',
    })
    // An end at its start is an hour long.
    expect(shoot).toMatchObject({
      DTEND: '20261008T030000Z',
      SUMMARY: 'Casa Vostra · Shoot: Pasta',
      LOCATION: 'Raffles City\\; L2',
    })
  })
})

describe('GET /calendar/<token>.ics', () => {
  beforeEach(() => {
    resetGuestLimits()
    resetCalendarMisses()
  })

  async function setup() {
    const t = await testCore()
    const app = createCore(t.core)
    app.route('/', calendarFeedRoutes(t.core))
    const op = async (op: string, input: unknown, token = 'member') => {
      const res = await app.request(`/ops/brandbase/${op}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      return { status: res.status, data: (await res.json()) as Record<string, string> }
    }
    return { ...t, app, op }
  }

  it("serves the person's shoots, events and scheduled posts of every brand they reach, and nothing once the link is new", async () => {
    const { app, op, db } = await setup()
    await op('shoot.create', {
      brand: 'casa',
      id: 'sh1',
      title: 'Pasta',
      origin: 'manual',
      day: '2026-10-08',
      start: '10:00',
      end: '14:00',
      place: 'Raffles City',
    })
    await op('event.create', { brand: 'osteria', id: 'ev1', name: 'Opening', day: '2026-10-10' })
    // Company B's shoot, which member does not reach, and a draft, which is no scheduled post.
    await db.exec(
      `insert into brandbase.shoots (id, brand_id, title, day, start, "end", origin)
       values ('sh2', 'temper', 'Steak', '2026-10-08', '12:00', '17:00', 'manual');
       insert into brandbase.posts (id, brand_id, format, hook, day, time, channels, marked)
       values ('p1', 'casa', 'reel', 'The crust', '2026-10-12', '18:00', '{ig}', 'scheduled'),
         ('p2', 'casa', 'reel', 'Not yet', '2026-10-12', '12:00', '{ig}', null)`,
    )
    const made = await op('calendar.link_reset', {})
    expect(made.status).toBe(200)
    const token = made.data.token!
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    // Only the hash is stored.
    const [row] = await db.query<{ token_hash: string }>(
      "select token_hash from brandbase.calendar_feeds where user_id = 'member'",
    )
    expect(row!.token_hash).not.toContain(token)

    const res = await app.request(`/calendar/${token}.ics`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8')
    const got = events(await res.text())
    expect(got.map((e) => e.SUMMARY)).toEqual([
      'Casa Vostra · Shoot: Pasta',
      'Osteria · Opening',
      'Casa Vostra · Reel: The crust',
    ])
    expect(got[0]).toMatchObject({ DTSTART: '20261008T020000Z', LOCATION: 'Raffles City' })

    // A new link: the old address stops at once.
    const again = await op('calendar.link_reset', {})
    expect((await app.request(`/calendar/${token}.ics`)).status).toBe(404)
    expect((await app.request(`/calendar/${again.data.token}.ics`)).status).toBe(200)
  })

  it("counts reads per feed, so one calendar server reading many feeds never runs out of another's", async () => {
    const { app, op } = await setup()
    const a = (await op('calendar.link_reset', {})).data.token!
    const b = (await op('calendar.link_reset', {}, 'owner')).data.token!
    const from = { headers: { 'fly-client-ip': '66.249.0.1' } }
    for (let i = 0; i < 30; i++) {
      expect((await app.request(`/calendar/${a}.ics`, from)).status).toBe(200)
    }
    // Feed A has had its minute's reads; feed B, from the same server, has all of its own.
    expect((await app.request(`/calendar/${a}.ics`, from)).status).toBe(429)
    expect((await app.request(`/calendar/${b}.ics`, from)).status).toBe(200)
  })

  it('refuses an address at once after 60 guesses in a minute, and keeps serving the feeds of others', async () => {
    const { app, op } = await setup()
    const real = (await op('calendar.link_reset', {})).data.token!
    const guesser = { headers: { 'fly-client-ip': '203.0.113.9' } }
    for (let i = 0; i < 60; i++) {
      const guess = `${String(i).padStart(2, '0')}${'x'.repeat(41)}`
      expect((await app.request(`/calendar/${guess}.ics`, guesser)).status).toBe(404)
    }
    // The 61st guess, and even a real feed, from that address: refused before the database.
    expect((await app.request(`/calendar/${'y'.repeat(43)}.ics`, guesser)).status).toBe(429)
    expect((await app.request(`/calendar/${real}.ics`, guesser)).status).toBe(429)
    // Another address reads the real feed.
    const other = { headers: { 'fly-client-ip': '66.249.0.1' } }
    expect((await app.request(`/calendar/${real}.ics`, other)).status).toBe(200)
  })

  it('answers 404 for a token that opens nothing, one too short, and a person who lost their access', async () => {
    const { app, op, db } = await setup()
    expect((await app.request(`/calendar/${'x'.repeat(43)}.ics`)).status).toBe(404)
    expect((await app.request('/calendar/short.ics')).status).toBe(404)
    const { data } = await op('calendar.link_reset', {})
    expect((await app.request(`/calendar/${data.token}`)).status).toBe(404)
    await db.exec("update brandbase.users set deactivated_at = now() where id = 'member'")
    expect((await app.request(`/calendar/${data.token}.ics`)).status).toBe(404)
  })
})
