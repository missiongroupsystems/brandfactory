import { createCore } from '@brandfactory/core/src/app'
import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { describe, expect, it } from 'vitest'
import {
  coverOf,
  type LaunchpadCalendar,
  fitted,
  launchpadCalendarRoutes,
  launchpadFromEnv,
} from './launchpad-calendar'
import { testCore } from './test-core'

const KEY = 'l'.repeat(40)
const AGENT = 'owner/launchpad'
const WEB = 'https://brandbase.example.com'
const CFG: LaunchpadCalendar = { secret: KEY, as: AGENT, web: WEB }
const LAUNCHPAD_OPS = [
  'launchpad.calendars',
  'launchpad.window',
  'launchpad.fingerprint',
  'launchpad.item',
  'launchpad.seen',
]
const WINDOW = 'from=2026-09-01&to=2026-12-31'

/**
 * The core with Launchpad's routes, Launchpad's agent acting for casa's owner with the one move
 * it needs and listed as a reader, and on casa a team event, a post and a shoot with two people,
 * one with an email.
 */
async function setUp(
  cfg: LaunchpadCalendar | null = CFG,
  reader = true,
  files?: Parameters<typeof testCore>[1],
) {
  const t = await testCore(undefined, files)
  const app = createCore(t.core)
  app.route('/', launchpadCalendarRoutes(t.core, cfg ?? undefined))
  await addPrincipal(t.db, AGENT, 'owner')
  await setLoadout(t.db, AGENT, 'brandbase', ['launchpad.person'])
  // A person of the other company, with the calendar's moves.
  await addPrincipal(t.db, 'b-owner')
  await setLoadout(t.db, 'b-owner', 'brandbase', LAUNCHPAD_OPS)
  if (reader) await t.db.exec(`insert into brandbase.launchpad_readers (agent) values ('${AGENT}')`)
  await t.db.exec(`
    insert into brandbase.team_events (id, brand_id, name, day, last_day) values ('ev1', 'casa', 'Wine night', '2026-10-09', '2026-10-09');
    insert into brandbase.posts (id, brand_id, format, hook, day, time, channels) values ('p1', 'casa', 'reel', 'Truffle week', '2026-10-10', '18:30', '{ig,tt}');
    insert into brandbase.shoots (id, brand_id, title, day, start, "end", place, origin) values ('s1', 'casa', 'Truffle shoot', '2026-10-20', '12:00', '17:00', 'Dempsey', 'planned');
    insert into brandbase.crew (id, shoot_id, brand_id, name, role, email, position) values
      ('c1', 's1', 'casa', 'Giulia', 'Videographer', 'giulia@example.com', 0),
      ('c2', 's1', 'casa', 'Marco', 'Chef', null, 1);
  `)
  async function send(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
    key: string | null = KEY,
  ) {
    const res = await app.request(path, {
      method,
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(key !== null && { 'x-launchpad-secret': key }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, data: (text ? JSON.parse(text) : null) as any }
  }
  const items = (user = 'member@example.com', cursor = '') =>
    send(
      'GET',
      `/launchpad/items?user=${encodeURIComponent(user)}&calendar=casa&${WINDOW}&cursor=${encodeURIComponent(cursor)}`,
    )
  return { ...t, send, items }
}

describe("Launchpad's calendar routes", () => {
  it('answers 503 unset, 401 without the key, and 403 for an email no active person has', async () => {
    expect(
      (await (await setUp(null)).send('GET', '/launchpad/calendars?user=member@example.com'))
        .status,
    ).toBe(503)
    const t = await setUp()
    expect(
      (await t.send('GET', '/launchpad/calendars?user=member@example.com', undefined, null)).status,
    ).toBe(401)
    expect(
      (
        await t.send(
          'GET',
          '/launchpad/calendars?user=member@example.com',
          undefined,
          'x'.repeat(40),
        )
      ).status,
    ).toBe(401)
    for (const user of ['gone@example.com', 'nobody@example.com']) {
      expect(await t.send('GET', `/launchpad/calendars?user=${user}`)).toMatchObject({
        status: 403,
        data: { code: 'refused' },
      })
    }
    expect((await t.send('GET', '/launchpad/calendars?user=not-an-email')).status).toBe(400)
  })

  it('finds nobody when the agent is not listed as a reader: it reads no address but its own', async () => {
    const t = await setUp(CFG, false)
    expect((await t.send('GET', '/launchpad/calendars?user=member@example.com')).status).toBe(403)
  })

  it('lists the brands the named person reaches, whoever the agent acts for', async () => {
    const t = await setUp()
    const a = await t.send('GET', '/launchpad/calendars?user=MEMBER@example.com')
    expect(a.status).toBe(200)
    expect(a.data.calendars.map((c: { id: string }) => c.id)).toEqual(['casa', 'osteria'])
    expect(a.data.calendars[0]).toEqual({
      id: 'casa',
      name: 'Casa Vostra',
      time_zone: 'Asia/Singapore',
      types: [
        { key: 'post', name: 'Posts' },
        { key: 'event', name: 'Team events' },
        { key: 'shoot', name: 'Shoots' },
      ],
    })
    const b = await t.send('GET', '/launchpad/calendars?user=b-owner@example.com')
    expect(b.data.calendars.map((c: { id: string }) => c.id)).toEqual(['temper'])
  })

  it('reads the window with each item on the web app, then a page with nothing until something changes', async () => {
    const t = await setUp()
    const first = await t.items()
    expect(first.status).toBe(200)
    expect(first.data.has_more).toBe(false)
    expect(first.data.next_cursor).toMatch(/^f~[0-9a-f]{32}$/)
    expect(first.data.items.map((i: { key: string }) => i.key)).toEqual([
      'event:ev1',
      'post:p1',
      'shoot:s1',
    ])
    expect(first.data.items[2]).toMatchObject({
      type: 'shoot',
      version: 1,
      deleted: false,
      all_day: false,
      day: '2026-10-20',
      last_day: '2026-10-20',
      start: '12:00',
      end: '17:00',
      location: 'Dempsey',
      path: '/shoot/s1?brand=casa',
      open_url: `${WEB}/shoot/s1?brand=casa`,
      people: [
        { id: 'c1', name: 'Giulia', email: 'giulia@example.com', invited_at: null, reply: null },
        { id: 'c2', name: 'Marco', email: null },
      ],
      invited_by: null,
    })
    expect(first.data.items[1]).toMatchObject({
      detail: 'Reel · Instagram, TikTok',
      start: '18:30',
      end: null,
      thumb: null,
    })
    // The first read marks the brand linked; the next read in the hour writes nothing.
    const seen = async () =>
      (
        await t.db.query<{ at: string | null }>(
          `select launchpad_seen_at::text as at from brandbase.brands where id = 'casa'`,
        )
      )[0]!.at
    expect(await seen()).not.toBeNull()

    const quiet = await t.items('member@example.com', first.data.next_cursor)
    expect(quiet).toEqual({
      status: 200,
      data: { items: [], next_cursor: first.data.next_cursor, has_more: false },
    })

    // A crew member's answer changes the shoot's item, so the place is no longer good.
    await t.db.exec(`update brandbase.crew set reply = 'going' where id = 'c2'`)
    expect(await t.items('member@example.com', first.data.next_cursor)).toMatchObject({
      status: 410,
      data: { code: 'cursor_expired' },
    })
    expect((await t.items('member@example.com', 'nonsense')).status).toBe(410)
    // Another company's person reaches no such calendar.
    expect(await t.items('b-owner@example.com')).toMatchObject({
      status: 404,
      data: { code: 'calendar_gone' },
    })
  })

  it("sends a post's cover as the core's own signed address, never the key or the host the post names", async () => {
    const files = { publicUrl: 'https://core.example', secret: 's'.repeat(32) } as never
    const t = await setUp(CFG, true, files)
    const key = 'brandbase/00000000-0000-4000-8000-0000000000a1.jpg'
    await t.db.exec(`insert into brandbase.media (id, brand_id, storage_key, kind, mime, bytes)
      values ('m1', 'casa', '${key}', 'photo', 'image/jpeg', 10)`)
    await t.db.exec(
      `update brandbase.posts set media = '[{"src": "https://elsewhere.example/files/${'A'.repeat(43)}/${key}#photo", "kind": "photo", "mediaId": "m1"}]'::jsonb where id = 'p1'`,
    )
    const read = await t.items()
    expect(read.status).toBe(200)
    const post = read.data.items.find((i: { key: string }) => i.key === 'post:p1')
    expect(post.thumb).toMatch(
      /^https:\/\/core\.example\/files\/[A-Za-z0-9_-]{43}\/brandbase\/0{8}-0{4}-4000-8000-0{10}a1\.jpg#photo$/,
    )
  })

  it('reads a long window in pages of 500, the place carrying the first page fingerprint', async () => {
    const t = await setUp()
    await t.db.exec(`insert into brandbase.posts (id, brand_id, format, hook, day, channels)
      select 'q' || lpad(n::text, 3, '0'), 'casa', 'reel', 'Reel ' || n, '2026-11-01'::date + (n % 40), '{ig}'
      from generate_series(1, 520) n`)
    const one = await t.items()
    expect(one.data.items).toHaveLength(500)
    expect(one.data.has_more).toBe(true)
    expect(one.data.next_cursor).toMatch(/^w~[0-9a-f]{32}~post:q/)
    const two = await t.items('member@example.com', one.data.next_cursor)
    expect(two.data.has_more).toBe(false)
    expect(two.data.items.length).toBe(523 - 500)
    expect(two.data.next_cursor).toBe(`f~${one.data.next_cursor.split('~')[1]}`)
  })

  it('takes an edit of a team event or a shoot against the version Launchpad saw, and answers the item as it now is', async () => {
    const t = await setUp()
    const ev = await t.send('POST', '/launchpad/items?user=member@example.com&calendar=casa', {
      key: 'event:ev1',
      version: 1,
      title: 'Wine dinner',
      all_day: false,
      day: '2026-10-11',
      last_day: '2026-10-11',
      start: '19:00',
      end: '22:00',
      location: null,
    })
    expect(ev).toMatchObject({
      status: 200,
      data: {
        item: {
          key: 'event:ev1',
          version: 2,
          title: 'Wine dinner',
          start: '19:00',
          open_url: `${WEB}/?brand=casa`,
        },
      },
    })
    // The same version again lost to the edit above: 409 with the item as it now is.
    const stale = await t.send('POST', '/launchpad/items?user=member@example.com&calendar=casa', {
      key: 'event:ev1',
      version: 1,
      title: 'Late',
      all_day: true,
      day: '2026-10-11',
      last_day: '2026-10-11',
      start: null,
      end: null,
      location: null,
    })
    expect(stale).toMatchObject({
      status: 409,
      data: { code: 'stale', item: { version: 2, title: 'Wine dinner' } },
    })

    const shoot = (extra: Record<string, unknown>) =>
      t.send('POST', '/launchpad/items?user=owner@example.com&calendar=casa', {
        key: 'shoot:s1',
        version: 1,
        title: 'Truffle shoot',
        all_day: false,
        day: '2026-10-21',
        last_day: '2026-10-21',
        start: '10:00',
        end: '12:00',
        location: 'Tanglin',
        ...extra,
      })
    for (const bad of [
      { all_day: true },
      { last_day: '2026-10-22' },
      { end: '23:45' },
      { end: '09:00' },
    ]) {
      expect(await shoot(bad)).toMatchObject({ status: 422, data: { code: 'shape' } })
    }
    expect(await shoot({})).toMatchObject({
      status: 200,
      data: {
        item: {
          version: 2,
          day: '2026-10-21',
          location: 'Tanglin',
          people: [{ id: 'c1' }, { id: 'c2' }],
        },
      },
    })
    // A post goes one way; an item that is not there is not found, and the client takes it as gone.
    expect(await shoot({ key: 'post:p1' })).toMatchObject({ status: 422 })
    expect(await shoot({ key: 'shoot:nope' })).toMatchObject({
      status: 404,
      data: { code: 'not_found' },
    })
  })

  it('deletes a team event or a shoot only at the version Launchpad saw', async () => {
    const t = await setUp()
    const remove = (key: string, version: number) =>
      t.send('POST', '/launchpad/items/remove?user=member@example.com&calendar=casa', {
        key,
        version,
      })
    expect(await remove('shoot:s1', 2)).toMatchObject({
      status: 409,
      data: { code: 'stale', item: { version: 1 } },
    })
    expect(await remove('shoot:s1', 1)).toEqual({ status: 200, data: { ok: true } })
    expect(await remove('shoot:s1', 1)).toMatchObject({ status: 404, data: { code: 'not_found' } })
    expect(await remove('event:ev1', 1)).toEqual({ status: 200, data: { ok: true } })
    expect(await remove('post:p1', 1)).toMatchObject({ status: 422 })
    expect((await t.items()).data.items.map((i: { key: string }) => i.key)).toEqual(['post:p1'])
  })

  it('keeps a reply for the person on the shoot with that email', async () => {
    const t = await setUp()
    const reply = (body: Record<string, unknown>) =>
      t.send('POST', '/launchpad/replies?user=owner@example.com&calendar=casa', body)
    expect(await reply({ key: 'shoot:s1', email: 'Giulia@example.com', reply: 'cant' })).toEqual({
      status: 200,
      data: { ok: true },
    })
    const rows = await t.db.query<{ reply: string | null }>(
      `select reply from brandbase.crew where id = 'c1'`,
    )
    expect(rows[0]!.reply).toBe('cant')
    expect(
      await reply({ key: 'shoot:s1', email: 'marco@example.com', reply: 'going' }),
    ).toMatchObject({ status: 404 })
    expect(
      await reply({ key: 'shoot:s1', email: 'giulia@example.com', reply: 'maybe' }),
    ).toMatchObject({ status: 400 })
    expect(
      await reply({ key: 'event:ev1', email: 'giulia@example.com', reply: 'going' }),
    ).toMatchObject({ status: 400 })
  })
  it('keeps what Launchpad could not do for a shoot, a deleted one by the title it sends, and clears it', async () => {
    const t = await setUp()
    const tell = (body: Record<string, unknown>) =>
      t.send('POST', '/launchpad/problems?user=owner@example.com&calendar=casa', body)
    const stored = () =>
      t.db.query<{ item_key: string; problem: string; who: string | null; title: string | null }>(
        `select item_key, problem, who, title from brandbase.launchpad_problems order by item_key`,
      )
    expect(await tell({ key: 'shoot:s1', problem: 'no_google', who: ' Pranav ' })).toEqual({
      status: 200,
      data: { ok: true },
    })
    expect(
      await tell({
        key: 'shoot:gone',
        problem: 'cancel_stuck',
        title: 'Old shoot',
        day: '2026-10-22',
      }),
    ).toEqual({ status: 200, data: { ok: true } })
    expect(await stored()).toEqual([
      { item_key: 'shoot:gone', problem: 'cancel_stuck', who: null, title: 'Old shoot' },
      { item_key: 'shoot:s1', problem: 'no_google', who: 'Pranav', title: expect.any(String) },
    ])
    expect(await tell({ key: 'shoot:s1', problem: null })).toEqual({
      status: 200,
      data: { ok: true },
    })
    expect((await stored()).map((r) => r.item_key)).toEqual(['shoot:gone'])
    // Only a shoot, only a problem Brand Base knows.
    expect(await tell({ key: 'event:ev1', problem: 'not_made' })).toMatchObject({ status: 400 })
    expect(await tell({ key: 'shoot:s1', problem: 'lost' })).toMatchObject({ status: 400 })
    expect(await tell({ key: 'shoot:s1' })).toMatchObject({ status: 400 })
  })
})

describe('text past what Launchpad holds', () => {
  it('sends a post’s cover signed on this core, never a host from the post, and none elsewhere', () => {
    const post = { key: 'post:p1', type: 'post' as const, deleted: false, title: 'Reel' }
    const key = 'brandbase/00000000-0000-4000-8000-0000000000a1.jpg'
    expect(fitted({ ...post, thumb: `${key}#photo` }).thumb).toBe(`${key}#photo`)
    expect(fitted({ ...post, thumb: `${key}#video` }).thumb).toBe(`${key}#video`)
    expect(
      fitted({ ...post, thumb: `https://tracker.example/files/${'A'.repeat(43)}/${key}#photo` })
        .thumb,
    ).toBeNull()
    expect(fitted({ ...post, thumb: 'javascript:alert(1)' }).thumb).toBeNull()
    expect(fitted({ ...post, thumb: `${key}#photo x` }).thumb).toBeNull()
    expect(fitted(post).thumb).toBeNull()
    // A shoot or a team event carries no cover at all.
    expect(
      'thumb' in
        fitted({
          key: 'shoot:s1',
          type: 'shoot',
          deleted: false,
          title: 'S',
          thumb: `${key}#photo`,
        }),
    ).toBe(false)
    const files = { publicUrl: 'https://core.example', secret: 's'.repeat(32) } as never
    expect(coverOf(files, `${key}#video`)).toMatch(
      /^https:\/\/core\.example\/files\/[A-Za-z0-9_-]{43}\/brandbase\/0{8}-0{4}-4000-8000-0{10}a1\.jpg#video$/,
    )
    expect(coverOf(undefined, `${key}#photo`)).toBeNull()
  })

  it('cuts each item to Launchpad’s caps by UTF-16 units, never inside an emoji, and keeps the whole title on a write back', async () => {
    const t = await setUp()
    // 300 characters for Postgres, 450 units for JavaScript: one emoji is two units.
    const hook = '🍝a'.repeat(150)
    const long = `Truffle ${'shoot '.repeat(80)}`.trim()
    await t.db.exec(`
      update brandbase.posts set hook = '${hook}' where id = 'p1';
      update brandbase.team_events set name = E'\\n\\u00a0' where id = 'ev1';
      update brandbase.shoots set title = '${long}' where id = 's1';
      update brandbase.crew set name = '${'🎬'.repeat(150)}' where id = 'c1';
    `)
    const read = await t.items()
    expect(read.status).toBe(200)
    const [ev, post, shoot] = read.data.items
    expect(ev.title).toBe('Team event')
    expect(post.title.length).toBeLessThanOrEqual(300)
    expect(post.title).toBe(hook.slice(0, 300))
    expect(shoot.title.length).toBe(300)
    expect(shoot.people[0].name.length).toBe(200)
    // No half of a surrogate pair at the cut.
    expect(/[\uD800-\uDBFF]$/.test(shoot.people[0].name)).toBe(false)

    // Launchpad moves the shoot and sends the cut title back: the whole title stays.
    const moved = await t.send('POST', '/launchpad/items?user=member@example.com&calendar=casa', {
      key: 'shoot:s1',
      version: 1,
      title: shoot.title,
      all_day: false,
      day: '2026-10-22',
      last_day: '2026-10-22',
      start: '10:00',
      end: '12:00',
      location: null,
    })
    expect(moved.status).toBe(200)
    const rows = await t.db.query<{ title: string }>(
      `select title from brandbase.shoots where id = 's1'`,
    )
    expect(rows[0]!.title).toBe(long)
  })

  it('refuses a day that is not on the calendar, and answers a stale edit whose item will not read without a 500', async () => {
    const t = await setUp()
    expect(
      (
        await t.send(
          'GET',
          '/launchpad/items?user=member@example.com&calendar=casa&from=2026-13-45&to=2026-12-31',
        )
      ).status,
    ).toBe(400)
    const bad = await t.send('POST', '/launchpad/items?user=member@example.com&calendar=casa', {
      key: 'event:ev1',
      version: 1,
      title: 'X',
      all_day: true,
      day: '2026-02-30',
      last_day: '2026-02-30',
      start: null,
      end: null,
      location: null,
    })
    expect(bad).toMatchObject({ status: 422, data: { code: 'shape' } })
  })
})

describe('launchpadFromEnv', () => {
  it('takes all three or none, a long key and an https origin', () => {
    expect(launchpadFromEnv({})).toBeUndefined()
    expect(
      launchpadFromEnv({
        LAUNCHPAD_SECRET: KEY,
        LAUNCHPAD_AS: AGENT,
        LAUNCHPAD_WEB_URL: 'https://brandbase.example.com/',
      }),
    ).toEqual({ secret: KEY, as: AGENT, web: 'https://brandbase.example.com' })
    expect(() => launchpadFromEnv({ LAUNCHPAD_SECRET: KEY })).toThrow(/LAUNCHPAD_AS/)
    expect(() =>
      launchpadFromEnv({
        LAUNCHPAD_SECRET: 'short',
        LAUNCHPAD_AS: AGENT,
        LAUNCHPAD_WEB_URL: 'https://a.example.com',
      }),
    ).toThrow(/32 characters/)
    expect(() =>
      launchpadFromEnv({
        LAUNCHPAD_SECRET: KEY,
        LAUNCHPAD_AS: AGENT,
        LAUNCHPAD_WEB_URL: 'http://a.example.com',
      }),
    ).toThrow(/https origin/)
  })
})
