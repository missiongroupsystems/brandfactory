import { call } from '@brandfactory/core/src/run'
import { expect, vi } from 'vitest'
import { googleApp } from './google'
import { reviewsJob } from './google-reviews'
import { reviewDrafter } from './review-drafts'
import { NOW, serve } from './test-core'

// The fake Google and OpenRouter the Google tests share (google.test.ts, google-reviews.test.ts).
export const HOUR = 60 * 60 * 1000
export type Json = Record<string, unknown>

/** A Google review as the v4 API lists it. */
export function gReview(id: string, stars: string, at: string, extra: Json = {}): Json {
  return {
    name: `accounts/111/locations/9001/reviews/${id}`,
    reviewId: id,
    reviewer: {
      displayName: 'Wei Ling Ong',
      profilePhotoUrl: `https://lh3.googleusercontent.com/a/photo-${id}=s120-c-rp-mo-br100`,
      isAnonymous: false,
    },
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
export function fakeGoogle() {
  const calls: string[] = []
  let issued = 0
  const state = {
    refreshRefused: false,
    /** Google's answer to the reviews read while set: a status. */
    reviewsStatus: null as number | null,
    /** The page (its token) Google answers with 429 while set. */
    failPage: null as string | null,
    /** The location whose reviews Google answers with 429 while set. */
    limitLocation: null as string | null,
    replyStatus: null as number | null,
    replyHangs: false,
    noRefreshToken: false,
    /** The accounts list holds no PERSONAL account, only a shared location group. */
    noPersonal: false,
    /** Location 9001's reviews. */
    reviews: [] as Json[],
    /** Location 9003's reviews (Casa Vostra Jem). */
    jemReviews: [] as Json[],
    replies: [] as { location: string; review: string; comment: string }[],
    /** Each location's Business Information metadata (`readMask=metadata`). */
    metadata: {
      '9001': { placeId: 'ChIJcasaOrchard', mapsUri: 'https://maps.google.com/maps?cid=9001' },
      '9003': { mapsUri: 'https://maps.google.com/maps?cid=9003' },
    } as Record<string, Json>,
    /** Google's answer to a location's metadata while set: a status. */
    linkStatus: null as number | null,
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
      { name: 'locations/9003', title: 'Casa Vostra Jem', storefrontAddress: {} },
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
        scope: 'openid https://www.googleapis.com/auth/business.manage',
        // The Google user's own id is the token's subject.
        id_token: [
          Buffer.from('{"alg":"RS256"}').toString('base64url'),
          Buffer.from(
            JSON.stringify({ sub: acct, iss: 'https://accounts.google.com', aud: 'client-id' }),
          ).toString('base64url'),
          'sig',
        ].join('.'),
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
      if (!url.searchParams.get('pageToken') && !state.noPersonal) {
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
    const one = /^\/v1\/locations\/(\d+)$/.exec(url.pathname)
    if (url.host === 'mybusinessbusinessinformation.googleapis.com' && one && method === 'GET') {
      expect(url.searchParams.get('readMask')).toBe('metadata')
      if (state.linkStatus)
        return json({ error: { status: 'PERMISSION_DENIED' } }, state.linkStatus)
      return json({ name: `locations/${one[1]}`, metadata: state.metadata[one[1]!] ?? {} })
    }
    const list = /^\/v4\/accounts\/111\/locations\/(9001|9003)\/reviews$/.exec(url.pathname)
    if (url.host === 'mybusiness.googleapis.com' && list && method === 'GET') {
      if (state.reviewsStatus)
        return json({ error: { status: 'RESOURCE_EXHAUSTED' } }, state.reviewsStatus)
      if (state.limitLocation === list[1])
        return json({ error: { status: 'RESOURCE_EXHAUSTED' } }, 429)
      expect(url.searchParams.get('orderBy')).toBe('updateTime desc')
      if (state.failPage && url.searchParams.get('pageToken') === state.failPage) {
        return json({ error: { status: 'RESOURCE_EXHAUSTED' } }, 429)
      }
      const size = Number(url.searchParams.get('pageSize'))
      expect(size).toBe(50)
      const from = Number(url.searchParams.get('pageToken') ?? 0)
      const sorted = [...(list[1] === '9003' ? state.jemReviews : state.reviews)].sort((a, b) =>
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
    const reply = /^\/v4\/accounts\/111\/locations\/(9001|9003)\/reviews\/([^/]+)\/reply$/.exec(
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
      state.replies.push({ location: reply[1]!, review: reply[2]!, comment })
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
export function fakeOpenRouter(
  reply = 'Grazie, Wei Ling! See you soon.',
  cost = 0.0003,
  delayMs = 0,
) {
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

/** A stand-in for OpenRouter that answers with each content in turn, the last one after that. */
export function fakeModel(contents: string[], cost = 0.0003) {
  const bodies: Json[] = []
  const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    expect(String(input)).toBe('https://openrouter.test/api/v1/chat/completions')
    bodies.push(JSON.parse(String(init?.body)) as Json)
    const content = contents[Math.min(bodies.length, contents.length) - 1]
    return new Response(JSON.stringify({ choices: [{ message: { content } }], usage: { cost } }), {
      status: 200,
    })
  })
  return { fetch, bodies }
}

export const CONFIG = {
  apiKey: 'or-key',
  model: 'deepseek/deepseek-v4.1-flash',
  providers: ['p'],
  dailyUsd: 1,
  perReview: 3,
  upstream: 'https://openrouter.test/api/v1',
}

export async function setup(
  opts: {
    drafts?: ReturnType<typeof fakeOpenRouter> | null
    spent?: number
    brands?: Record<string, number>
    /** The ledger refuses every write. */
    ledgerFails?: boolean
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
      record: async (brand, usd) => {
        if (opts.ledgerFails) throw new Error('the ledger is down')
        return call(late.t!.core, {
          authorization: undefined,
          as: 'both',
          internal: true,
          pack: 'brandbase',
          op: 'review.spend_add',
          input: { brand, usd },
        })
      },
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
