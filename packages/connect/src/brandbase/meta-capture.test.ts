import { createHmac } from 'node:crypto'
import { createCore } from '@brandfactory/core/src/app'
import { type Files } from '@brandfactory/core/src/files'
import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { describe, expect, it, vi } from 'vitest'
import { metaApp } from './meta'
import { captionOf, idOf, metaHandler, permalinkIn, saveBound, SAY } from './meta-capture'
import { batchesOf } from './meta-inbox'
import { messagingOf, metaPoll } from './meta-poll'
import { type MetaHooks } from './meta-webhooks'
import { accountRoutes } from './routes'
import { NOW, testCore } from './test-core'

const IG = '17841400000000001'
const PAGE = '100000000000001'
const TOKEN = 'page-token'
const SECRET = 'app-secret'
const AGENT = 'owner/meta'
const SENDER = '5001'
const REEL = 'https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=1&signature=x'
const CDN = 'https://scontent-sin6-1.cdninstagram.com/v/reel.mp4'
const PERMALINK = 'https://www.instagram.com/reel/DAbc123xyz/'
const VIDEO = new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 1, 2, 3, 4])

const files: Files = {
  secret: 'x'.repeat(32),
  publicUrl: 'https://core.test',
  store: {
    signedWriteUrl: async (_key, type) => ({
      url: 'https://storage.test/put',
      headers: { 'content-type': type },
    }),
    signedReadUrl: async (key, ttl) => `https://storage.test/${key}?ttl=${ttl}`,
  },
}

type Sent = { path: string; params: Record<string, string> }

/**
 * Meta's Graph API, its media hosts and the storage, as stand-ins: every request is kept, and
 * nothing reaches the network. The state says what each read answers.
 */
function fakes() {
  const graph: Sent[] = []
  const media: { url: string; method: string; bytes: number }[] = []
  const state = {
    conversations: [] as unknown[],
    messenger: [] as unknown[],
    posts: [] as unknown[],
    /** Senders' profiles, by IGSID. */
    people: { [SENDER]: { name: 'Ana Lee', username: 'ana.cooks' } } as Record<string, unknown>,
    /** What a read of a message answers (the Conversations API). */
    message: {} as Record<string, unknown>,
    /** What a read of a media id's permalink answers. */
    permalink: null as string | null,
    /** Meta refuses the token: it expired. */
    expired: false,
    /** Meta fails for a while on a person's name. */
    busy: false,
    mediaType: 'video/mp4',
    mediaLength: VIDEO.length as number | null,
    /** Holds the media back until it settles. */
    held: Promise.resolve() as Promise<void>,
  }
  const graphFetch = async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    const params = Object.fromEntries(
      init?.method === 'POST' ? new URLSearchParams(String(init.body)) : url.searchParams,
    )
    const path = url.pathname.replace('/v26.0', '')
    graph.push({ path, params })
    if (params.access_token === 'dead') {
      return Response.json({ error: { message: 'expired', code: 190 } }, { status: 400 })
    }
    if (params.access_token === 'limited') {
      return Response.json({ error: { message: 'no permission', code: 200 } }, { status: 403 })
    }
    expect(params.access_token).toBe(TOKEN)
    if (state.expired) {
      return Response.json({ error: { message: 'expired', code: 190 } }, { status: 400 })
    }
    if (path.endsWith('/conversations')) {
      return Response.json({
        data: params.platform === 'messenger' ? state.messenger : state.conversations,
      })
    }
    if (path.endsWith('/media')) return Response.json({ data: state.posts })
    if (params.fields === 'name,username') {
      if (state.busy) {
        return Response.json({ error: { message: 'busy', code: 2 } }, { status: 500 })
      }
      const person = state.people[path.slice(1)]
      return person
        ? Response.json(person)
        : Response.json({ error: { message: 'no', code: 100 } }, { status: 400 })
    }
    if (params.fields === 'name,profile_pic') {
      const person = state.people[path.slice(1)] as { name?: string } | undefined
      return Response.json({
        name: person?.name,
        profile_pic: `https://scontent.cdninstagram.com${path}.jpg`,
      })
    }
    if (params.fields === 'profile_picture_url') {
      return Response.json({ profile_picture_url: 'https://scontent.cdninstagram.com/own.jpg' })
    }
    const asked = /^business_discovery\.username\((.+)\)/.exec(params.fields ?? '')?.[1]
    if (asked) {
      return asked.includes('creator')
        ? Response.json({
            business_discovery: {
              profile_picture_url: `https://scontent.cdninstagram.com/${asked}.jpg`,
            },
          })
        : Response.json({ error: { message: 'no', code: 110 } }, { status: 400 })
    }
    if (params.fields?.startsWith('shares')) return Response.json(state.message)
    if (params.fields === 'permalink') {
      return state.permalink
        ? Response.json({ permalink: state.permalink })
        : Response.json({ error: { message: 'no', code: 10 } }, { status: 400 })
    }
    return Response.json({ recipient_id: SENDER, message_id: 'm-1' })
  }
  const app = metaApp({
    appId: 'a',
    appSecret: SECRET,
    configId: 'c',
    redirectUrl: 'https://brandbase.test/connect/meta',
    masterKey: Buffer.alloc(32, 7),
    fetch: graphFetch as typeof fetch,
  })
  const other = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    if (url === REEL) return new Response(null, { status: 302, headers: { location: CDN } })
    if (url === CDN) {
      await state.held
      const headers: Record<string, string> = { 'content-type': state.mediaType }
      if (state.mediaLength !== null) headers['content-length'] = String(state.mediaLength)
      return new Response(VIDEO, { headers })
    }
    if (url === 'https://storage.test/put') {
      const bytes = new Uint8Array(await new Response(init!.body).arrayBuffer())
      media.push({ url, method: init!.method!, bytes: bytes.length })
      return new Response(null, { status: 200 })
    }
    throw new Error(`no fake for ${url}`)
  }
  return { app, graph, media, state, fetch: other as typeof fetch }
}

/** The DMs the account sent, in order: their text and their quick replies. */
const dms = (graph: Sent[]) =>
  graph
    .filter((g) => g.path === `/${PAGE}/messages`)
    .map((g) => {
      const m = JSON.parse(g.params.message!) as {
        text: string
        quick_replies?: { title: string; payload: string }[]
      }
      return { to: JSON.parse(g.params.recipient!).id as string, ...m }
    })

interface SetUp {
  /** The save account: casa's own Instagram too (`shared`), one that only saves, or none. */
  saves?: 'shared' | 'only' | 'none'
  /** Who company A lets save. */
  people?: string[]
}

/**
 * casa's Instagram account is company A's save account too, and @ana.cooks may save; the agent
 * reaches company A (casa, osteria).
 */
async function setUp({ saves = 'shared', people = ['ana.cooks'] }: SetUp = {}) {
  const f = fakes()
  const t = await testCore(NOW, files)
  const metaHooks: MetaHooks = {
    verifyToken: 'v',
    appSecret: SECRET,
    as: AGENT,
  }
  const handler = metaHandler(t.core, f.app, metaHooks, f.fetch)
  const app = createCore(t.core)
  app.route('/', accountRoutes(t.core, { meta: f.app, metaHooks }, handler))
  await addPrincipal(t.db, AGENT, 'owner')
  await setLoadout(t.db, AGENT, 'brandbase', [
    'inbox.meta_receive',
    'account.read',
    'account.meta_list',
    'brand.list',
    'capture.accounts',
    'capture.forget_people',
    'capture.page_used',
    'capture.take',
    'capture.file',
    'capture.save',
    'capture.drop',
  ])
  const hourAgo = new Date(NOW.getTime() - 60 * 60 * 1000).toISOString()
  if (saves !== 'only') {
    await t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by, updated_at) values
        ('casa', 'facebook', $1, 'Casa Vostra', $3, '{"via": "meta"}', 'owner', $6),
        ('casa', 'instagram', $2, 'casavostra', $4, $5, 'owner', $6)`,
      [
        PAGE,
        IG,
        f.app.sealToken(TOKEN, `facebook:casa:${PAGE}`),
        f.app.sealToken(TOKEN, `instagram:casa:${IG}`),
        JSON.stringify({ via: 'meta', pageId: PAGE }),
        hourAgo,
      ],
    )
  }
  if (saves !== 'none') {
    await t.db.query(
      `insert into brandbase.capture_accounts (account_id, org_id, username, page_id, tokens, connected_by, created_at)
        values ($1, 'co-a', 'mission.saves', $2, $3, 'owner', $4)`,
      [IG, PAGE, f.app.sealToken(TOKEN, saveBound('co-a', IG)), hourAgo],
    )
  }
  for (const handle of people) {
    await t.db.query(
      `insert into brandbase.capture_people (org_id, handle, allowed, at) values ('co-a', $1, true, $2)`,
      [handle, hourAgo],
    )
  }
  const request = async (method: string, path: string, token = 'owner', body?: unknown) => {
    const res = await app.request(path, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
    return { status: res.status, data: (await res.json()) as Record<string, unknown> }
  }
  /** A delivery, signed as Meta signs it; the jobs after the 200 are waited for. */
  const deliver = async (...messaging: unknown[]) => {
    const body = JSON.stringify({
      object: 'instagram',
      entry: [{ id: IG, time: NOW.getTime(), messaging }],
    })
    const signature = `sha256=${createHmac('sha256', SECRET).update(body).digest('hex')}`
    const res = await app.request('/webhooks/meta', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-hub-signature-256': signature },
      body,
    })
    await handler.capture.idle()
    return res.status
  }
  const inbox = () =>
    t.db.query<{ id: string; text: string }>(
      'select id, text from brandbase.inbox_messages order by received_at, id',
    )
  const pasted = () =>
    t.db.query<{ id: string; brand_id: string; reference: Record<string, unknown> }>(
      'select id, brand_id, reference from brandbase.pasted_links order by id',
    )
  return { ...t, ...f, meta: f.app, handler, app, request, deliver, inbox, pasted }
}

const dm = (mid: string, text: string, sender = SENDER, more: Record<string, unknown> = {}) => ({
  sender: { id: sender },
  recipient: { id: IG },
  timestamp: NOW.getTime() - 1000,
  message: { mid, text, ...more },
})
const share = (mid: string, sender = SENDER, type = 'ig_reel', url = REEL, more = {}) => ({
  sender: { id: sender },
  recipient: { id: IG },
  timestamp: NOW.getTime() - 1000,
  message: { mid, attachments: [{ type, payload: { url, ...more } }] },
})
const tap = (mid: string, id: string, brand: string, title = brand) =>
  dm(mid, title, SENDER, { quick_reply: { payload: `cap:${id}:${brand}` } })

describe('Instagram capture', () => {
  it('gives the Inbox’s id for Meta’s, and reads a post’s address in one form', () => {
    const [b] = batchesOf(
      { object: 'instagram', entry: [{ id: IG, messaging: [dm('mid-9', 'Hi')] }] },
      NOW.getTime(),
    )
    expect(b!.items[0]!.id).toBe(idOf('mid-9'))
    expect(permalinkIn('see https://instagram.com/reels/DAbc123xyz?igsh=1')).toBe(PERMALINK)
    expect(permalinkIn('https://www.instagram.com/p/C9/')).toBe('https://www.instagram.com/p/C9/')
    expect(permalinkIn('https://evil.example/reel/x/')).toBeNull()
  })

  it('shows the company’s save accounts, who may save and who asked, with no token', async () => {
    const t = await setUp({ saves: 'only' })
    t.state.people['7001'] = { name: 'Guest', username: 'guest' }
    await t.deliver(share('mid-x', '7001'))
    const read = (token?: string) => t.request('GET', '/brands/osteria/saving', token)
    expect((await read()).data).toEqual({
      manage: true,
      accounts: [{ id: IG, username: 'mission.saves', brand: null, dead: false }],
      people: [{ handle: 'ana.cooks', name: '', brands: null }],
      asking: [{ handle: 'guest', name: 'Guest' }],
    })
    expect((await read('member')).data).toMatchObject({ manage: false, people: [], asking: [] })
    await addPrincipal(t.db, 'b-owner')
    await setLoadout(t.db, 'b-owner', 'brandbase', ['capture.settings'])
    expect((await read('b-owner')).status).toBe(404)
  })

  it('gives pictures of its accounts, of who wrote to them and of creators, to an admin alone', async () => {
    const t = await setUp({ people: ['ana.cooks', 'chef.creator', 'private.person'] })
    t.state.conversations = [
      {
        participants: {
          data: [
            { id: IG, username: 'mission.saves' },
            { id: SENDER, username: 'Ana.Cooks' },
          ],
        },
      },
      { participants: { data: [{ id: '7001', username: 'guest' }] } },
    ]
    t.state.people['7001'] = { name: 'Guest', username: 'guest' }
    const read = async (token?: string) =>
      (await t.request('GET', '/brands/osteria/saving/faces', token)).data
    expect(await read()).toEqual({
      accounts: { [IG]: 'https://scontent.cdninstagram.com/own.jpg' },
      people: {
        'ana.cooks': `https://scontent.cdninstagram.com/${SENDER}.jpg`,
        'chef.creator': 'https://scontent.cdninstagram.com/chef.creator.jpg',
      },
      recent: [
        {
          handle: 'ana.cooks',
          name: 'Ana Lee',
          picture: `https://scontent.cdninstagram.com/${SENDER}.jpg`,
        },
        { handle: 'guest', name: 'Guest', picture: 'https://scontent.cdninstagram.com/7001.jpg' },
      ],
    })
    // Kept for some hours: Meta is not asked again.
    const calls = t.graph.length
    await read()
    expect(t.graph).toHaveLength(calls)
    expect(await read('member')).toEqual({ accounts: {}, people: {}, recent: [] })
  })

  it('gives the picture of someone who shared long ago, and our own copy where the company keeps one', async () => {
    const t = await setUp({ people: ['ana.cooks', 'kept.person', 'private.person'] })
    const copy = `/files/${'a'.repeat(43)}/brandbase/00000000-0000-4000-8000-000000000001.webp`
    await t.db.query(
      `insert into brandbase.account_profiles (org_id, handle, picture) values
        ('co-a', 'kept.person', $1), ('co-a', 'mission.saves', $1), ('co-b', 'private.person', $1)`,
      [copy],
    )
    // Ana shared once and is in none of the latest conversations.
    await t.deliver(share('mid-old'))
    t.graph.length = 0
    const got = (await t.request('GET', '/brands/osteria/saving/faces')).data
    expect(got.people).toEqual({
      'ana.cooks': `https://scontent.cdninstagram.com/${SENDER}.jpg`,
      'kept.person': `https://core.test${copy}`,
    })
    // Only the one with no picture anywhere is asked of Business Discovery.
    const asked = t.graph.filter((g) => g.params.fields?.startsWith('business_discovery'))
    expect(asked.map((g) => g.params.fields)).toEqual([
      'business_discovery.username(private.person){profile_picture_url}',
    ])
    expect((await t.request('GET', '/brands/osteria/saving/faces', 'member')).data).toEqual({
      accounts: {},
      people: {},
      recent: [],
    })
  })

  it('lets an owner or admin alone say who may save, to which brands, and change an account', async () => {
    const t = await setUp({ people: [] })
    const people = '/brands/casa/saving/people/'
    expect((await t.request('PUT', `${people}ana.cooks`, 'member')).status).toBe(403)
    expect((await t.request('PUT', `${people}@Ana.Cooks`)).data).toEqual({ handle: 'ana.cooks' })
    expect((await t.request('PUT', `${people}not%20a%20name`)).status).toBe(400)
    await t.deliver(share('mid-1'))
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick])
    // Limited to one brand, it saves there at once.
    const only = { brands: ['osteria'] }
    expect((await t.request('PUT', `${people}ana.cooks`, 'member', only)).status).toBe(403)
    expect((await t.request('PUT', `${people}ana.cooks`, 'owner', only)).data).toMatchObject(only)
    await t.deliver(share('mid-3'))
    // The first question still stands, so it goes again under that.
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick, SAY.saved('Osteria'), SAY.pick])
    expect((await t.request('DELETE', `${people}ana.cooks`, 'member')).status).toBe(403)
    await t.request('DELETE', `${people}ana.cooks`)
    const before = dms(t.graph).length
    await t.deliver(share('mid-2'))
    expect(dms(t.graph)).toHaveLength(before)
    const account = `/brands/casa/saving/accounts/${IG}`
    for (const [method, body] of [
      ['PUT', { brand: 'casa' }],
      ['DELETE', undefined],
    ] as const) {
      expect((await t.request(method, account, 'member', body)).status).toBe(403)
    }
    expect((await t.request('PUT', account, 'owner', {})).status).toBe(400)
    expect((await t.request('PUT', account, 'owner', { brand: 'casa' })).status).toBe(200)
  })

  it('asks which brand of its company, copies the reel, and saves it to the brand tapped as added by the sender', async () => {
    const t = await setUp()
    t.state.message = { shares: { data: [{ link: PERMALINK }] } }
    await t.deliver(share('mid-s1'))
    const [ask] = dms(t.graph)
    expect(ask!.text).toBe(SAY.pick)
    expect(ask!.quick_replies!.map((q) => q.title)).toEqual(['Casa Vostra', 'Osteria'])
    const id = idOf('mid-s1')
    expect(ask!.quick_replies![1]!.payload).toBe(`cap:${id}:osteria`)
    expect(t.media).toEqual([
      { url: 'https://storage.test/put', method: 'PUT', bytes: VIDEO.length },
    ])
    expect(await t.pasted()).toEqual([])
    // Meta sends the share again: no second question.
    await t.deliver(share('mid-s1'))
    expect(dms(t.graph)).toHaveLength(1)

    await t.deliver(tap('mid-tap', id, 'osteria', 'Osteria'))
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Osteria'))
    // The DM read brings the same tap again, as text: it stays out of the Inbox.
    await t.deliver(dm('mid-tap', 'Osteria'))
    const [saved] = await t.pasted()
    expect(saved).toMatchObject({
      id,
      brand_id: 'osteria',
      reference: {
        platform: 'ig',
        account: '@ana.cooks',
        addedBy: '@ana.cooks',
        link: PERMALINK,
        image: '',
        seed: { format: 'reel' },
      },
    })
    expect(saved!.reference.video).toMatch(
      /^https:\/\/core\.test\/files\/[A-Za-z0-9_-]{43}\/brandbase\/[0-9a-f-]{36}\.mp4$/,
    )
    expect(await t.inbox()).toEqual([])

    // The next share offers Osteria first, and a typed brand name picks it as a tap does.
    t.graph.length = 0
    await t.deliver(share('mid-s2'))
    expect(dms(t.graph)[0]!.quick_replies![0]!.title).toBe('Osteria')
    await t.deliver(dm('mid-typed', 'casa vostra'))
    expect((await t.pasted()).map((p) => p.brand_id).sort()).toEqual(['casa', 'osteria'])
    expect(await t.inbox()).toEqual([])
  })

  it('finds the post’s address in the payload, in the media id, or opens our copy', async () => {
    const t = await setUp()
    const linkOf = async (mid: string) => {
      await t.deliver(tap(`${mid}-tap`, idOf(mid), 'casa'))
      return (await t.pasted()).find((p) => p.id === idOf(mid))!.reference.link
    }
    // (a) The payload's URL is the post's address, with no media: it is kept by its address.
    await t.deliver(share('mid-a', SENDER, 'share', 'https://www.instagram.com/p/C8/'))
    expect(dms(t.graph).map((d) => d.text)).not.toContain(SAY.failed)
    expect(await linkOf('mid-a')).toBe('https://www.instagram.com/p/C8/')
    // (c) A media id our account may see.
    t.state.permalink = 'https://www.instagram.com/p/C9xyz/'
    await t.deliver(share('mid-c', SENDER, 'ig_post', REEL, { id: '1790001' }))
    expect(await linkOf('mid-c')).toBe('https://www.instagram.com/p/C9xyz/')
    // (d) Nothing found: the tile opens our copy.
    t.state.permalink = null
    await t.deliver(share('mid-d'))
    expect(await linkOf('mid-d')).toMatch(/^https:\/\/core\.test\/files\//)
  })

  it('saves a reel Meta sends as its address only, with its caption: the fault of 29 Dec', async () => {
    const t = await setUp()
    const title = `Carrot Button Noodles\n\n${'Knead the dough well. '.repeat(12)}`
    await t.deliver(share('mid-reel', SENDER, 'ig_reel', PERMALINK, { reel_video_id: '99', title }))
    await t.deliver(tap('mid-tap', idOf('mid-reel'), 'casa'))
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick, SAY.saved('Casa Vostra')])
    expect(t.media).toEqual([])
    const [saved] = await t.pasted()
    expect(saved!.reference).toMatchObject({
      link: PERMALINK,
      image: '',
      video: null,
      borrow: captionOf(title),
      seed: { format: 'reel' },
    })
    expect(captionOf(title)!.length).toBeLessThanOrEqual(140)
  })

  it('takes the media from the message when the share holds only the address', async () => {
    const t = await setUp()
    t.state.message = { attachments: { data: [{ video_data: { url: CDN } }] } }
    await t.deliver(share('mid-m', SENDER, 'ig_reel', PERMALINK))
    await t.deliver(tap('mid-tap', idOf('mid-m'), 'casa'))
    const [saved] = await t.pasted()
    expect(saved!.reference.link).toBe(PERMALINK)
    expect(saved!.reference.video).toMatch(/\.mp4$/)
  })

  it('keeps the address when the media does not copy', async () => {
    const t = await setUp()
    t.state.mediaType = 'text/html'
    t.state.message = { shares: { data: [{ link: PERMALINK }] } }
    await t.deliver(share('mid-html', SENDER, 'ig_post'))
    await t.deliver(tap('mid-tap', idOf('mid-html'), 'casa'))
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Casa Vostra'))
    expect((await t.pasted())[0]!.reference).toMatchObject({ link: PERMALINK, image: '' })
  })

  it('gives posts shared together the one brand tapped: Instagram hides the first question', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2'))
    t.setNow(new Date(NOW.getTime() + 11 * 60 * 1000))
    await t.deliver(share('mid-3'))
    await t.deliver(tap('mid-tap', idOf('mid-3'), 'osteria'))
    expect((await t.pasted()).map((p) => p.id)).toEqual([idOf('mid-3')])
    await t.deliver(share('mid-4'))
    await t.deliver(share('mid-5'))
    await t.deliver(tap('mid-tap2', idOf('mid-5'), 'casa'))
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Casa Vostra', 2))
    const casa = (await t.pasted()).filter((p) => p.brand_id === 'casa').map((p) => p.id)
    expect(casa.sort()).toEqual([idOf('mid-4'), idOf('mid-5')].sort())
  })

  it('saves a listed person’s share whose name read failed at first', async () => {
    const t = await setUp({ saves: 'only' })
    t.state.busy = true
    expect(await t.deliver(share('mid-1'))).toBe(500)
    t.state.busy = false
    expect(await t.deliver(share('mid-1'))).toBe(200)
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick])
  })

  it('asks again for the posts shared before one that did not save', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2', SENDER, 'ig_reel', 'https://example.com/none'))
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick, SAY.pick, SAY.failed, SAY.pick])
    expect(dms(t.graph).at(-1)!.quick_replies![0]!.payload).toBe(`cap:${idOf('mid-1')}:casa`)
  })

  it('gives two brands whose long names start alike titles that differ', async () => {
    const t = await setUp()
    await t.db.query(
      `update brandbase.brands set name = 'Casa Vostra Raffles ' || case id when 'casa' then 'City' else 'Place' end
        where id in ('casa', 'osteria')`,
    )
    await t.deliver(share('mid-1'))
    const titles = dms(t.graph)[0]!.quick_replies!.map((q) => q.title)
    expect(new Set(titles).size).toBe(titles.length)
    // The DM read brings a tap as its title alone.
    await t.deliver(dm('mid-t', titles[1]!))
    expect(dms(t.graph).at(-1)!.text).toMatch(/^Saved to Casa Vostra Raffles/)
    // The one saved to last comes first now, under the title it had.
    await t.deliver(share('mid-2'))
    const next = dms(t.graph)
      .at(-1)!
      .quick_replies!.map((q) => q.title)
    expect(next).toEqual([titles[1], titles[0]])
  })

  it('gives one tap to every post shared together after the server started again', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2'))
    const later = metaHandler(
      t.core,
      t.meta,
      { verifyToken: 'v', appSecret: SECRET, as: AGENT },
      t.fetch,
    )
    await later.handle({
      object: 'instagram',
      entry: [{ id: IG, time: NOW.getTime(), messaging: [tap('mid-tap', idOf('mid-2'), 'casa')] }],
    } as never)
    await later.capture.idle()
    expect((await t.pasted()).map((p) => p.id).sort()).toEqual(
      [idOf('mid-1'), idOf('mid-2')].sort(),
    )
  })

  it('leaves a post its brand when it was tapped while the next one was on its way', async () => {
    const t = await setUp()
    // In one delivery: the second share's question waits for the first one's copy, and the tap does not.
    await t.deliver(share('mid-1'), share('mid-2'), tap('mid-tap', idOf('mid-1'), 'casa'))
    await t.deliver(tap('mid-tap2', idOf('mid-2'), 'osteria'))
    const rows = await t.db.query('select id, brand_id from brandbase.captures order by brand_id')
    expect(rows).toEqual([
      { id: idOf('mid-1'), brand_id: 'casa' },
      { id: idOf('mid-2'), brand_id: 'osteria' },
    ])
  })

  it('saves to the brand tapped by a sender who changed their username since the question', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.db.query("update brandbase.capture_people set handle = 'ana.new'")
    t.state.people[SENDER] = { name: 'Ana Lee', username: 'ana.new' }
    t.setNow(new Date(NOW.getTime() + 11 * 60 * 1000))
    await t.deliver(tap('mid-tap', idOf('mid-1'), 'casa'))
    expect((await t.pasted()).map((p) => p.brand_id)).toEqual(['casa'])
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Casa Vostra'))
  })

  it('takes a brand’s name as the answer after a restart, and leaves any other text a DM', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2'))
    t.setNow(new Date(NOW.getTime() + 30 * 60 * 1000))
    const later = metaHandler(
      t.core,
      t.meta,
      { verifyToken: 'v', appSecret: SECRET, as: AGENT },
      t.fetch,
    )
    for (const m of [
      // An older tap, read again: it was for a post before these.
      { ...dm('mid-old', 'Osteria'), timestamp: NOW.getTime() - 5000 },
      dm('mid-other', 'casa', '7002'),
      dm('mid-hi', 'Hello!'),
      dm('mid-t', 'Casa Vostra'),
      dm('mid-thanks', 'Casa Vostra'),
    ]) {
      await later.handle({
        object: 'instagram',
        entry: [{ id: IG, time: NOW.getTime(), messaging: [m] }],
      } as never)
      await later.capture.idle()
    }
    expect((await t.pasted()).map((p) => p.brand_id)).toEqual(['casa', 'casa'])
    expect((await t.inbox()).map((m) => m.text).sort()).toEqual(
      ['Casa Vostra', 'Hello!', 'Osteria', 'casa'].sort(),
    )
    expect(
      await t.db.query("select 1 from brandbase.capture_people where handle <> 'ana.cooks'"),
    ).toEqual([])
  })

  it('leaves an older post alone when a tap for a later one is read again after a restart', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    t.setNow(new Date(NOW.getTime() + 20 * 60 * 1000))
    await t.deliver(share('mid-2'))
    await t.deliver(tap('mid-tap', idOf('mid-2'), 'casa'))
    const later = metaHandler(
      t.core,
      t.meta,
      { verifyToken: 'v', appSecret: SECRET, as: AGENT },
      t.fetch,
    )
    const read = { ...dm('mid-tap', 'Casa Vostra'), timestamp: NOW.getTime() + 21 * 60 * 1000 }
    await later.handle({
      object: 'instagram',
      entry: [{ id: IG, time: NOW.getTime(), messaging: [read] }],
    } as never)
    await later.capture.idle()
    expect((await t.pasted()).map((p) => p.id)).toEqual([idOf('mid-2')])
  })

  it('gives words sent between two questions to the first one’s post', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    t.setNow(new Date(NOW.getTime() + 60_000))
    await t.deliver(share('mid-2'))
    // The DM read brings the tap after the second question.
    await t.deliver({ ...dm('mid-t', 'Casa Vostra'), timestamp: NOW.getTime() + 30_000 })
    await t.deliver({ ...dm('mid-t2', 'Osteria'), timestamp: NOW.getTime() + 90_000 })
    const rows = await t.db.query('select id, brand_id from brandbase.captures order by brand_id')
    expect(rows).toEqual([
      { id: idOf('mid-1'), brand_id: 'casa' },
      { id: idOf('mid-2'), brand_id: 'osteria' },
    ])
  })

  it('keeps a post out of the Inbox when it is read again after its sender was removed', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.db.query('delete from brandbase.capture_people')
    const later = metaHandler(
      t.core,
      t.meta,
      { verifyToken: 'v', appSecret: SECRET, as: AGENT },
      t.fetch,
    )
    await later.handle({
      object: 'instagram',
      entry: [{ id: IG, time: NOW.getTime(), messaging: [share('mid-1')] }],
    } as never)
    expect(await t.inbox()).toEqual([])
    expect(await t.db.query('select 1 from brandbase.capture_people')).toEqual([])
  })

  it('asks about the next post, and again once the first saved, while a copy is slow', async () => {
    const t = await setUp()
    let go = () => {}
    t.state.held = new Promise<void>((done) => (go = done))
    const texts = () => dms(t.graph).map((d) => d.text)
    const first = t.deliver(share('mid-1'))
    await vi.waitFor(() => expect(texts()).toEqual([SAY.pick]), { timeout: 5000 })
    const tapped = t.deliver(tap('mid-tap', idOf('mid-1'), 'casa'))
    await vi.waitFor(
      async () =>
        expect(
          await t.db.query("select 1 from brandbase.captures where brand_id = 'casa'"),
        ).toHaveLength(1),
      { timeout: 5000 },
    )
    const second = t.deliver(share('mid-2'))
    await vi.waitFor(() => expect(texts()).toEqual([SAY.pick, SAY.pick]), { timeout: 5000 })
    go()
    await Promise.all([first, tapped, second])
    expect(texts()).toEqual([SAY.pick, SAY.pick, SAY.saved('Casa Vostra'), SAY.pick])
    expect(dms(t.graph).at(-1)!.quick_replies![0]!.payload).toContain(idOf('mid-2'))
  })

  it('keeps the posts shared together when More brands is tapped after a restart', async () => {
    const t = await setUp()
    await t.db.query(
      `insert into brandbase.brands (id, name, handle, linked, position, org_id)
        select 'b' || n, 'Brand ' || n, '@b' || n, '{ig}', 10 + n, 'co-a' from generate_series(1, 20) n`,
    )
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2'))
    const more = dms(t.graph).at(-1)!.quick_replies!.at(-1)!.payload
    const later = metaHandler(
      t.core,
      t.meta,
      { verifyToken: 'v', appSecret: SECRET, as: AGENT },
      t.fetch,
    )
    for (const m of [
      dm('mid-more', 'More brands', SENDER, { quick_reply: { payload: more } }),
      tap('mid-tap', idOf('mid-2'), 'b15'),
    ]) {
      await later.handle({
        object: 'instagram',
        entry: [{ id: IG, time: NOW.getTime(), messaging: [m] }],
      } as never)
      await later.capture.idle()
    }
    expect((await t.pasted()).map((p) => [p.id, p.brand_id]).sort()).toEqual(
      [
        [idOf('mid-1'), 'b15'],
        [idOf('mid-2'), 'b15'],
      ].sort(),
    )
  })

  it('keeps the other DMs of a delivery that waits for a sharer’s name', async () => {
    const t = await setUp()
    t.state.busy = true
    expect(await t.deliver(share('mid-y', '7002'), dm('mid-t', 'Hello?'))).toBe(500)
    expect((await t.inbox()).map((m) => m.text)).toEqual(['Hello?'])
  })

  it('leaves a share the Inbox already kept there, when the DM read finds it again', async () => {
    const t = await setUp({ people: [] })
    await t.deliver(share('mid-1'))
    expect(await t.inbox()).toHaveLength(1)
    await t.request('PUT', '/brands/casa/saving/people/ana.cooks')
    await t.deliver(share('mid-1'))
    expect(dms(t.graph)).toEqual([])
  })

  it('still saves the posts shared together when the last is deleted before the tap', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(share('mid-2'))
    await t.deliver(dm('mid-2', '', SENDER, { is_deleted: true }))
    await t.deliver(tap('mid-tap', idOf('mid-2'), 'casa'))
    expect((await t.pasted()).map((p) => p.id)).toEqual([idOf('mid-1')])
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Casa Vostra'))
  })

  it('answers a tap on a brand the account no longer offers with the one it saves to', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.db.query("update brandbase.capture_accounts set brand_id = 'osteria'")
    await t.deliver(tap('mid-tap', idOf('mid-1'), 'casa'))
    expect(await t.pasted()).toMatchObject([{ id: idOf('mid-1'), brand_id: 'osteria' }])
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.saved('Osteria'))
  })

  it('says a save account stopped when a name read finds its token dead', async () => {
    const t = await setUp()
    t.state.expired = true
    // It is the Inbox's at once: the name will not read later.
    expect(await t.deliver(share('mid-1', '7001'))).toBe(200)
    expect(await t.inbox()).toHaveLength(1)
    const { data } = await t.request('GET', '/brands/casa/saving')
    expect(data.accounts).toMatchObject([{ dead: true }])
  })

  it('takes a deleted post back after its save account was removed', async () => {
    const t = await setUp()
    await t.deliver(share('mid-1'))
    await t.deliver(tap('mid-tap', idOf('mid-1'), 'casa'))
    expect(await t.pasted()).toHaveLength(1)
    await t.request('DELETE', `/brands/casa/saving/accounts/${IG}`)
    await t.deliver(dm('mid-1', '', SENDER, { is_deleted: true }))
    expect(await t.pasted()).toEqual([])
  })

  it('shows more than 13 brands in pages, by a tap or by its words', async () => {
    const t = await setUp()
    await t.db.query(
      `insert into brandbase.brands (id, name, handle, linked, position, org_id)
        select 'b' || n, 'Brand ' || n, '@b' || n, '{ig}', 10 + n, 'co-a' from generate_series(1, 28) n`,
    )
    await t.deliver(share('mid-s'))
    const id = idOf('mid-s')
    const titles = () =>
      dms(t.graph)
        .at(-1)!
        .quick_replies!.map((q) => q.title)
    expect(titles()).toHaveLength(13)
    expect(titles().at(-1)).toBe('More brands')
    // The newest was deleted: its question still stands for the one before.
    await t.deliver(share('mid-late'))
    await t.deliver(dm('mid-late', '', SENDER, { is_deleted: true }))
    const next = dms(t.graph).at(-1)!.quick_replies!.at(-1)!.payload
    await t.deliver(dm('mid-more', 'More brands', SENDER, { quick_reply: { payload: next } }))
    expect(titles()[0]).toBe('Brand 11')
    // The DM read brings a tap as its words only.
    await t.deliver(dm('mid-more2', 'More brands'))
    expect(titles()).toEqual([
      'Brand 23',
      'Brand 24',
      'Brand 25',
      'Brand 26',
      'Brand 27',
      'Brand 28',
      'More brands',
    ])
    await t.deliver(dm('mid-more3', 'More brands'))
    expect(titles()[0]).toBe('Casa Vostra')
    // A name typed answers, on whatever page it is.
    await t.deliver(dm('mid-typed', 'brand 28'))
    expect(await t.pasted()).toMatchObject([{ id, brand_id: 'b28' }])
    expect(await t.inbox()).toEqual([])
  })

  it('saves at once when the account saves to one brand', async () => {
    const t = await setUp()
    await t.db.query("update brandbase.capture_accounts set brand_id = 'casa'")
    await t.deliver(share('mid-one', SENDER, 'ig_post'))
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.saved('Casa Vostra')])
    expect((await t.pasted()).map((p) => p.brand_id)).toEqual(['casa'])
  })

  it('answers only the people the company lists: anyone else’s share is a DM, with no brand named', async () => {
    const t = await setUp()
    t.state.people['7001'] = { name: 'Guest', username: 'guest' }
    await t.deliver(share('mid-x', '7001'))
    // Meta does not give this one's profile, and will not: nothing to wait for.
    expect(await t.deliver(share('mid-z', '7003'))).toBe(200)
    // A name that did not read may be someone listed: Meta sends the share again for ten
    // minutes, then they are nobody the company lists.
    t.state.busy = true
    const unnamed = share('mid-y', '7002')
    for (let i = 0; i < 3; i++) expect(await t.deliver(unnamed)).toBe(500)
    t.setNow(new Date(NOW.getTime() + 11 * 60 * 1000))
    expect(await t.deliver(unnamed)).toBe(200)
    t.state.busy = false
    expect(dms(t.graph)).toEqual([])
    expect(t.media).toEqual([])
    expect((await t.inbox()).map((m) => m.id).sort()).toEqual(
      [idOf('mid-x'), idOf('mid-y'), idOf('mid-z')].sort(),
    )
    // A tap made up with a brand's id, and another sender's: nothing is saved.
    await t.deliver(share('mid-n'))
    await t.deliver({ ...tap('mid-other', idOf('mid-n'), 'casa'), sender: { id: '7001' } })
    expect(await t.pasted()).toEqual([])
  })

  it('an account that only saves keeps nothing for an Inbox, and logs no loss', async () => {
    const t = await setUp({ saves: 'only', people: [] })
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      await t.deliver(dm('mid-t', 'Hello?'), share('mid-x'))
      expect(dms(t.graph)).toEqual([])
      expect(await t.inbox()).toEqual([])
      expect(error).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })

  it('never offers another company’s brands, though the principal reaches them too', async () => {
    const t = await setUp()
    await t.db.query(
      "insert into brandbase.org_members (user_id, org_id, role) values ('owner', 'co-b', 'owner')",
    )
    await t.deliver(share('mid-c'))
    expect(dms(t.graph)[0]!.quick_replies!.map((q) => q.title)).toEqual(['Casa Vostra', 'Osteria'])
    await t.deliver(tap('mid-tap', idOf('mid-c'), 'temper'))
    expect(await t.pasted()).toEqual([])
  })

  it('leaves a text DM to the Inbox', async () => {
    const t = await setUp()
    await t.deliver(dm('mid-t', 'Are you open on Sunday?'))
    expect((await t.inbox()).map((m) => m.id)).toEqual([idOf('mid-t')])
    expect(dms(t.graph)).toEqual([])
  })

  it('forgets a capture whose message was deleted on Instagram', async () => {
    const t = await setUp()
    await t.deliver(share('mid-s1'))
    await t.deliver(tap('mid-tap', idOf('mid-s1'), 'casa'))
    expect(await t.pasted()).toHaveLength(1)
    await t.deliver({
      sender: { id: SENDER },
      recipient: { id: IG },
      message: { mid: 'mid-s1', is_deleted: true },
    })
    expect(await t.pasted()).toEqual([])
    expect(await t.db.query('select id from brandbase.captures')).toEqual([])
  })

  it('says the post did not save when Meta’s media is not one we take, or too large', async () => {
    const t = await setUp()
    t.state.mediaType = 'text/html'
    await t.deliver(share('mid-bad'))
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick, SAY.failed])
    t.state.mediaType = 'video/mp4'
    t.state.mediaLength = 200 * 1024 * 1024
    await t.deliver(share('mid-big'))
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.failed)
    await t.deliver(share('mid-far', SENDER, 'share', 'https://evil.example/x.mp4'))
    expect(dms(t.graph).at(-1)!.text).toBe(SAY.failed)
    expect(t.media).toEqual([])
  })

  it('is off without a save account: a share is the Inbox’s', async () => {
    const t = await setUp({ saves: 'none' })
    await t.deliver(share('mid-x'))
    expect(await t.inbox()).toHaveLength(1)
    expect(dms(t.graph)).toEqual([])
  })
})

describe('the regular reads', () => {
  const conversation = (messages: unknown[], updated = NOW.toISOString()) => ({
    updated_time: updated,
    messages: { data: messages },
  })
  const message = (id: string, text: string, from = '9001', at = NOW.getTime() - 5000) => ({
    id,
    created_time: new Date(at).toISOString(),
    from: { id: from, username: 'guest' },
    message: text,
  })

  it('turns a conversation message into the webhook’s shape', () => {
    expect(
      messagingOf(
        {
          id: 'm1',
          created_time: '2026-10-06T03:59:00+0000',
          from: { id: '9001' },
          message: 'Hi',
          shares: { data: [{ link: CDN }] },
        },
        IG,
      ),
    ).toEqual({
      sender: { id: '9001' },
      recipient: { id: IG },
      timestamp: Date.parse('2026-10-06T03:59:00Z'),
      message: { mid: 'm1', text: 'Hi', attachments: [{ type: 'share', payload: { url: CDN } }] },
    })
  })

  it('reads new DMs into the Inbox once, with the webhook’s ids, and skips the account’s own and older ones', async () => {
    const t = await setUp({ saves: 'none' })
    const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: true })
    t.state.conversations = [
      conversation([
        message('mid-p1', 'Table for two?'),
        message('mid-own', 'Yes!', IG),
        message('mid-old', 'Before the link', '9001', NOW.getTime() - 2 * 60 * 60 * 1000),
      ]),
    ]
    await poll.dms()
    expect((await t.inbox()).map((m) => m.text)).toEqual(['Table for two?'])
    await poll.dms()
    expect(await t.inbox()).toHaveLength(1)
    // The same message by webhook later changes nothing.
    await t.deliver(dm('mid-p1', 'Table for two?', '9001'))
    expect(await t.inbox()).toHaveLength(1)
    const reads = t.graph.filter((g) => g.path === `/${PAGE}/conversations`)
    expect(reads.map((r) => r.params.platform).sort()).toEqual([
      'instagram',
      'instagram',
      'messenger',
      'messenger',
    ])
  })

  it('reads the DMs of an account that only saves, and says when its sign-in died', async () => {
    const t = await setUp({ saves: 'only' })
    const { capture } = t.handler
    const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: true, capture })
    t.state.conversations = [
      conversation([{ ...message('mid-pl', '', SENDER), shares: { data: [{ link: CDN }] } }]),
    ]
    await poll.dms()
    await capture.idle()
    expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick])
    const dead = async () =>
      ((await t.request('GET', '/brands/casa/saving')).data.accounts as { dead: boolean }[])[0]!
        .dead
    expect(await dead()).toBe(false)
    t.state.expired = true
    await poll.dms()
    expect(await dead()).toBe(true)
    t.state.expired = false
    await poll.dms()
    expect(await dead()).toBe(false)
  })

  it.each([
    ['died', 'dead'],
    ['may not read DMs', 'limited'],
  ])(
    'reads a brand’s own save account with its save token when the brand’s sign-in %s',
    async (_, token) => {
      const t = await setUp()
      await t.db.query(`update brandbase.accounts set tokens = $1 where platform = 'instagram'`, [
        t.meta.sealToken(token, `instagram:casa:${IG}`),
      ])
      const { capture } = t.handler
      const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: true, capture })
      t.state.conversations = [
        conversation([{ ...message('mid-pl', '', SENDER), shares: { data: [{ link: CDN }] } }]),
      ]
      await poll.dms()
      await capture.idle()
      expect(dms(t.graph).map((d) => d.text)).toEqual([SAY.pick])
    },
  )

  it('reads nothing with META_POLL_DMS off', async () => {
    const t = await setUp()
    const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: false })
    await poll.dms()
    expect(t.graph).toEqual([])
  })

  it('takes a share by the DM read too, through the capture, and asks which brand', async () => {
    const t = await setUp()
    const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: true })
    t.state.conversations = [
      conversation([{ ...message('mid-pl', '', SENDER), shares: { data: [{ link: CDN }] } }]),
    ]
    await poll.dms()
    await t.handler.capture.idle()
    expect(dms(t.graph).map((d) => d.text)).toContain(SAY.pick)
    expect(await t.inbox()).toEqual([])
  })

  it('reads new Instagram comments into the Inbox once, without the brand’s own or older ones', async () => {
    const t = await setUp({ saves: 'none' })
    const poll = metaPoll(t.core, t.meta, t.handler.handle, { as: AGENT, dms: false })
    const comment = (id: string, text: string, username = 'guest', at = NOW.getTime() - 5000) => ({
      id,
      text,
      username,
      timestamp: new Date(at).toISOString(),
      from: { id: username === 'casavostra' ? IG : '9002', username },
    })
    t.state.posts = [
      {
        id: '1790',
        comments: {
          data: [
            comment('c1', 'Love it'),
            comment('c2', 'Thanks!', 'casavostra'),
            comment('c3', 'Old', 'guest', NOW.getTime() - 3 * 60 * 60 * 1000),
          ],
        },
      },
    ]
    await poll.comments()
    await poll.comments()
    const rows = await t.db.query<{ id: string; text: string; external: Record<string, string> }>(
      'select id, text, external from brandbase.inbox_messages',
    )
    expect(rows).toEqual([
      { id: idOf('c1'), text: 'Love it', external: { comment: 'c1', post: '1790' } },
    ])
    expect(t.graph.filter((g) => g.path === `/${IG}/media`)).toHaveLength(2)
  })
})
