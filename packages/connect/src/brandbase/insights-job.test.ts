import type { Refused } from '@brandfactory/core/src/errors'
import { type Files } from '@brandfactory/core/src/files'
import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { describe, expect, it } from 'vitest'
import { discoveryCounter } from './discovery'
import { dayIn, insightsFromEnv, insightsJob, insightsRoutes, metricsOf } from './insights-job'
import { metaApp } from './meta'
import { testCore } from './test-core'

const IG = '17841400000000001'
const TOKEN = 'page-token'
const AGENT = 'owner/insights'
const CDN = 'https://scontent.cdninstagram.com/'
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])

const files: Files = {
  secret: 'f'.repeat(32),
  publicUrl: 'https://core.test',
  store: {
    signedWriteUrl: async () => ({ url: 'https://storage.test/put', headers: {} }),
    signedReadUrl: async () => 'https://storage.test/get',
  },
}

/** Instagram as the job reads it: one story, one reel, the account; every path is kept. */
function fakeMeta() {
  const paths: string[] = []
  const state = {
    stories: [{ id: '1801', at: '2026-10-05T20:00:00+0000' }],
    fail: {} as Record<string, { message: string; code: number }>,
    /** Paths whose connection drops. */
    down: [] as string[],
  }
  const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status })
  const get = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input))
    if (init?.method === 'PUT') return new Response(null, { status: 200 })
    if (url.hostname === 'scontent.cdninstagram.com') {
      return new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } })
    }
    const path = url.pathname.replace(/^\/v[0-9.]+/, '')
    const metric = url.searchParams.get('metric') ?? ''
    const asked = metric === 'navigation' ? `${path}#navigation` : path
    paths.push(asked)
    if (state.down.includes(asked)) throw new TypeError('fetch failed')
    const fail = state.fail[asked]
    if (fail) return json({ error: fail }, 400)
    if (path === `/${IG}/stories`) {
      return json({
        data: state.stories.map((s) => ({
          id: s.id,
          media_type: 'VIDEO',
          media_url: `${CDN}s.mp4`,
          thumbnail_url: `${CDN}s.jpg`,
          permalink: `https://instagram.com/stories/casavostra/${s.id}`,
          timestamp: s.at,
        })),
      })
    }
    if (path === '/1801/insights' && metric === 'navigation') {
      return json({
        data: [
          {
            name: 'navigation',
            total_value: {
              value: 60,
              breakdowns: [
                {
                  results: [
                    { dimension_values: ['tap_forward'], value: 40 },
                    { dimension_values: ['TAP_EXIT'], value: 12 },
                    { dimension_values: ['tap_back'], value: 5 },
                    { dimension_values: ['swipe_forward'], value: 3 },
                  ],
                },
              ],
            },
          },
        ],
      })
    }
    if (path === '/1801/insights') {
      return json({
        data: [
          { name: 'reach', values: [{ value: 420 }] },
          { name: 'replies', values: [{ value: 0 }] },
          { name: 'total_interactions', values: [{ value: 9 }] },
        ],
      })
    }
    if (path === `/${IG}/media`) {
      return json({
        data: [
          {
            id: '1790',
            caption: 'Crust day',
            media_type: 'VIDEO',
            media_product_type: 'REELS',
            media_url: `${CDN}r.mp4`,
            thumbnail_url: `${CDN}r.jpg`,
            permalink: 'https://www.instagram.com/reel/ABC1/',
            timestamp: '2026-10-05T10:00:00+0000',
            like_count: 120,
            comments_count: 8,
          },
        ],
      })
    }
    if (path === '/1790/insights') {
      return json({
        data: [
          { name: 'reach', values: [{ value: 2000 }] },
          { name: 'saved', values: [{ value: 30 }] },
        ],
      })
    }
    if (path === `/${IG}/insights`) {
      return json({ data: [{ name: 'profile_views', total_value: { value: 77 } }] })
    }
    if (path === `/${IG}`) return json({ followers_count: 18_100 })
    throw new Error(`unexpected request ${url.pathname}`)
  }) as typeof fetch
  const app = metaApp({
    appId: 'a',
    appSecret: 's',
    configId: 'c',
    redirectUrl: 'https://brandbase.test/connect/meta',
    masterKey: Buffer.alloc(32, 7),
    fetch: get,
  })
  return { app, get, paths, state }
}

async function setUp(share?: number) {
  const ig = fakeMeta()
  const t = await testCore(undefined, files)
  await addPrincipal(t.db, AGENT, 'owner')
  await setLoadout(t.db, AGENT, 'brandbase', [
    'account.meta_list',
    'brand.list',
    'insight.read',
    'insight.cover',
    'media.create',
  ])
  await t.db.query(
    `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
     values ('casa', 'instagram', $1, 'casavostra', $2, '{"via": "meta"}', 'owner')`,
    [IG, ig.app.sealToken(TOKEN, `instagram:casa:${IG}`)],
  )
  const calls = discoveryCounter(() => t.core.now().getTime())
  const job = insightsJob(
    t.core,
    ig.app,
    { as: AGENT, fetch: ig.get },
    { discovery: calls, ...(share !== undefined && { share }) },
  )
  const posts = () =>
    t.db.query<{ key: string; kind: string; metrics: unknown; cover: string | null }>(
      'select key, kind, metrics, cover from brandbase.insight_posts order by key',
    )
  return { ...t, ig, job, posts }
}

async function press(
  t: Awaited<ReturnType<typeof setUp>>,
  job: typeof t.job | undefined,
  brand = 'casa',
  who = 'owner',
) {
  const routes = insightsRoutes(t.core, job).onError((err, c) =>
    c.json({ code: (err as Refused).code }, (err as Refused).status as 409),
  )
  const res = await routes.request(`/brands/${brand}/insights/refresh`, {
    method: 'POST',
    headers: { authorization: `Bearer ${who}` },
  })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> }
}

describe('the insights job', () => {
  it("keeps a story's counts and what its viewers did next, a reel's, and the account's two days", async () => {
    const t = await setUp()
    expect(await t.job.once()).toEqual({
      accounts: 1,
      stories: 1,
      posts: 1,
      covers: 2,
      failed: 0,
      later: 0,
      signIn: 0,
      missed: 0,
    })
    const rows = await t.posts()
    expect(rows).toEqual([
      {
        key: '1801',
        kind: 'story',
        metrics: {
          reach: 420,
          replies: 0,
          engagements: 9,
          taps_forward: 40,
          taps_back: 5,
          exits: 12,
          next_story: 3,
        },
        cover: expect.stringMatching(/^https:\/\/core\.test\/files\/.+\.jpg#photo$/),
      },
      {
        key: 'ABC1',
        kind: 'reel',
        metrics: { reach: 2000, saves: 30, likes: 120, comments: 8 },
        cover: expect.stringMatching(/#photo$/),
      },
    ])
    const days = await t.db.query(
      'select day::text, metrics from brandbase.insight_days order by day',
    )
    expect(days).toEqual([
      { day: '2026-10-05', metrics: { profile_visits: 77 } },
      { day: '2026-10-06', metrics: { profile_visits: 77, followers: 18_100 } },
    ])
  })

  it('reads a story again after an hour, not before, and once more just before it goes', async () => {
    const t = await setUp()
    await t.job.once()
    const reads = () => t.ig.paths.filter((p) => p === '/1801/insights').length
    t.setNow(new Date('2026-10-06T04:20:00Z'))
    await t.job.once()
    expect(reads()).toBe(1)
    t.setNow(new Date('2026-10-06T05:00:00Z'))
    await t.job.once()
    expect(reads()).toBe(2)
    t.setNow(new Date('2026-10-06T19:20:00Z'))
    await t.job.once()
    t.setNow(new Date('2026-10-06T19:40:00Z'))
    await t.job.once()
    expect(reads()).toBe(4)
  })

  it('keeps a story with too few viewers, with no counts, and reads on', async () => {
    const t = await setUp()
    t.ig.state.fail['/1801/insights'] = {
      message: '(#10) Not enough viewers for the media to show insights',
      code: 10,
    }
    expect(await t.job.once()).toMatchObject({ stories: 1, posts: 1, later: 0 })
    expect((await t.posts())[0]).toMatchObject({ key: '1801', metrics: {} })
  })

  it('leaves an item Meta cannot answer for now to the next run, and keeps what came before it', async () => {
    const t = await setUp()
    t.ig.state.fail['/1801/insights'] = { message: 'An unknown error occurred', code: 1 }
    expect(await t.job.once()).toMatchObject({ stories: 0, posts: 1, later: 0, failed: 0 })
    expect((await t.posts()).map((p) => p.key)).toEqual(['ABC1'])
    // Twenty minutes on, not an hour: it was never read.
    t.ig.state.fail = { '/1801/insights#navigation': { message: 'try later', code: 2 } }
    t.setNow(new Date('2026-10-06T04:20:00Z'))
    expect(await t.job.once()).toMatchObject({ stories: 1 })
    expect((await t.posts())[0]!.metrics).toEqual({ reach: 420, replies: 0, engagements: 9 })
    t.ig.state.fail = {}
    t.setNow(new Date('2026-10-06T04:40:00Z'))
    await t.job.once()
    expect((await t.posts())[0]!.metrics).toMatchObject({ reach: 420, exits: 12 })
  })

  it('goes on past a dropped connection, and stops once Meta answers nothing', async () => {
    const t = await setUp()
    t.ig.state.down = [`/${IG}/stories`, `/${IG}`]
    expect(await t.job.once()).toMatchObject({ stories: 0, posts: 1, later: 0, failed: 0 })
    t.ig.state.down = []
    t.setNow(new Date('2026-10-06T04:20:00Z'))
    expect(await t.job.once()).toMatchObject({ stories: 1, failed: 0 })

    const dead = await setUp()
    dead.ig.state.stories = Array.from({ length: 9 }, (_, i) => ({
      id: `190${i}`,
      at: '2026-10-05T20:00:00+0000',
    }))
    dead.ig.state.down = dead.ig.state.stories.map((s) => `/${s.id}/insights`)
    expect(await dead.job.once()).toMatchObject({ stories: 0, later: 1, failed: 0 })
    expect(dead.ig.paths).toHaveLength(6)
  })

  it('stops an account at the rate limit, a missing permission, a dead sign-in or its share', async () => {
    const t = await setUp()
    const fail = async (message: string, code: number) => {
      t.ig.state.fail['/1801/insights'] = { message, code }
      return t.job.once()
    }
    expect(await fail('Application does not have permission for this action', 10)).toMatchObject({
      stories: 0,
      later: 1,
    })
    expect(await fail('expired', 190)).toMatchObject({ later: 1, failed: 0 })
    expect(await fail('limit', 4)).toMatchObject({ later: 1 })
    // Paused for an hour: nothing is asked.
    const asked = t.ig.paths.length
    t.ig.state.fail = {}
    expect(await t.job.once()).toMatchObject({ later: 1 })
    expect(t.ig.paths.length).toBe(asked)

    const small = await setUp(3)
    expect(await small.job.once()).toMatchObject({ stories: 1, posts: 0, later: 1 })
    expect(small.ig.paths).toHaveLength(3)
  })

  it('reads one brand again on a press of Refresh, for a person of it, after a few minutes', async () => {
    const t = await setUp()
    const reads = () => t.ig.paths.filter((p) => /\/(1801|1790\d*)\/insights$/.test(p)).length
    expect(await press(t, t.job)).toMatchObject({ status: 200, body: { state: 'read' } })
    const first = reads()
    expect(first).toBeGreaterThan(0)
    t.setNow(new Date('2026-10-06T04:02:00Z'))
    await press(t, t.job)
    expect(reads()).toBe(first)
    // Ten minutes on the regular run would still wait; a press does not.
    t.setNow(new Date('2026-10-06T04:10:00Z'))
    await t.job.once()
    expect(reads()).toBe(first)
    await press(t, t.job)
    expect(reads()).toBe(first * 2)

    const both = await Promise.all([t.job.once(), press(t, t.job)])
    expect(both[1].body).toEqual({ state: 'busy' })
    expect((await press(t, t.job, 'casa', 'stranger')).status).toBe(403)
    expect((await press(t, undefined)).status).toBe(503)
    await t.db.query(`update brandbase.accounts set details = '{"via": "make"}'`)
    expect((await press(t, t.job)).body).toEqual({ code: 'META_NOT_LINKED' })
  })

  it('says what a press could not do, and leaves the timed runs their calls', async () => {
    const t = await setUp()
    t.ig.state.down = ['/1801/insights']
    expect((await press(t, t.job)).body).toEqual({ state: 'later' })
    t.ig.state.down = []
    t.ig.state.fail['/1801/insights'] = { message: 'expired', code: 190 }
    expect((await press(t, t.job)).body).toEqual({ state: 'sign-in' })

    const small = await setUp(6)
    expect((await press(small, small.job)).body).toEqual({ state: 'later' })
    expect(small.ig.paths).toHaveLength(3)
    await small.job.once()
    expect(small.ig.paths.length).toBeGreaterThan(3 + 3)
  })

  it('has a round wait for a press of one brand, and never drops it', async () => {
    const t = await setUp()
    const [one, round] = await Promise.all([t.job.once('casa'), t.job.once()])
    expect(one).toMatchObject({ stories: 1 })
    expect(round).toMatchObject({ accounts: 1 })
    expect(t.job.running('casa')).toBe(false)
  })

  it('names its settings, its days and its counts', () => {
    expect(insightsFromEnv({ META_WEBHOOK_AS: 'a' } as unknown as NodeJS.ProcessEnv)).toEqual({
      as: 'a',
    })
    expect(
      insightsFromEnv({ INSIGHTS_JOB: 'off', INSIGHTS_AS: 'a' } as unknown as NodeJS.ProcessEnv),
    ).toBeUndefined()
    const at = new Date('2026-10-05T17:00:00Z')
    expect(dayIn(at, 'Asia/Singapore')).toEqual({
      day: '2026-10-06',
      start: Date.parse('2026-10-05T16:00:00Z'),
    })
    expect(dayIn(at, 'America/New_York')).toEqual({
      day: '2026-10-05',
      start: Date.parse('2026-10-05T04:00:00Z'),
    })
    expect(metricsOf([{ name: 'reach', values: [] }, { name: 'views' }])).toEqual({})
  })
})
