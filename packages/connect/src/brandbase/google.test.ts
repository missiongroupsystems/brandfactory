import { describe, expect, it } from 'vitest'
import { bound } from './accounts'
import { linkOf, photoOf, reviewOf, type Tokens } from './google'
import { gReview, HOUR, setup } from './google-fakes'
import { REFRESH_MARGIN_MS, suggest } from './google-routes'
import { NOW, serve } from './test-core'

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
      scope: 'openid https://www.googleapis.com/auth/business.manage',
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
    expect((await t.stateOf('casa')).google).toEqual({ name: 'Tech Mission', locations: [] })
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

  it('names a sign-in by the Google user, not by a shared business account', async () => {
    const t = await setup()
    t.g.state.noPersonal = true
    await t.connect('casa', 'member', 'code-111')
    await t.connect('osteria', 'member', 'code-333')
    const rows = (await t.accounts()).filter((a) => a.platform === 'google')
    expect(rows.map((r) => [r.brand_id, r.account_id])).toEqual([
      ['casa', '111'],
      ['osteria', '333'],
    ])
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
    // Three servers, each on its own migrated database: about 15 s each on a CI runner.
  }, 90_000)
})

describe('the location a brand reads', () => {
  it('lists every account’s locations once, with the one whose name is closest to the brand’s', async () => {
    const t = await setup()
    await t.connect()
    const res = await t.call('GET', '/brands/casa/google')
    expect(res.data).toEqual({
      account: { name: 'Tech Mission' },
      location: null,
      picked: [],
      locations: [
        { account: '111', id: '9003', title: 'Casa Vostra Jem', address: '' },
        {
          account: '111',
          id: '9001',
          title: 'Casa Vostra Orchard',
          address: '1 Orchard Rd, Singapore',
        },
        { account: '555', id: '9002', title: 'Temper Bar', address: '' },
      ],
      suggested: '9003',
      canPick: true,
    })
  })

  it('answers no account for a brand with none, and reads nothing from Google', async () => {
    const t = await setup()
    const res = await t.call('GET', '/brands/casa/google')
    expect(res.data).toEqual({
      account: null,
      location: null,
      picked: [],
      locations: [],
      suggested: null,
      canPick: false,
    })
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
    const orchard = { account: '111', id: '9001', title: 'Casa Vostra Orchard' }
    expect(res.data).toEqual({ location: orchard, locations: [orchard] })
    expect((await t.stateOf('casa')).google).toEqual({
      name: 'Tech Mission',
      locations: [{ id: '9001', title: 'Casa Vostra Orchard' }],
    })
    expect(await t.list()).toMatchObject({
      linked: true,
      locations: ['Casa Vostra Orchard'],
      reviews: [],
    })
  })

  it('lists and picks locations only for the person who signed in, or an owner or admin', async () => {
    const t = await setup()
    await t.connect('casa', 'member')
    await t.pick('casa', 'member')
    t.g.calls.length = 0
    // `both` is a plain member of casa's company: the location's name only, and no Google read.
    const other = await t.call('GET', '/brands/casa/google', undefined, 'both')
    expect(other.data).toEqual({
      account: { name: 'Tech Mission' },
      location: { account: '111', id: '9001', title: 'Casa Vostra Orchard' },
      picked: [{ account: '111', id: '9001', title: 'Casa Vostra Orchard' }],
      locations: [],
      suggested: null,
      canPick: false,
    })
    expect(
      await t.call('PUT', '/brands/casa/google/location', { account: '555', id: '9002' }, 'both'),
    ).toMatchObject({ status: 403, data: { code: 'FORBIDDEN' } })
    expect(t.g.calls).toEqual([])
    // The company's owner may.
    const owner = await t.call('GET', '/brands/casa/google', undefined, 'owner')
    expect(owner.data).toMatchObject({
      canPick: true,
      locations: [{ id: '9003' }, { id: '9001' }, { id: '9002' }],
    })
    expect(
      (await t.call('PUT', '/brands/casa/google/location', { account: '555', id: '9002' }, 'owner'))
        .status,
    ).toBe(200)
  })

  it('keeps several locations the account manages, in Google’s order, and refuses a bad list', async () => {
    const t = await setup()
    await t.connect()
    const put = (body: unknown) => t.call('PUT', '/brands/casa/google/location', body)
    const orchard = { account: '111', id: '9001' }
    const jem = { account: '111', id: '9003' }
    expect(await put({ locations: [] })).toMatchObject({ status: 400 })
    expect(await put({ locations: [orchard, orchard] })).toMatchObject({ status: 400 })
    expect(await put({ locations: [orchard, { account: '111', id: '4242' }] })).toMatchObject({
      status: 404,
    })
    const res = await put({ locations: [orchard, jem] })
    expect(res.data.locations).toEqual([
      { account: '111', id: '9003', title: 'Casa Vostra Jem' },
      { account: '111', id: '9001', title: 'Casa Vostra Orchard' },
    ])
    expect((await t.call('GET', '/brands/casa/google')).data.picked).toMatchObject([
      { id: '9003' },
      { id: '9001' },
    ])
    expect((await t.stateOf('casa')).google.locations).toEqual([
      { id: '9003', title: 'Casa Vostra Jem' },
      { id: '9001', title: 'Casa Vostra Orchard' },
    ])
    // A stale tab's one-location body never cuts several outlets to one.
    expect(await put(orchard)).toMatchObject({
      status: 409,
      data: { code: 'SEVERAL_LOCATIONS' },
    })
    expect((await t.stateOf('casa')).google.locations).toHaveLength(2)
    // Dropping one keeps the other.
    expect((await put({ locations: [jem] })).status).toBe(200)
    expect(await t.list()).toMatchObject({ linked: true, locations: ['Casa Vostra Jem'] })
    // With one location left, the one-location body still works.
    expect((await put(orchard)).status).toBe(200)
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

describe('helpers', () => {
  it('reads a Google review as the pack keeps it', () => {
    expect(
      reviewOf({
        reviewId: 'abc_-=',
        reviewer: {
          isAnonymous: true,
          displayName: 'A Google user',
          profilePhotoUrl: 'https://lh3.googleusercontent.com/a/stand-in',
        },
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
      // An anonymous reviewer's photo is Google's stand-in: none.
      photo: null,
    })
    expect(
      reviewOf({ reviewId: 'a/b', starRating: 'FIVE', createTime: '2026-10-05T10:00:00Z' }),
    ).toBe(null)
  })

  it('keeps a reviewer photo only over https on a googleusercontent.com host', () => {
    const ok = 'https://lh3.googleusercontent.com/a-/ALV-UjW=s120-c-rp-mo-br100'
    expect(photoOf(ok)).toBe(ok)
    for (const bad of [
      'http://lh3.googleusercontent.com/a/x',
      'https://googleusercontent.com.evil.example/a',
      'https://evil.example/lh3.googleusercontent.com/a',
      'https://lh3.googleusercontent.com/a/"onerror=x',
      'javascript:alert(1)',
      `https://lh3.googleusercontent.com/${'a'.repeat(2048)}`,
      42,
      undefined,
    ])
      expect(photoOf(bad)).toBe(null)
  })

  it('links a location to its reviews by its place id, else to its Maps page, else to nothing', () => {
    expect(
      linkOf({ placeId: 'ChIJN1t_tDeuEmsRUsoyG83frY4', mapsUri: 'https://maps.google.com/x' }),
    ).toBe('https://search.google.com/local/reviews?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4')
    expect(linkOf({ placeId: 'bad id&x=1', mapsUri: 'https://maps.google.com/maps?cid=1' })).toBe(
      'https://maps.google.com/maps?cid=1',
    )
    for (const ok of [
      'https://www.google.com/maps?cid=1',
      'https://www.google.com/maps/place/Casa+Vostra',
      'https://maps.app.goo.gl/AbC123',
    ])
      expect(linkOf({ mapsUri: ok })).toBe(ok)
    for (const bad of [
      'https://maps.evil.example/maps?cid=1',
      'https://www.google.com/search?q=x',
      'https://evil.google.com/maps',
      'https://maps.app.goo.gl.evil.example/x',
    ])
      expect(linkOf({ mapsUri: bad })).toBe('')
    expect(linkOf({ mapsUri: 'http://maps.google.com/maps?cid=1' })).toBe('')
    expect(linkOf(undefined)).toBe('')
  })

  it('suggests the location whose name holds most of the brand’s words', () => {
    const at = (id: string, title: string) => ({ account: '1', id, title, address: '' })
    const all = [at('1', 'Temper Bar'), at('2', 'Casa Vostra Orchard'), at('3', 'Casa Nostra')]
    expect(suggest('Casa Vostra', all)).toBe('2')
    expect(suggest('Carlitos', all)).toBe(null)
    expect(suggest('Temper', all)).toBe('1')
  })
})
