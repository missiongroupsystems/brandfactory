import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { describe, expect, it, vi } from 'vitest'
import { boardUrl, pinterestApp } from './pinterest'
import { NO_ANSWER_WORDS, REFUSED_WORDS } from './routes'
import { NOW, serve } from './test-core'

const DAY = 24 * 60 * 60 * 1000

/**
 * A stand-in for Pinterest with two accounts: the code names the account that signed in
 * (`code-casa` signs in as `acct-casa`), and each account has its own boards. Any request it does
 * not know fails the test, so nothing reaches the network.
 */
function fakePinterest() {
  const calls: string[] = []
  let refreshRefused = false
  let issued = 0
  // When on, a new grant or refresh for an account voids the tokens issued to it before, as an
  // OAuth server may: Pinterest's docs do not say whether it does.
  let voidOlder = false
  const latest: Record<string, number> = {}
  const live = (acct: string, n: number) => !voidOlder || n >= (latest[acct] ?? 0)
  /** The status Pinterest answers the boards read with, while set. */
  let boardsStatus: number | null = null
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
  const BOARDS: Record<
    string,
    { id: string; name: string; pin_count: number; owner: { username: string } }[]
  > = {
    'acct-casa': [
      { id: '111', name: 'Casa Vostra moodboard', pin_count: 2, owner: { username: 'casa' } },
      { id: '112', name: 'Shoot references', pin_count: 0, owner: { username: 'casa' } },
    ],
    'acct-other': [
      { id: '222', name: 'Another moodboard', pin_count: 4, owner: { username: 'other' } },
    ],
  }
  /** The page size each board's pins were last read with. */
  const pageSizes: Record<string, number> = {}
  /** A board's sections, once the account splits it; the board's first pin is in the first. */
  const sections: Record<string, { id: string; name: string }[]> = {}
  /** What Pinterest answers with this error status: a board's pins, or its `sections:<id>`. */
  const failing = new Map<string, number>()

  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input).replace('https://api.pinterest.com/v5', '')
    calls.push(`${init?.method ?? 'GET'} ${url}`)
    if (url === '/oauth/token') {
      const params = new URLSearchParams(String(init?.body))
      const refresh = params.get('grant_type') === 'refresh_token'
      if (refresh && refreshRefused) return json({}, 400)
      // The account rides in the token, so each call below knows whose it is.
      const acct = refresh
        ? params.get('refresh_token')!.split(':')[1]!
        : params.get('code')!.replace('code-', 'acct-')
      if (refresh && !live(acct, +params.get('refresh_token')!.split(':')[2]!)) {
        return json({}, 400)
      }
      issued++
      latest[acct] = issued
      return json({
        access_token: `access:${acct}:${issued}`,
        refresh_token: `refresh:${acct}:${issued}`,
        expires_in: 30 * 24 * 60 * 60,
        scope: 'boards:read,pins:read,user_accounts:read',
      })
    }
    const auth = new Headers(init?.headers).get('authorization') ?? ''
    const bearer = /^Bearer access:([^:]+):(\d+)$/.exec(auth)
    const acct = bearer?.[1]
    if (!acct || !live(acct, +bearer[2]!)) return json({}, 401)
    if (url === '/user_account') return json({ id: acct, username: acct.replace('acct-', '') })
    if (url === '/boards?page_size=250' && boardsStatus) {
      return json({ code: 3, message: 'Authorization failed.' }, boardsStatus)
    }
    if (url === '/boards?page_size=250') return json({ items: BOARDS[acct] })
    const parts = /^\/boards\/(\d+)\/sections\?page_size=250$/.exec(url)
    if (parts && failing.has(`sections:${parts[1]}`)) {
      return json({}, failing.get(`sections:${parts[1]}`))
    }
    if (parts && sections[parts[1]!]) return json({ items: sections[parts[1]!] })
    const read = /^\/boards\/(\d+)\/pins\?page_size=(\d+)$/.exec(url)
    if (read && failing.has(read[1]!)) return json({}, failing.get(read[1]!))
    if (read && BOARDS[acct]!.some((b) => b.id === read[1])) pageSizes[read[1]!] = +read[2]!
    if (read?.[1] === '112' && acct === 'acct-casa') {
      return json({
        items: [
          {
            id: 'p3',
            title: '',
            description: 'A shot list',
            media: {
              images: {
                '600x': { url: 'https://i.pinimg.com/600x/p3.jpg', width: 600, height: 600 },
              },
            },
          },
        ],
      })
    }
    if (read?.[1] === '111' && acct === 'acct-casa') {
      return json({
        items: [
          {
            id: 'p1',
            board_section_id: sections['111']?.[0]?.id ?? null,
            title: 'Pasta by the window',
            link: 'https://example.com/pasta',
            media: {
              images: {
                '600x': { url: 'https://i.pinimg.com/600x/p1.jpg', width: 600, height: 900 },
              },
            },
          },
          // A pin with no picture shows nothing on a moodboard.
          { id: 'p2', title: 'No picture', media: { images: {} } },
        ],
      })
    }
    throw new Error(`unexpected request ${url}`)
  }

  const app = pinterestApp({
    appId: 'app-id',
    appSecret: 'app-secret',
    redirectUrl: 'https://brandbase.test/connect/pinterest',
    masterKey: Buffer.alloc(32, 7),
    fetch: fetch as typeof globalThis.fetch,
  })
  return {
    app,
    calls,
    pageSizes,
    failing,
    sections,
    refuseRefresh: () => (refreshRefused = true),
    voidOlderTokens: () => (voidOlder = true),
    /** Pinterest answers the boards read with this status; null answers it again. */
    answerBoards: (status: number | null) => (boardsStatus = status),
    /** The account deletes a board on Pinterest. */
    deleteBoard: (acct: string, id: string) => {
      BOARDS[acct] = BOARDS[acct]!.filter((b) => b.id !== id)
    },
  }
}

type T = Awaited<ReturnType<typeof serve>>

/** Starts a brand's sign-in as `token` and finishes it with the account `code` names. */
async function connect(t: T, brand: string, code: string, token = 'member') {
  const started = await t.call('POST', `/brands/${brand}/pinterest/connect`, {}, token)
  const state = new URL(started.data.url).searchParams.get('state')!
  const done = await t.call('POST', '/pinterest/callback', { code, state }, token)
  return { started, state, done }
}

async function setUp(now = NOW) {
  const pinterest = fakePinterest()
  const t = await serve({ pinterest: pinterest.app }, now)
  return { ...t, pinterest }
}

describe('boardUrl', () => {
  it("names a board by its owner and its name in Pinterest's slug form", () => {
    expect(boardUrl('casa', 'Women’s Fashion & Style!')).toBe(
      'https://www.pinterest.com/casa/womens-fashion-style/',
    )
    // A name with nothing to slug opens the owner's profile, where the board is listed.
    expect(boardUrl('casa', '!!!')).toBe('https://www.pinterest.com/casa/')
  })
})

describe('Pinterest', () => {
  it("links a brand's own account from a member of the brand, and keeps its tokens sealed", async () => {
    const t = await setUp()
    const { started, done } = await connect(t, 'casa', 'code-casa')
    const url = new URL(started.data.url)
    expect(url.origin + url.pathname).toBe('https://www.pinterest.com/oauth/')
    expect(url.searchParams.get('redirect_uri')).toBe('https://brandbase.test/connect/pinterest')
    expect(url.searchParams.get('scope')).toBe('boards:read,pins:read,user_accounts:read')
    expect(done).toMatchObject({ status: 200, data: { brandId: 'casa', username: 'casa' } })

    const [row] = await t.accounts()
    expect(row).toMatchObject({ brand_id: 'casa', account_id: 'acct-casa', connected_by: 'member' })
    expect(row!.tokens).not.toContain('access:')

    const setup = await t.call('GET', '/brands/casa/pinterest')
    expect(setup.data.account).toEqual({ username: 'casa' })
    // The state names the account, so Connections shows it before a board is picked; never the
    // tokens.
    const state = await t.stateOf('casa')
    expect(state.pinterest).toEqual({ username: 'casa' })
    expect(JSON.stringify(state)).not.toContain(row!.tokens)
    expect((await t.stateOf('temper', 'both')).pinterest).toBeNull()
    expect(setup.data.boards.map((b: { id: string }) => b.id)).toEqual(['111', '112'])
    // The other brand has no account of its own yet.
    const other = await t.call('GET', '/brands/temper/pinterest', undefined, 'both')
    expect(other.data).toEqual({ account: null, boards: [] })
  })

  it('links one account to two brands, each with its own tokens, boards and disconnect', async () => {
    const t = await setUp()
    expect((await connect(t, 'casa', 'code-casa')).done.status).toBe(200)
    // Temper signs in with Casa Vostra's account: both brands hold it, each in its own row.
    const shared = (await connect(t, 'temper', 'code-casa', 'both')).done
    expect(shared).toMatchObject({ status: 200, data: { brandId: 'temper', username: 'casa' } })
    const rows = await t.accounts()
    expect(rows.map((r) => [r.brand_id, r.account_id])).toEqual([
      ['casa', 'acct-casa'],
      ['temper', 'acct-casa'],
    ])
    // Each row holds the tokens of its own sign-in, sealed to its own brand.
    const [casa, temper] = rows
    expect(casa!.tokens).not.toBe(temper!.tokens)
    expect(t.pinterest.app.openTokens(casa!.tokens, 'pinterest:casa:acct-casa').access).toBe(
      'access:acct-casa:1',
    )
    expect(t.pinterest.app.openTokens(temper!.tokens, 'pinterest:temper:acct-casa').access).toBe(
      'access:acct-casa:2',
    )
    expect(() => t.pinterest.app.openTokens(temper!.tokens, 'pinterest:casa:acct-casa')).toThrow()

    // Each brand picks its own boards.
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    await t.call('PUT', '/brands/temper/pinterest', { boardIds: ['112'] }, 'both')
    const picked = async (brand: string, token: string) =>
      (await t.call('GET', `/brands/${brand}/pinterest`, undefined, token)).data.boards
        .filter((b: { picked: boolean }) => b.picked)
        .map((b: { id: string }) => b.id)
    expect(await picked('casa', 'member')).toEqual(['111'])
    expect(await picked('temper', 'both')).toEqual(['112'])

    // A disconnect on one brand leaves the other brand's account and boards.
    expect((await t.call('DELETE', '/brands/casa/pinterest')).status).toBe(204)
    expect((await t.accounts()).map((r) => r.brand_id)).toEqual(['temper'])
    expect(await picked('temper', 'both')).toEqual(['112'])
  })

  it('finishes two brands with the same account at the same moment', async () => {
    const t = await setUp()
    const start = async (brand: string) => {
      const started = await t.call('POST', `/brands/${brand}/pinterest/connect`, {}, 'both')
      return new URL(started.data.url).searchParams.get('state')!
    }
    const [casa, temper] = [await start('casa'), await start('temper')]
    const results = await Promise.all([
      t.call('POST', '/pinterest/callback', { code: 'code-casa', state: casa }, 'both'),
      t.call('POST', '/pinterest/callback', { code: 'code-casa', state: temper }, 'both'),
    ])
    expect(results.map((r) => r.status)).toEqual([200, 200])
    expect(await t.accounts()).toHaveLength(2)
  })

  it("asks only the brand whose tokens died to connect again, if a new sign-in voids another brand's tokens", async () => {
    const t = await setUp()
    // Pinterest's docs do not say if a new grant voids the older one: here it does.
    t.pinterest.voidOlderTokens()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    await connect(t, 'temper', 'code-casa', 'both')
    // Casa Vostra's tokens are dead: it is asked to connect again, and keeps its row and boards.
    const casa = await t.call('GET', '/brands/casa/pinterest')
    expect(casa).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })
    const pins = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(pins).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })
    // Temper is untouched: it reads its boards, and its row is the same.
    const before = await t.accounts()
    const temper = await t.call('GET', '/brands/temper/pinterest', undefined, 'both')
    expect(temper.status).toBe(200)
    expect(await t.accounts()).toEqual(before)

    // A refresh Pinterest refuses for one brand also stays with that brand.
    t.setNow(new Date(NOW.getTime() + 29.5 * DAY))
    const again = await t.call('GET', '/brands/casa/pinterest')
    expect(again).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })
    expect((await t.call('GET', '/brands/temper/pinterest', undefined, 'both')).status).toBe(200)
    const [casaRow] = (await t.accounts()).filter((r) => r.brand_id === 'casa')
    expect(casaRow!.details).toEqual({ boards: ['111'] })
  })

  it("says Pinterest refused the account when it answers 403, as production's boards read did", async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // Production, 30 Nov: `GET /v5/boards` answered 403 for one brand's account.
    t.pinterest.answerBoards(403)
    const setup = await t.call('GET', '/brands/casa/pinterest')
    expect(setup).toEqual({
      status: 502,
      data: { code: 'PINTEREST_REFUSED', message: REFUSED_WORDS },
    })
    const pins = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(pins.data.code).toBe('PINTEREST_REFUSED')
    // The log keeps Pinterest's own code and words, so the cause shows without a guess.
    expect(String(logged.mock.calls[0]![0])).toContain(
      'Pinterest /boards: HTTP 403, code 3: Authorization failed.',
    )
    // The account and its boards stay: a new sign-in or Pinterest's change can fix it.
    expect((await t.accounts())[0]!.details).toEqual({ boards: ['111'] })

    // Any other failure says to try again in a few minutes.
    t.pinterest.answerBoards(500)
    expect(await t.call('GET', '/brands/casa/pinterest')).toEqual({
      status: 502,
      data: { code: 'PLATFORM', message: NO_ANSWER_WORDS },
    })
    t.pinterest.answerBoards(null)
    expect((await t.call('GET', '/brands/casa/pinterest')).status).toBe(200)
    logged.mockRestore()
  })

  it("gives a board's sections that hold a pin, and asks for them only when a pin is in one", async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111', '112'] })
    const asked = () => t.pinterest.calls.filter((c) => c.includes('/sections'))
    await t.call('GET', '/brands/casa/pinterest/pins')
    expect(asked()).toEqual([])

    t.pinterest.sections['111'] = [
      { id: '901', name: 'Interior' },
      { id: '902', name: 'Beverage' },
    ]
    const { data } = await t.call('GET', '/brands/casa/pinterest/pins')
    // Beverage has no pin to show; the other board has no section, so it is not asked.
    expect(data.boards[0].sections).toEqual([{ id: '901', name: 'Interior' }])
    expect(data.boards[0].pins[0].section).toBe('901')
    expect(data.boards[1].sections).toEqual([])
    expect(asked()).toHaveLength(1)

    // Sections that do not load leave the board and its pins.
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    t.pinterest.failing.set('sections:111', 500)
    const without = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(without.data.boards[0]).toMatchObject({ sections: [], pins: [{ id: 'p1' }] })
    logged.mockRestore()

    // A token that died in between asks to connect again.
    t.pinterest.failing.set('sections:111', 401)
    expect((await t.call('GET', '/brands/casa/pinterest/pins')).data.code).toBe(
      'PINTEREST_RECONNECT',
    )
  })

  it('refuses a sign-in finished by someone who lost the brand meanwhile', async () => {
    const t = await setUp()
    const started = await t.call('POST', '/brands/casa/pinterest/connect', {})
    const state = new URL(started.data.url).searchParams.get('state')!
    await t.db.query(`delete from brandbase.org_members where user_id = 'member'`)
    const done = await t.call('POST', '/pinterest/callback', { code: 'code-casa', state })
    expect(done.status).toBe(404)
    expect(await t.accounts()).toEqual([])
  })

  it('refuses a connect link finished by anyone but the person who started it', async () => {
    const t = await setUp()
    // A member cannot start a sign-in for a brand they do not reach.
    expect((await t.call('POST', '/brands/temper/pinterest/connect', {})).status).toBe(404)

    const started = await t.call('POST', '/brands/casa/pinterest/connect', {}, 'both')
    const state = new URL(started.data.url).searchParams.get('state')!
    // The member got another person's link: their Pinterest must not land on the brand.
    const stolen = await t.call('POST', '/pinterest/callback', { code: 'code-other', state })
    expect(stolen).toMatchObject({ status: 400, data: { code: 'PINTEREST_STATE' } })
    const forged = await t.call(
      'POST',
      '/pinterest/callback',
      { code: 'code-casa', state: 'x.y.z' },
      'both',
    )
    expect(forged.status).toBe(400)
    expect(await t.accounts()).toEqual([])
    expect(t.pinterest.calls).toEqual([])
  })

  it('refuses a connect link after ten minutes', async () => {
    const t = await setUp()
    const started = await t.call('POST', '/brands/casa/pinterest/connect', {})
    const state = new URL(started.data.url).searchParams.get('state')!
    t.setNow(new Date(NOW.getTime() + 11 * 60 * 1000))
    const late = await t.call('POST', '/pinterest/callback', { code: 'code-casa', state })
    expect(late).toMatchObject({ status: 400, data: { code: 'PINTEREST_STATE' } })
  })

  it("reads the brand's board live, with only the pins that have a picture", async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    expect((await t.call('GET', '/brands/casa/pinterest/pins')).status).toBe(404)
    const put = await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    expect(put.data).toMatchObject({ details: { boards: ['111'] } })
    const setup = await t.call('GET', '/brands/casa/pinterest')
    expect(setup.data.boards.map((b: { picked: boolean }) => b.picked)).toEqual([true, false])
    // The picked board turns the source on, so the app knows it is on after a reload.
    const state = await t.stateOf('casa')
    expect(state.connections).toContainEqual(
      expect.objectContaining({ key: 'pinterest', status: 'connected' }),
    )

    const pins = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(pins.data).toEqual({
      boards: [
        {
          id: '111',
          name: 'Casa Vostra moodboard',
          url: 'https://www.pinterest.com/casa/casa-vostra-moodboard/',
          sections: [],
          pins: [
            {
              id: 'p1',
              title: 'Pasta by the window',
              link: 'https://example.com/pasta',
              image: 'https://i.pinimg.com/600x/p1.jpg',
              width: 600,
              height: 900,
              section: null,
            },
          ],
        },
      ],
    })
    // One board reads a full page of pins.
    expect(t.pinterest.pageSizes['111']).toBe(250)
    // Read again, Pinterest is asked again: no pin is kept on our side.
    const before = t.pinterest.calls.filter((c) => c.includes('/pins')).length
    await t.call('GET', '/brands/casa/pinterest/pins')
    expect(t.pinterest.calls.filter((c) => c.includes('/pins')).length).toBe(before + 1)
  })

  it('reads every board the brand picks, in order, and turns Pinterest off when the last one goes', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    const put = await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['112', '111'] })
    expect(put.data).toMatchObject({ details: { boards: ['112', '111'] } })
    const setup = await t.call('GET', '/brands/casa/pinterest')
    expect(
      setup.data.boards.map((b: { id: string; picked: boolean; url: string }) => [
        b.id,
        b.picked,
        b.url,
      ]),
    ).toEqual([
      ['111', true, 'https://www.pinterest.com/casa/casa-vostra-moodboard/'],
      ['112', true, 'https://www.pinterest.com/casa/shoot-references/'],
    ])

    // Both boards, in the order picked; each reads a smaller page, so two boards stay near 250.
    const pins = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(
      pins.data.boards.map((b: { id: string; pins: { id: string }[] }) => [
        b.id,
        b.pins.map((p) => p.id),
      ]),
    ).toEqual([
      ['112', ['p3']],
      ['111', ['p1']],
    ])
    expect(t.pinterest.pageSizes).toEqual({ '111': 125, '112': 125 })
    // A pin with no title is named by its description.
    expect(pins.data.boards[0].pins[0].title).toBe('A shot list')

    // A board whose pins fail to load is left out; the other still reads.
    t.pinterest.failing.set('111', 500)
    const partial = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(partial.status).toBe(200)
    expect(partial.data.boards.map((b: { id: string }) => b.id)).toEqual(['112'])
    // A refused token on one board is not left out: the whole account needs connecting again.
    t.pinterest.failing.set('111', 401)
    const dead = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(dead).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })
    t.pinterest.failing.clear()

    // A board deleted on Pinterest is left out; the other still reads.
    t.pinterest.deleteBoard('acct-casa', '112')
    const after = await t.call('GET', '/brands/casa/pinterest/pins')
    expect(after.data.boards.map((b: { id: string }) => b.id)).toEqual(['111'])

    // Removing one keeps Pinterest on; removing the last turns it off and keeps the account.
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    expect((await t.stateOf('casa')).connections).toContainEqual(
      expect.objectContaining({ key: 'pinterest', status: 'connected' }),
    )
    const none = await t.call('PUT', '/brands/casa/pinterest', { boardIds: [] })
    expect(none.status).toBe(200)
    expect((await t.stateOf('casa')).connections).toContainEqual(
      expect.objectContaining({ key: 'pinterest', status: 'off' }),
    )
    expect((await t.call('GET', '/brands/casa/pinterest/pins')).status).toBe(404)
    expect((await t.call('GET', '/brands/casa/pinterest')).data.account).toEqual({
      username: 'casa',
    })
  })

  it('refuses a board list that is not a list of distinct ids, or names a board not on the account', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    for (const body of [
      { boardId: '111' },
      { boardIds: '111' },
      { boardIds: ['111', '111'] },
      { boardIds: [''] },
      { boardIds: Array.from({ length: 6 }, (_, i) => String(i)) },
    ]) {
      const res = await t.call('PUT', '/brands/casa/pinterest', body)
      expect(res).toMatchObject({ status: 400, data: { code: 'VALIDATION' } })
    }
    const foreign = await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111', '222'] })
    expect(foreign.status).toBe(404)
    expect((await t.accounts())[0]!.details).toEqual({})
  })

  it('clears the board when the brand signs in with another account, and forgets the account on disconnect', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    // The same account again (a reconnect): the board stays.
    await connect(t, 'casa', 'code-casa')
    expect((await t.call('GET', '/brands/casa/pinterest/pins')).status).toBe(200)
    // Another account: board 111 is not on it, so the source goes off.
    await connect(t, 'casa', 'code-other')
    expect((await t.call('GET', '/brands/casa/pinterest/pins')).status).toBe(404)
    expect((await t.stateOf('casa')).connections).toContainEqual(
      expect.objectContaining({ key: 'pinterest', status: 'off' }),
    )

    expect((await t.call('DELETE', '/brands/casa/pinterest')).status).toBe(204)
    expect(await t.accounts()).toEqual([])
    expect((await t.call('GET', '/brands/casa/pinterest')).data.account).toBeNull()
    // The account is free for another brand now.
    expect((await connect(t, 'temper', 'code-other', 'both')).done.status).toBe(200)
  })

  it('refreshes a token with under a day left, and asks for a reconnect when the refresh is refused', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    // 29.5 days on: the 30-day token has half a day left.
    t.setNow(new Date(NOW.getTime() + 29.5 * DAY))
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    expect(t.pinterest.calls.filter((c) => c === 'POST /oauth/token')).toHaveLength(2)
    const [after] = await t.accounts()
    expect(t.pinterest.app.openTokens(after!.tokens, 'pinterest:casa:acct-casa')).toMatchObject({
      access: 'access:acct-casa:2',
      refresh: 'refresh:acct-casa:2',
    })
    // The tokens open only in their own brand's row.
    expect(() => t.pinterest.app.openTokens(after!.tokens, 'pinterest:temper:acct-casa')).toThrow()

    // 59.5 days on, the refresh token is gone: the brand must connect again.
    t.pinterest.refuseRefresh()
    t.setNow(new Date(NOW.getTime() + 59.5 * DAY))
    const res = await t.call('GET', '/brands/casa/pinterest')
    expect(res).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })

    // Tokens that no longer open (the key changed) ask for a new sign-in, not a server error.
    await t.db.query(`update brandbase.accounts set tokens = 'a.b.c'`)
    const unreadable = await t.call('GET', '/brands/casa/pinterest')
    expect(unreadable).toMatchObject({ status: 409, data: { code: 'PINTEREST_RECONNECT' } })
  })

  it('refreshes once when two reads need a fresh token at the same moment', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    t.setNow(new Date(NOW.getTime() + 29.5 * DAY))
    // The setup's boards and the moodboard's pins, side by side.
    const [boards, pins] = await Promise.all([
      t.call('GET', '/brands/casa/pinterest'),
      t.call('GET', '/brands/casa/pinterest/pins'),
    ])
    expect([boards.status, pins.status]).toEqual([200, 200])
    // The sign-in, then one refresh.
    expect(t.pinterest.calls.filter((c) => c === 'POST /oauth/token')).toHaveLength(2)
  })

  it('answers 503 while the Pinterest app is not set up, and keeps Pinterest off the generic key', async () => {
    const { call } = await serve({})
    const off = await call('GET', '/brands/casa/pinterest')
    expect(off).toMatchObject({ status: 503, data: { code: 'PLATFORM_OFF' } })
    // A brand is never "connected" to Pinterest without a board.
    const generic = await call('POST', '/ops/brandbase/connection.set', {
      brand: 'casa',
      key: 'pinterest',
      status: 'connected',
    })
    expect(generic.status).toBe(400)
  })

  it('tells the web app which platforms it can sign in to, with no sign-in needed', async () => {
    const on = await setUp()
    const res = await on.call('GET', '/platforms', undefined, '')
    expect(res).toMatchObject({ status: 200, data: { pinterest: true } })
    const off = await serve({})
    expect((await off.call('GET', '/platforms')).data).toEqual({
      pinterest: false,
      tiktok: false,
      instagram: false,
      facebook: false,
      meta: false,
      gbp: false,
      reviewDrafts: false,
      gcal: false,
    })
  })

  it('lets only a person who reaches the brand link it: not an agent, not a screen', async () => {
    const t = await setUp()
    await addPrincipal(t.db, 'member-agent', 'member')
    await setLoadout(t.db, 'member-agent', 'brandbase', ['account.read', 'brand.state'])
    const agent = await t.call('POST', '/brands/casa/pinterest/connect', {}, 'member-agent')
    expect(agent).toMatchObject({ status: 403, data: { code: 'NOT_A_PERSON' } })
    // The account moves are not on the core's door for screens.
    const door = await t.call('POST', '/ops/brandbase/account.read', {
      brand: 'casa',
      platform: 'pinterest',
    })
    expect(door).toMatchObject({ status: 404, data: { code: 'OP_NOT_FOUND' } })
    expect(t.pinterest.calls).toEqual([])
  })
})

/** Starts Connect on All brands for `brands` as `token` and finishes it with the account `code` names. */
async function connectAll(t: T, brands: string[], code: string, token = 'member') {
  const started = await t.call('POST', '/pinterest/connect-all', { brands }, token)
  const state = started.data?.url ? new URL(started.data.url).searchParams.get('state')! : ''
  const done = await t.call('POST', '/pinterest/callback', { code, state }, token)
  return { started, state, done }
}

describe('Pinterest on all brands', () => {
  it('links one account to every brand in one sign-in, and clears the old account and its boards', async () => {
    const t = await setUp()
    // Casa Vostra holds another account with a board picked; Osteria holds none.
    await connect(t, 'casa', 'code-other')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['222'] })
    const before = t.pinterest.calls.length

    const { started, done } = await connectAll(t, ['casa', 'osteria'], 'code-casa')
    expect(started).toMatchObject({ status: 200, data: { skipped: [] } })
    expect(new URL(started.data.url).searchParams.get('redirect_uri')).toBe(
      'https://brandbase.test/connect/pinterest',
    )
    expect(done).toEqual({
      status: 200,
      data: { brandIds: ['casa', 'osteria'], skipped: [], username: 'casa' },
    })
    // One sign-in reads Pinterest twice, whatever the number of brands: the token and the account.
    expect(t.pinterest.calls.slice(before)).toEqual(['POST /oauth/token', 'GET /user_account'])

    const rows = await t.accounts()
    expect(rows.map((r) => [r.brand_id, r.account_id, r.username, r.details])).toEqual([
      ['casa', 'acct-casa', 'casa', {}],
      ['osteria', 'acct-casa', 'casa', {}],
    ])
    // One copy of the sign-in's tokens per brand, each sealed to its own row.
    const [casa, osteria] = rows
    expect(casa!.tokens).not.toBe(osteria!.tokens)
    expect(t.pinterest.app.openTokens(osteria!.tokens, 'pinterest:osteria:acct-casa').access).toBe(
      t.pinterest.app.openTokens(casa!.tokens, 'pinterest:casa:acct-casa').access,
    )
    expect(() => t.pinterest.app.openTokens(osteria!.tokens, 'pinterest:casa:acct-casa')).toThrow()
    expect((await t.stateOf('osteria')).pinterest).toEqual({ username: 'casa' })
    // Pinterest stays off until each brand picks its boards.
    expect((await t.call('GET', '/brands/osteria/pinterest')).data.boards).toHaveLength(2)

    // A single brand still changes its own account afterwards; the others keep theirs.
    await connect(t, 'osteria', 'code-other')
    expect((await t.accounts()).map((r) => [r.brand_id, r.account_id])).toEqual([
      ['casa', 'acct-casa'],
      ['osteria', 'acct-other'],
    ])
  })

  it('keeps the boards of a brand that already held the same account', async () => {
    const t = await setUp()
    await connect(t, 'casa', 'code-casa')
    await t.call('PUT', '/brands/casa/pinterest', { boardIds: ['111'] })
    await connectAll(t, ['casa', 'osteria'], 'code-casa')
    const [casa] = await t.accounts()
    expect(casa!.details).toEqual({ boards: ['111'] })
  })

  it('skips the brands the person cannot change, says which, and leaves them as they were', async () => {
    const t = await setUp()
    // Temper is company B's: the member does not reach it.
    await connect(t, 'temper', 'code-other', 'both')
    const temper = (await t.accounts())[0]
    const { started, done } = await connectAll(t, ['temper', 'casa', 'nowhere'], 'code-casa')
    expect(started.data.skipped).toEqual(['temper', 'nowhere'])
    expect(done.data).toEqual({
      brandIds: ['casa'],
      skipped: ['temper', 'nowhere'],
      username: 'casa',
    })
    expect((await t.accounts()).find((r) => r.brand_id === 'temper')).toEqual(temper)

    // None to change is refused before Pinterest is asked.
    const calls = t.pinterest.calls.length
    const none = await t.call('POST', '/pinterest/connect-all', { brands: ['temper'] })
    expect(none).toMatchObject({ status: 404, data: { code: 'NOT_FOUND' } })
    expect(t.pinterest.calls).toHaveLength(calls)
  })

  it('skips a brand the person lost between the start and the return', async () => {
    const t = await setUp()
    const started = await t.call(
      'POST',
      '/pinterest/connect-all',
      { brands: ['casa', 'temper'] },
      'both',
    )
    expect(started.data.skipped).toEqual([])
    const state = new URL(started.data.url).searchParams.get('state')!
    await t.db.query(`delete from brandbase.org_members where user_id = 'both' and org_id = 'co-b'`)
    const done = await t.call('POST', '/pinterest/callback', { code: 'code-casa', state }, 'both')
    expect(done.data).toEqual({ brandIds: ['casa'], skipped: ['temper'], username: 'casa' })
    expect((await t.accounts()).map((r) => r.brand_id)).toEqual(['casa'])

    // Lost every brand: nothing is linked, and Pinterest's code is never spent.
    const again = await t.call('POST', '/pinterest/connect-all', { brands: ['casa'] }, 'both')
    const next = new URL(again.data.url).searchParams.get('state')!
    await t.db.query(`delete from brandbase.org_members where user_id = 'both'`)
    const calls = t.pinterest.calls.length
    const lost = await t.call(
      'POST',
      '/pinterest/callback',
      { code: 'code-casa', state: next },
      'both',
    )
    expect(lost.status).toBe(404)
    expect(t.pinterest.calls).toHaveLength(calls)
  })

  it('refuses a list of brands that is empty, repeats a brand, or names a bad id', async () => {
    const t = await setUp()
    for (const brands of [[], ['casa', 'casa'], ['casa', 'a b'], 'casa', [1]]) {
      const res = await t.call('POST', '/pinterest/connect-all', { brands })
      expect(res).toMatchObject({ status: 400, data: { code: 'VALIDATION' } })
    }
    expect(t.pinterest.calls).toEqual([])
  })

  it('refuses an all-brands link finished by anyone but the person who started it', async () => {
    const t = await setUp()
    const started = await t.call('POST', '/pinterest/connect-all', { brands: ['casa'] }, 'both')
    const state = new URL(started.data.url).searchParams.get('state')!
    const stolen = await t.call('POST', '/pinterest/callback', { code: 'code-other', state })
    expect(stolen).toMatchObject({ status: 400, data: { code: 'PINTEREST_STATE' } })
    expect(await t.accounts()).toEqual([])
  })

  it('refreshes once for every brand of one sign-in, even if Pinterest voids a spent refresh token', async () => {
    const t = await setUp()
    t.pinterest.voidOlderTokens()
    // Temper holds the same account from its own sign-in: its tokens are its own.
    await connect(t, 'temper', 'code-casa', 'both')
    await connectAll(t, ['casa', 'osteria'], 'code-casa')
    const temper = (await t.accounts()).find((r) => r.brand_id === 'temper')!
    t.setNow(new Date(NOW.getTime() + 29.5 * DAY))
    // One brand's read refreshes; the other brand's read later uses the tokens kept for it.
    expect((await t.call('GET', '/brands/casa/pinterest')).status).toBe(200)
    expect((await t.call('GET', '/brands/osteria/pinterest')).status).toBe(200)
    // Two sign-ins, then one refresh for both brands.
    expect(t.pinterest.calls.filter((c) => c === 'POST /oauth/token')).toHaveLength(3)
    const rows = await t.accounts()
    const open = (brand: string) =>
      t.pinterest.app.openTokens(
        rows.find((r) => r.brand_id === brand)!.tokens,
        `pinterest:${brand}:acct-casa`,
      )
    expect(open('osteria').access).toBe(open('casa').access)
    expect(open('casa').expiresAt).toBeGreaterThan(NOW.getTime() + 29.5 * DAY)
    expect(rows.find((r) => r.brand_id === 'temper')).toEqual(temper)
  })

  it('refreshes once when two brands of one sign-in read at the same moment', async () => {
    const t = await setUp()
    t.pinterest.voidOlderTokens()
    await connectAll(t, ['casa', 'osteria'], 'code-casa')
    t.setNow(new Date(NOW.getTime() + 29.5 * DAY))
    const [casa, osteria] = await Promise.all([
      t.call('GET', '/brands/casa/pinterest'),
      t.call('GET', '/brands/osteria/pinterest'),
    ])
    expect([casa.status, osteria.status]).toEqual([200, 200])
    expect(t.pinterest.calls.filter((c) => c === 'POST /oauth/token')).toHaveLength(2)
  })
})
