import { call } from '@brandfactory/core/src/run'
import { describe, expect, it, vi } from 'vitest'
import { bound } from './accounts'
import { googleApp, reviewOf, type Tokens } from './google'
import { REFRESH_MARGIN_MS, suggest } from './google-routes'
import { reviewsJob } from './google-reviews'
import { reviewDrafter } from './review-drafts'
import { NOW, serve } from './test-core'

const HOUR = 60 * 60 * 1000
type Json = Record<string, unknown>

/** A Google review as the v4 API lists it. */
function gReview(id: string, stars: string, at: string, extra: Json = {}): Json {
  return {
    name: `accounts/111/locations/9001/reviews/${id}`,
    reviewId: id,
    reviewer: { displayName: 'Wei Ling Ong', isAnonymous: false },
    starRating: stars,
    comment: `Words of ${id}`,
    createTime: at,
    updateTime: at,
    ...extra,
  }
}

/**
 * A stand-in for Google: OAuth, the accounts, the locations, the reviews and the reply. The code
 * names the account (`code-111` signs in as account 111). Every request is kept; one it does not
 * know fails the test, so nothing reaches the network.
 */
function fakeGoogle() {
  const calls: string[] = []
  let issued = 0
  const state = {
    refreshRefused: false,
    /** Google's answer to the reviews read while set: a status. */
    reviewsStatus: null as number | null,
    replyStatus: null as number | null,
    replyHangs: false,
    noRefreshToken: false,
    reviews: [] as Json[],
    replies: [] as { review: string; comment: string }[],
  }
  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } })
  const LOCATIONS: Record<string, Json[]> = {
    '111': [
      {
        name: 'locations/9001',
        title: 'Casa Vostra Orchard',
        storefrontAddress: { addressLines: ['1 Orchard Rd'], locality: 'Singapore' },
      },
    ],
    '555': [
      { name: 'locations/9002', title: 'Temper Bar', storefrontAddress: {} },
      { name: 'locations/9001', title: 'Casa Vostra Orchard' },
    ],
  }
  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    calls.push(`${method} ${url.host}${url.pathname}`)
    if (url.href === 'https://oauth2.googleapis.com/token') {
      const p = new URLSearchParams(String(init?.body))
      expect(p.get('client_id')).toBe('client-id')
      expect(p.get('client_secret')).toBe('client-secret')
      if (p.get('grant_type') === 'refresh_token') {
        if (state.refreshRefused) return json({ error: 'invalid_grant' }, 400)
        const acct = p.get('refresh_token')!.split(':')[1]!
        issued++
        // Google keeps the refresh token: the answer has none.
        return json({ access_token: `access:${acct}:${issued}`, expires_in: 3599, scope: 'x' })
      }
      expect(p.get('redirect_uri')).toBe('https://brandbase.test/connect/google')
      const acct = p.get('code')!.replace('code-', '')
      issued++
      return json({
        access_token: `access:${acct}:${issued}`,
        // A new refresh token for each sign-in, as `prompt=consent` gets.
        ...(!state.noRefreshToken && { refresh_token: `refresh:${acct}:${issued}` }),
        expires_in: 3599,
        scope: 'https://www.googleapis.com/auth/business.manage',
      })
    }
    const auth = new Headers(init?.headers).get('authorization') ?? ''
    const acct = /^Bearer access:(\d+):\d+$/.exec(auth)?.[1]
    if (!acct) return json({ error: { code: 401, status: 'UNAUTHENTICATED' } }, 401)
    if (
      url.host === 'mybusinessaccountmanagement.googleapis.com' &&
      url.pathname === '/v1/accounts'
    ) {
      // Two pages: the person's own account first, then a location group.
      if (!url.searchParams.get('pageToken')) {
        return json({
          accounts: [{ name: `accounts/${acct}`, accountName: 'Tech Mission', type: 'PERSONAL' }],
          nextPageToken: 'p2',
        })
      }
      return json({
        accounts: [{ name: 'accounts/555', accountName: 'Mission Group', type: 'LOCATION_GROUP' }],
      })
    }
    const locs = /^\/v1\/accounts\/(\d+)\/locations$/.exec(url.pathname)
    if (url.host === 'mybusinessbusinessinformation.googleapis.com' && locs) {
      expect(url.searchParams.get('readMask')).toBe('name,title,storefrontAddress')
      return json({ locations: LOCATIONS[locs[1]!] ?? [] })
    }
    const list = /^\/v4\/accounts\/111\/locations\/9001\/reviews$/.exec(url.pathname)
    if (url.host === 'mybusiness.googleapis.com' && list && method === 'GET') {
      if (state.reviewsStatus)
        return json({ error: { status: 'RESOURCE_EXHAUSTED' } }, state.reviewsStatus)
      expect(url.searchParams.get('orderBy')).toBe('updateTime desc')
      const size = Number(url.searchParams.get('pageSize'))
      expect(size).toBe(50)
      const from = Number(url.searchParams.get('pageToken') ?? 0)
      const sorted = [...state.reviews].sort((a, b) =>
        String(b.updateTime).localeCompare(String(a.updateTime)),
      )
      const page = sorted.slice(from, from + size)
      return json({
        reviews: page,
        averageRating: 4.25,
        totalReviewCount: sorted.length,
        ...(from + size < sorted.length && { nextPageToken: String(from + size) }),
      })
    }
    const reply = /^\/v4\/accounts\/111\/locations\/9001\/reviews\/([^/]+)\/reply$/.exec(
      url.pathname,
    )
    if (url.host === 'mybusiness.googleapis.com' && reply && method === 'PUT') {
      if (state.replyHangs) throw new DOMException('timed out', 'TimeoutError')
      if (state.replyStatus)
        return json(
          { error: { status: 'PERMISSION_DENIED', message: 'secret words' } },
          state.replyStatus,
        )
      const comment = (JSON.parse(String(init?.body)) as { comment: string }).comment
      state.replies.push({ review: reply[1]!, comment })
      return json({ comment, updateTime: '2026-10-06T04:00:02Z', reviewReplyState: 'PENDING' })
    }
    throw new Error(`unexpected request ${method} ${url.href}`)
  })
  const app = googleApp({
    clientId: 'client-id',
    clientSecret: 'client-secret',
    redirectUrl: 'https://brandbase.test/connect/google',
    masterKey: Buffer.alloc(32, 9),
    fetch: fetch as unknown as typeof globalThis.fetch,
  })
  return { app, calls, state, fetch }
}

/** A stand-in for OpenRouter: each answer, then the fallback; every request is kept. */
function fakeOpenRouter(reply = 'Grazie, Wei Ling! See you soon.', cost = 0.0003, delayMs = 0) {
  const bodies: Json[] = []
  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    expect(String(input)).toBe('https://openrouter.test/api/v1/chat/completions')
    bodies.push(JSON.parse(String(init?.body)) as Json)
    if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
    return new Response(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ reply }) } }],
        usage: { cost },
      }),
      { status: 200 },
    )
  })
  return { fetch, bodies }
}

const CONFIG = {
  apiKey: 'or-key',
  model: 'test/model',
  providers: ['p'],
  dailyUsd: 1,
  perReview: 3,
  upstream: 'https://openrouter.test/api/v1',
}

async function setup(
  opts: {
    drafts?: ReturnType<typeof fakeOpenRouter> | null
    spent?: number
    brands?: Record<string, number>
  } = {},
) {
  const g = fakeGoogle()
  const or = opts.drafts === null ? null : (opts.drafts ?? fakeOpenRouter())
  const holder: { drafter?: ReturnType<typeof reviewDrafter> } = {}
  // The drafter reads the core's clock and keeps its ledger in the core, which exist once the core
  // does; the ledger is written as the job's principal, as the host does.
  const late: { t?: Awaited<ReturnType<typeof serve>> } = {}
  if (or) {
    holder.drafter = reviewDrafter(CONFIG, {
      now: () => late.t?.core.now() ?? NOW,
      spentToday: async () => ({ usd: opts.spent ?? 0, brands: opts.brands ?? {} }),
      record: (brand, usd) =>
        call(late.t!.core, {
          authorization: undefined,
          as: 'both',
          internal: true,
          pack: 'brandbase',
          op: 'review.spend_add',
          input: { brand, usd },
        }),
      reaches: async (brand) => brand !== 'temper',
      fetch: or.fetch as unknown as typeof globalThis.fetch,
    })
  }
  const t = await serve({ google: g.app, drafts: holder.drafter })
  late.t = t
  /** Signs `brand` in as `token`, through the routes. */
  async function connect(brand = 'casa', token = 'member', code = 'code-111') {
    const start = await t.call('POST', `/brands/${brand}/google/connect`, undefined, token)
    expect(start.status).toBe(200)
    const st = new URL(start.data.url as string).searchParams.get('state')!
    return t.call('POST', '/google/callback', { code, state: st }, token)
  }
  async function pick(brand = 'casa', token = 'member') {
    return t.call('PUT', `/brands/${brand}/google/location`, { account: '111', id: '9001' }, token)
  }
  /** The reviews job, with the page's drafter, or with none (`null`). */
  const job = (drafter?: null) =>
    reviewsJob(t.core, g.app, { as: 'both' }, drafter === null ? undefined : holder.drafter, {
      sleep: async () => undefined,
    })
  const list = async (brand = 'casa', token = 'member') =>
    (await t.call('POST', '/ops/brandbase/review.list', { brand }, token)).data
  return { ...t, g, or, holder, connect, pick, job, list }
}

describe('Google sign-in', () => {
  it('asks Google for business.manage, offline, with consent, and a sealed state', async () => {
    const t = await setup()
    const res = await t.call('POST', '/brands/casa/google/connect')
    const url = new URL(res.data.url as string)
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth')
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-id',
      redirect_uri: 'https://brandbase.test/connect/google',
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/business.manage',
      access_type: 'offline',
      prompt: 'consent',
    })
    // The state names the person and the brand only sealed.
    expect(url.searchParams.get('state')).not.toContain('casa')
  })

  it('refuses to start for a brand the person does not reach', async () => {
    const t = await setup()
    expect((await t.call('POST', '/brands/temper/google/connect')).status).toBe(404)
  })

  it('links the account with its tokens sealed to the brand, and keeps no token in the log', async () => {
    const t = await setup()
    const done = await t.connect()
    expect(done).toMatchObject({ status: 200, data: { brandId: 'casa', name: 'Tech Mission' } })
    const [row] = (await t.accounts()).filter((a) => a.platform === 'google')
    expect(row).toMatchObject({ brand_id: 'casa', account_id: '111', username: 'Tech Mission' })
    expect(row!.tokens).not.toContain('refresh:111')
    const open = t.g.app.openTokens(row!.tokens, bound('google', 'casa', '111'))
    expect(open.refresh).toMatch(/^refresh:111:/)
    // Sealed to its brand: the same text does not open as another brand's.
    expect(() => t.g.app.openTokens(row!.tokens, bound('google', 'osteria', '111'))).toThrow()
    const logged = await t.db.query<{ n: number }>(
      "select count(*)::int as n from packs.op_calls where input::text like '%refresh:111%' or input::text like '%access:111%'",
    )
    expect(logged[0]!.n).toBe(0)
    expect((await t.stateOf('casa')).google).toEqual({ name: 'Tech Mission', location: null })
  })

  it('a new sign-in renews every brand that holds the account, so none is left on a token Google may drop', async () => {
    const t = await setup()
    await t.connect('casa')
    await t.connect('osteria')
    const rows = (await t.accounts()).filter((a) => a.platform === 'google')
    const refresh = rows.map(
      (r) => t.g.app.openTokens(r.tokens, bound('google', r.brand_id, '111')).refresh,
    )
    // The second sign-in's token, on both brands.
    expect(refresh[0]).toBe(refresh[1])
    expect(refresh[0]).not.toBe('refresh:111:1')
  })

  it('refuses a state another person started, or one past ten minutes', async () => {
    const t = await setup()
    const start = await t.call('POST', '/brands/casa/google/connect')
    const st = new URL(start.data.url as string).searchParams.get('state')!
    const other = await t.call('POST', '/google/callback', { code: 'code-111', state: st }, 'owner')
    expect(other).toMatchObject({ status: 400, data: { code: 'GOOGLE_STATE' } })
    t.setNow(new Date(NOW.getTime() + 11 * 60 * 1000))
    const late = await t.call('POST', '/google/callback', { code: 'code-111', state: st })
    expect(late).toMatchObject({ status: 400, data: { code: 'GOOGLE_STATE' } })
    expect(t.g.calls.filter((c) => c.includes('/token'))).toEqual([])
  })

  it('asks for a new sign-in when Google gives no refresh token', async () => {
    const t = await setup()
    t.g.state.noRefreshToken = true
    const res = await t.connect()
    expect(res).toMatchObject({ status: 409, data: { code: 'GOOGLE_RECONNECT' } })
    expect(await t.accounts()).toEqual([])
  })

  it('Connect on All brands: one sign-in links every brand the person reaches, and names the rest', async () => {
    const t = await setup()
    const start = await t.call('POST', '/google/connect-all', {
      brands: ['casa', 'temper', 'osteria'],
    })
    expect(start).toMatchObject({ status: 200, data: { skipped: ['temper'] } })
    const st = new URL(start.data.url as string).searchParams.get('state')!
    const done = await t.call('POST', '/google/callback', { code: 'code-111', state: st })
    expect(done.data).toEqual({
      brandIds: ['casa', 'osteria'],
      skipped: ['temper'],
      name: 'Tech Mission',
    })
    const rows = (await t.accounts()).filter((a) => a.platform === 'google')
    expect(rows.map((r) => r.brand_id)).toEqual(['casa', 'osteria'])
    // One code exchange for both brands, each with its own sealed copy.
    expect(t.g.calls.filter((c) => c === 'POST oauth2.googleapis.com/token')).toHaveLength(1)
    expect(rows[0]!.tokens).not.toBe(rows[1]!.tokens)
  })

  it('refuses a bad list of brands', async () => {
    const t = await setup()
    for (const brands of [[], ['casa', 'casa'], ['../x'], 'casa']) {
      expect((await t.call('POST', '/google/connect-all', { brands })).status).toBe(400)
    }
  })

  it('says Google Business Profile is set up, and its drafts only with a key', async () => {
    const t = await setup()
    expect((await t.call('GET', '/platforms')).data).toMatchObject({
      gbp: true,
      reviewDrafts: true,
    })
    const off = await setup({ drafts: null })
    expect((await off.call('GET', '/platforms')).data).toMatchObject({
      gbp: true,
      reviewDrafts: false,
    })
    const none = await serve({})
    expect((await none.call('GET', '/platforms')).data).toMatchObject({
      gbp: false,
      reviewDrafts: false,
    })
    expect(await none.call('POST', '/brands/casa/google/connect')).toMatchObject({
      status: 503,
      data: { code: 'PLATFORM_OFF' },
    })
  })
})

describe('the location a brand reads', () => {
  it('lists every account’s locations once, with the one whose name is closest to the brand’s', async () => {
    const t = await setup()
    await t.connect()
    const res = await t.call('GET', '/brands/casa/google')
    expect(res.data).toEqual({
      account: { name: 'Tech Mission' },
      location: null,
      locations: [
        {
          account: '111',
          id: '9001',
          title: 'Casa Vostra Orchard',
          address: '1 Orchard Rd, Singapore',
        },
        { account: '555', id: '9002', title: 'Temper Bar', address: '' },
      ],
      suggested: '9001',
    })
  })

  it('answers no account for a brand with none, and reads nothing from Google', async () => {
    const t = await setup()
    const res = await t.call('GET', '/brands/casa/google')
    expect(res.data).toEqual({ account: null, location: null, locations: [], suggested: null })
    expect(t.g.calls).toEqual([])
  })

  it('keeps a location the account manages, with Google’s own name, and refuses any other', async () => {
    const t = await setup()
    await t.connect()
    expect(
      await t.call('PUT', '/brands/casa/google/location', { account: '111', id: '4242' }),
    ).toMatchObject({
      status: 404,
    })
    expect(
      await t.call('PUT', '/brands/casa/google/location', { account: 'x', id: '9001' }),
    ).toMatchObject({
      status: 400,
    })
    const res = await t.pick()
    expect(res.data).toEqual({
      location: { account: '111', id: '9001', title: 'Casa Vostra Orchard' },
    })
    expect((await t.stateOf('casa')).google).toEqual({
      name: 'Tech Mission',
      location: 'Casa Vostra Orchard',
    })
    expect(await t.list()).toMatchObject({
      linked: true,
      location: 'Casa Vostra Orchard',
      reviews: [],
    })
  })

  it('refuses a location before the brand has an account', async () => {
    const t = await setup()
    expect(await t.pick()).toMatchObject({ status: 409, data: { code: 'GOOGLE_NO_ACCOUNT' } })
  })

  it('a new sign-in with the same account keeps the location', async () => {
    const t = await setup()
    await t.connect()
    await t.pick()
    await t.connect()
    expect((await t.call('GET', '/brands/casa/google')).data.location).toMatchObject({ id: '9001' })
  })

  it('Disconnect drops our copy and the reviews, and never revokes the grant other brands use', async () => {
    const t = await setup()
    const start = await t.call('POST', '/google/connect-all', { brands: ['casa', 'osteria'] })
    const st = new URL(start.data.url as string).searchParams.get('state')!
    await t.call('POST', '/google/callback', { code: 'code-111', state: st })
    await t.pick('casa')
    t.g.state.reviews = [gReview('r1', 'FIVE', '2026-10-05T10:00:00Z')]
    await t.job().once()
    expect((await t.call('DELETE', '/brands/casa/google')).status).toBe(204)
    expect((await t.accounts()).map((a) => a.brand_id)).toEqual(['osteria'])
    expect(await t.db.query('select * from brandbase.reviews')).toEqual([])
    expect(t.g.calls.some((c) => c.includes('revoke'))).toBe(false)
  })
})

describe('the access token', () => {
  async function linkedWith(expiresAt: number) {
    const t = await setup()
    await t.connect()
    await t.pick()
    // The stored tokens, as if issued long ago.
    const tokens: Tokens = { access: 'access:111:0', refresh: 'refresh:111', expiresAt }
    await t.db.query(
      "update brandbase.accounts set tokens = $1 where brand_id = 'casa' and platform = 'google'",
      [t.g.app.sealTokens(tokens, bound('google', 'casa', '111'))],
    )
    t.g.calls.length = 0
    return t
  }

  it('is refreshed when it is about to run out, keeps the refresh token, and is stored for the brand', async () => {
    const t = await linkedWith(NOW.getTime() + REFRESH_MARGIN_MS - 1000)
    expect((await t.call('GET', '/brands/casa/google')).status).toBe(200)
    expect(t.g.calls[0]).toBe('POST oauth2.googleapis.com/token')
    const [row] = (await t.accounts()).filter((a) => a.platform === 'google')
    const open = t.g.app.openTokens(row!.tokens, bound('google', 'casa', '111'))
    expect(open).toMatchObject({ refresh: 'refresh:111', expiresAt: NOW.getTime() + 3599 * 1000 })
    expect(open.access).not.toBe('access:111:0')
    // The next read uses the stored token: no second refresh.
    t.g.calls.length = 0
    await t.call('GET', '/brands/casa/google')
    expect(t.g.calls.filter((c) => c.includes('token'))).toEqual([])
  })

  it('is not refreshed while it has more than five minutes left', async () => {
    const t = await linkedWith(NOW.getTime() + HOUR)
    await t.call('GET', '/brands/casa/google')
    expect(t.g.calls.filter((c) => c.includes('token'))).toEqual([])
  })

  it('two reads at once spend one refresh', async () => {
    const t = await linkedWith(NOW.getTime())
    await Promise.all([t.call('GET', '/brands/casa/google'), t.call('GET', '/brands/casa/google')])
    expect(t.g.calls.filter((c) => c.includes('token'))).toHaveLength(1)
  })

  it('a refresh Google refuses asks for a new sign-in', async () => {
    const t = await linkedWith(NOW.getTime())
    t.g.state.refreshRefused = true
    const res = await t.call('GET', '/brands/casa/google')
    expect(res).toMatchObject({ status: 409, data: { code: 'GOOGLE_RECONNECT' } })
  })
})

describe('Post reply', () => {
  async function withReview() {
    const t = await setup()
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('r1', 'TWO', '2026-10-05T10:00:00Z'),
      gReview('r2', 'FIVE', '2026-10-04T10:00:00Z'),
    ]
    await t.job(null).once()
    t.g.calls.length = 0
    return t
  }

  it('sends the reply to Google and keeps Google’s answer on the review', async () => {
    const t = await withReview()
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', {
      text: '  Sorry, Wei Ling.  ',
    })
    expect(res.data).toEqual({
      status: 'sent',
      reply: { text: 'Sorry, Wei Ling.', at: '2026-10-06T04:00:02.000Z', state: 'PENDING' },
    })
    expect(t.g.state.replies).toEqual([{ review: 'r1', comment: 'Sorry, Wei Ling.' }])
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1).toMatchObject({
      reply: { text: 'Sorry, Wei Ling.', state: 'PENDING' },
      job: { status: 'sent' },
    })
  })

  it('an edit replaces the reply', async () => {
    const t = await withReview()
    await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    t.setNow(new Date(NOW.getTime() + 60_000))
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', {
      text: 'Sorry, Wei Ling. Come back.',
    })
    expect(res.status).toBe(200)
    expect(t.g.state.replies.map((r) => r.comment)).toEqual([
      'Sorry.',
      'Sorry, Wei Ling. Come back.',
    ])
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1.reply.text).toBe('Sorry, Wei Ling. Come back.')
  })

  it('a refusal keeps a short reason and the words, never Google’s message, and a Retry sends it', async () => {
    const t = await withReview()
    t.g.state.replyStatus = 403
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    expect(res).toMatchObject({ status: 502, data: { code: 'GOOGLE_REFUSED' } })
    expect(JSON.stringify(errors.mock.calls)).not.toContain('secret words')
    errors.mockRestore()
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1).toMatchObject({
      reply: null,
      job: { status: 'failed', reason: 'GOOGLE_REFUSED', text: 'Sorry.' },
    })
    t.g.state.replyStatus = null
    t.setNow(new Date(NOW.getTime() + 10_000))
    expect((await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })).status).toBe(
      200,
    )
  })

  it('no answer from Google says the reply may be up, and allows a Retry', async () => {
    const t = await withReview()
    t.g.state.replyHangs = true
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    vi.restoreAllMocks()
    expect(res).toMatchObject({ status: 504, data: { code: 'GOOGLE_NO_ANSWER' } })
    const r1 = (await t.list()).reviews.find((r: { id: string }) => r.id === 'r1')
    expect(r1.job).toMatchObject({ status: 'failed', reason: 'GOOGLE_NO_ANSWER' })
  })

  it('a second press while the first is on its way sends nothing', async () => {
    const t = await withReview()
    await t.call('POST', '/ops/brandbase/brand.state', { brand: 'casa' })
    // The first press's claim, held.
    const { call } = await import('@brandfactory/core/src/run')
    await call(t.core, {
      authorization: 'Bearer member',
      pack: 'brandbase',
      op: 'review.reply_claim',
      input: { brand: 'casa', id: 'r1', text: 'Sorry.' },
      internal: true,
    })
    const res = await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'Sorry.' })
    expect(res).toMatchObject({ status: 409, data: { code: 'SENDING' } })
    expect(t.g.state.replies).toEqual([])
  })

  it('refuses a reply past Google’s 4096 bytes, an empty one, and one for a brand with no location', async () => {
    const t = await withReview()
    expect(
      (await t.call('POST', '/brands/casa/reviews/r1/reply', { text: 'é'.repeat(2049) })).status,
    ).toBe(400)
    expect((await t.call('POST', '/brands/casa/reviews/r1/reply', { text: '   ' })).status).toBe(
      400,
    )
    expect(await t.call('POST', '/brands/osteria/reviews/r1/reply', { text: 'Hi' })).toMatchObject({
      status: 409,
      data: { code: 'GOOGLE_NOT_LINKED' },
    })
    expect((await t.call('POST', '/brands/temper/reviews/r1/reply', { text: 'Hi' })).status).toBe(
      404,
    )
    expect(t.g.state.replies).toEqual([])
  })
})

describe('Regenerate', () => {
  async function withReview(opts: Parameters<typeof setup>[0] = {}) {
    const t = await setup(opts)
    await t.connect()
    await t.pick()
    t.g.state.reviews = [gReview('r1', 'TWO', '2026-10-05T10:00:00Z')]
    await t.job(null).once()
    return t
  }

  it('writes a draft in the brand’s voice and keeps it with its cost', async () => {
    const t = await withReview()
    const res = await t.call('POST', '/brands/casa/reviews/r1/draft')
    expect(res.data).toEqual({ text: 'Grazie, Wei Ling! See you soon.', n: 1 })
    const sent = t.or!.bodies[0] as { messages: { content: string }[]; max_tokens: number }
    const input = JSON.parse(sent.messages[1]!.content) as Json
    // The reviewer's first name only; the words and stars; the brand and its voice.
    expect(input).toMatchObject({
      brand: 'Casa Vostra',
      review: { stars: 2, reviewer: 'Wei', words: 'Words of r1' },
    })
    expect(JSON.stringify(input)).not.toContain('Ong')
    expect(sent.max_tokens).toBe(400)
    expect((await t.list()).reviews[0].draft).toEqual({
      text: 'Grazie, Wei Ling! See you soon.',
      n: 1,
    })
    expect(await t.db.query('select cost_usd::text as c from brandbase.review_drafts')).toEqual([
      { c: '0.000300' },
    ])
  })

  it('stops at the cap per review', async () => {
    const t = await withReview()
    for (let i = 0; i < 3; i++)
      expect((await t.call('POST', '/brands/casa/reviews/r1/draft')).status).toBe(200)
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 409,
      data: { code: 'DRAFT_CAP' },
    })
    expect(t.or!.fetch).toHaveBeenCalledTimes(3)
  })

  it('stops at the day’s cap, counted from the stored drafts after a restart', async () => {
    const t = await withReview({ spent: 0.999 })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_BUDGET' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('one draft at a time per review: a second press meanwhile asks nothing', async () => {
    const t = await withReview({ drafts: fakeOpenRouter('Grazie!', 0.0003, 200) })
    const [a, b] = await Promise.all([
      t.call('POST', '/brands/casa/reviews/r1/draft'),
      t.call('POST', '/brands/casa/reviews/r1/draft'),
    ])
    expect([a.status, b.status].sort()).toEqual([200, 409])
    expect([a.data.code, b.data.code]).toContain('DRAFTING')
    expect(t.or!.fetch).toHaveBeenCalledTimes(1)
  })

  it('an answer with no reply still counts against the cap per review', async () => {
    const or = fakeOpenRouter('')
    const t = await withReview({ drafts: or })
    for (let i = 0; i < 3; i++) {
      expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
        status: 502,
        data: { code: 'DRAFTS_EMPTY' },
      })
    }
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 409,
      data: { code: 'DRAFT_CAP' },
    })
    expect(or.fetch).toHaveBeenCalledTimes(3)
    // Each paid call is in the ledger, though no draft was kept (written beside the answer).
    await vi.waitFor(async () => {
      const spent = await t.db.query<{ n: number }>(
        'select count(*)::int as n from brandbase.review_spend',
      )
      expect(spent[0]!.n).toBe(3)
    })
  })

  it('one brand may spend at most half of the day’s cap', async () => {
    const t = await withReview({ spent: 0.5, brands: { casa: 0.5 } })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_BUDGET' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('keeps each paid call in the ledger, which outlives a Disconnect', async () => {
    const t = await withReview()
    await t.call('POST', '/brands/casa/reviews/r1/draft')
    const read = () =>
      t.db.query<{ usd: string }>(
        "select usd::text from brandbase.review_spend where brand_id = 'casa'",
      )
    await vi.waitFor(async () => expect(await read()).toHaveLength(1))
    await t.call('DELETE', '/brands/casa/google')
    expect(await read()).toEqual([{ usd: '0.000300' }])
  })

  it('writes no draft for a brand the ledger’s principal does not reach, and asks nothing', async () => {
    const t = await setup()
    const start = await t.call('POST', '/google/connect-all', { brands: ['temper'] }, 'both')
    const st = new URL(start.data.url as string).searchParams.get('state')!
    await t.call('POST', '/google/callback', { code: 'code-111', state: st }, 'both')
    await t.call('PUT', '/brands/temper/google/location', { account: '111', id: '9001' }, 'both')
    t.g.state.reviews = [gReview('r1', 'TWO', '2026-10-05T10:00:00Z')]
    await t.job(null).once()
    expect(
      await t.call('POST', '/brands/temper/reviews/r1/draft', undefined, 'both'),
    ).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_OFF' },
    })
    expect(t.or!.fetch).not.toHaveBeenCalled()
  })

  it('is off without a key', async () => {
    const t = await withReview({ drafts: null })
    expect(await t.call('POST', '/brands/casa/reviews/r1/draft')).toMatchObject({
      status: 503,
      data: { code: 'DRAFTS_OFF' },
    })
  })
})

describe('the reviews job', () => {
  it('reads every page on a first read, then stops at the first page with a review stored unchanged', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = Array.from({ length: 120 }, (_, i) =>
      gReview(`r${i}`, 'FOUR', new Date(Date.UTC(2026, 8, 1) + i * HOUR).toISOString()),
    )
    const infos = vi.spyOn(console, 'info').mockImplementation(() => undefined)
    const first = await t.job().once()
    expect(first).toMatchObject({ brands: 1, read: 1, added: 120, changed: 0, failed: 0 })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(3)
    // The log holds counts only.
    expect(JSON.stringify(infos.mock.calls)).not.toMatch(/Words of|Wei Ling|access:|refresh:/)
    infos.mockRestore()
    t.g.calls.length = 0
    // One review changed on Google (its reply), one new: the first page holds both, and stored ones.
    t.g.state.reviews[5] = {
      ...t.g.state.reviews[5]!,
      updateTime: '2026-10-06T03:00:00Z',
      reviewReply: {
        comment: 'Thanks',
        updateTime: '2026-10-06T03:00:00Z',
        reviewReplyState: 'APPROVED',
      },
    }
    t.g.state.reviews.push(gReview('new', 'ONE', '2026-10-06T03:30:00Z'))
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    const second = await t.job().once()
    expect(second).toMatchObject({ read: 1, added: 1, changed: 1 })
    expect(t.g.calls.filter((c) => c.endsWith('/reviews'))).toHaveLength(1)
    const list = await t.list()
    expect(list.reviews).toHaveLength(121)
    expect(list.reviews[0]).toMatchObject({ id: 'new', stars: 1 })
    expect(list.reviews.find((r: { id: string }) => r.id === 'r5').reply).toMatchObject({
      text: 'Thanks',
      state: 'APPROVED',
    })
    expect(list.sync.error).toBe(null)
    const [sync] = await t.db.query<{ total: number }>('select total from brandbase.review_syncs')
    expect(sync!.total).toBe(121)
  })

  it('backs off a location Google limits, and reads it again once the wait is over', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviewsStatus = 429
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect(await t.job().once()).toMatchObject({ read: 0, failed: 1 })
    expect((await t.list()).sync).toEqual({ at: null, error: 'GOOGLE_LIMITED' })
    t.g.calls.length = 0
    t.setNow(new Date(NOW.getTime() + 10 * 60_000))
    expect(await t.job().once()).toMatchObject({ waiting: 1, read: 0 })
    expect(t.g.calls).toEqual([])
    t.g.state.reviewsStatus = null
    t.setNow(new Date(NOW.getTime() + 16 * 60_000))
    expect(await t.job().once()).toMatchObject({ read: 1, failed: 0 })
    vi.restoreAllMocks()
  })

  it('refreshes a token that runs out, as its principal, and keeps it', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.setNow(new Date(NOW.getTime() + 2 * HOUR))
    expect(await t.job().once()).toMatchObject({ read: 1 })
    expect(t.g.calls.filter((c) => c.includes('/token'))).toHaveLength(2)
    const [row] = (await t.accounts()).filter((a) => a.platform === 'google')
    const open = t.g.app.openTokens(row!.tokens, bound('google', 'casa', '111'))
    expect(open.expiresAt).toBe(NOW.getTime() + 2 * HOUR + 3599 * 1000)
  })

  it('a dead token is recorded as one to connect again', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.refreshRefused = true
    t.setNow(new Date(NOW.getTime() + 2 * HOUR))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await t.job().once()
    vi.restoreAllMocks()
    expect((await t.list()).sync.error).toBe('GOOGLE_RECONNECT')
  })

  it('drafts each new review with words or stars and no reply, once, and stops at the day’s cap', async () => {
    const or = fakeOpenRouter('Thank you!', 0.2)
    const t = await setup({ drafts: or })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('a', 'FIVE', '2026-10-05T10:00:00Z'),
      gReview('b', 'ONE', '2026-10-05T11:00:00Z'),
      gReview('c', 'THREE', '2026-10-05T12:00:00Z'),
      gReview('d', 'FOUR', '2026-10-05T13:00:00Z'),
      gReview('replied', 'FIVE', '2026-10-05T09:00:00Z', {
        reviewReply: { comment: 'Thanks', updateTime: '2026-10-05T09:30:00Z' },
      }),
    ]
    const run = await t.job().once()
    // $0.20 each, newest first: one brand may spend half of the $1 day; a draft is asked while the
    // brand is under its share (it may pass it by one answer's cost), then the cap stops the run.
    expect(run).toMatchObject({ added: 5, drafted: 3, stopped: 'budget' })
    const drafted = await t.db.query<{ review_id: string }>(
      'select review_id from brandbase.review_drafts order by review_id',
    )
    expect(drafted.map((d) => d.review_id)).toEqual(['b', 'c', 'd'])
    // The next run asks nothing more of the drafted ones, and the cap still holds.
    or.fetch.mockClear()
    await t.job().once()
    expect(or.fetch).not.toHaveBeenCalled()
  })

  it('skips a review Google gives no stars', async () => {
    const t = await setup({ drafts: null })
    await t.connect()
    await t.pick()
    t.g.state.reviews = [
      gReview('a', 'STAR_RATING_UNSPECIFIED', '2026-10-05T10:00:00Z'),
      gReview('b', 'FIVE', '2026-10-05T10:00:00Z'),
    ]
    expect(await t.job().once()).toMatchObject({ added: 1, skipped: 1 })
  })
})

describe('helpers', () => {
  it('reads a Google review as the pack keeps it', () => {
    expect(
      reviewOf({
        reviewId: 'abc_-=',
        reviewer: { isAnonymous: true, displayName: 'A Google user' },
        starRating: 'THREE',
        createTime: '2026-10-05T10:00:00.123456Z',
        reviewReply: {
          comment: 'Thanks\u0000',
          updateTime: 'bad',
          reviewReplyState: 'REVIEW_REPLY_STATE_UNSPECIFIED',
        },
      }),
    ).toEqual({
      id: 'abc_-=',
      stars: 3,
      author: 'A Google user',
      anonymous: true,
      text: '',
      createdAt: '2026-10-05T10:00:00.123Z',
      updatedAt: '2026-10-05T10:00:00.123Z',
      replyText: 'Thanks',
      replyAt: null,
      replyState: null,
    })
    expect(
      reviewOf({ reviewId: 'a/b', starRating: 'FIVE', createTime: '2026-10-05T10:00:00Z' }),
    ).toBe(null)
  })

  it('suggests the location whose name holds most of the brand’s words', () => {
    const at = (id: string, title: string) => ({ account: '1', id, title, address: '' })
    const all = [at('1', 'Temper Bar'), at('2', 'Casa Vostra Orchard'), at('3', 'Casa Nostra')]
    expect(suggest('Casa Vostra', all)).toBe('2')
    expect(suggest('Carlitos', all)).toBe(null)
    expect(suggest('Temper', all)).toBe('1')
  })
})
