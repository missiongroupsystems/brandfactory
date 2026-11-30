import { describe, expect, it } from 'vitest'
import { creatorStats, engagementOf, statsFromEnv } from './creator-stats'
import { discoveryCounter } from './discovery'
import { metaApp } from './meta'
import { testCore } from './test-core'

const NOW = new Date('2026-11-30T04:00:00Z')
const IG = '17841400000000001'
const IG_B = '17841400000000002'
const TOKEN = 'page-token'

type Answer = { followers?: number; media?: unknown[]; error?: number; down?: boolean }

/** Meta's Graph API as a stand-in: each read is kept, and anything else fails the test. */
function fakeMeta() {
  const asked: string[] = []
  const answers = new Map<string, Answer>()
  const graph = (async (input: string | URL | Request) => {
    const url = new URL(String(input))
    expect([`/v26.0/${IG}`, `/v26.0/${IG_B}`]).toContain(url.pathname)
    expect(url.searchParams.get('access_token')).toBe(TOKEN)
    const fields = url.searchParams.get('fields') ?? ''
    expect(fields).toContain('{followers_count,media.limit(12){like_count,comments_count}}')
    const handle = /username\(([^)]+)\)/.exec(fields)?.[1] ?? '?'
    asked.push(handle)
    const a = answers.get(handle) ?? { error: 110 }
    if (a.down) return new Response('busy', { status: 502 })
    if (a.error) {
      return Response.json({ error: { message: 'no', code: a.error } }, { status: 400 })
    }
    return Response.json({
      business_discovery: { id: '1', followers_count: a.followers, media: { data: a.media } },
    })
  }) as typeof fetch
  const meta = metaApp({
    appId: 'a',
    appSecret: 's',
    configId: 'c',
    redirectUrl: 'https://brandbase.test/connect/meta',
    masterKey: Buffer.alloc(32, 7),
    fetch: graph,
  })
  return { meta, asked, answers }
}

async function setUp({ linked = true, share = 40, as = 'owner', limit = 25 } = {}) {
  const f = fakeMeta()
  const t = await testCore(NOW)
  // A second creator of company A on Instagram, and one whose account is the brand's own.
  await t.db.exec(`
    insert into brandbase.influencers (id, org_id, slug, name) values
      ('00000000-0000-4000-8000-00000000a002', 'co-a', 'mia-ho', 'Mia Ho'),
      ('00000000-0000-4000-8000-00000000a003', 'co-a', 'casa', 'Casa');
    insert into brandbase.influencer_accounts (influencer_id, org_id, position, platform, handle) values
      ('00000000-0000-4000-8000-00000000a002', 'co-a', 0, 'instagram', 'mia.ho'),
      ('00000000-0000-4000-8000-00000000a003', 'co-a', 0, 'instagram', 'casavostra');
  `)
  if (linked) {
    await t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by) values
        ('casa', 'instagram', $1, 'casavostra', $2, '{"via": "meta"}', 'owner')`,
      [IG, f.meta.sealToken(TOKEN, `instagram:casa:${IG}`)],
    )
  }
  const counter = discoveryCounter(() => t.core.now().getTime())
  const job = creatorStats(t.core, f.meta, { as }, { gapMs: 0, share, limit, discovery: counter })
  const stats = () =>
    t.db.query<{
      handle: string
      followers: number | null
      engagement: string | null
      by: string | null
      at: string | null
      tried: boolean
    }>(
      `select handle, followers::int, engagement::text, stats_by as by, stats_at::text as at, stats_tried_at is not null as tried
       from brandbase.influencer_accounts where platform = 'instagram' and org_id = 'co-a' order by handle`,
    )
  return { ...f, ...t, job, stats, counter }
}

describe('the creator stats settings', () => {
  it('run as the tag job or the webhook principal, and are off on request or with no principal', () => {
    expect(statsFromEnv({})).toBeUndefined()
    expect(statsFromEnv({ META_WEBHOOK_AS: 'p/meta' })).toEqual({ as: 'p/meta' })
    expect(statsFromEnv({ TAGS_AS: 'p/tags', META_WEBHOOK_AS: 'p/meta' })).toEqual({ as: 'p/tags' })
    expect(statsFromEnv({ STATS_AS: 'p/stats', TAGS_AS: 'p/tags' })).toEqual({ as: 'p/stats' })
    expect(statsFromEnv({ CREATOR_STATS: 'off', STATS_AS: 'p/stats' })).toBeUndefined()
  })
})

describe('the Business Discovery counter', () => {
  it("caps a job's own calls, and pauses every account at Meta's application limit", () => {
    let at = 0
    const c = discoveryCounter(() => at)
    expect(c.note('a', 'pictures')).toBe(true)
    expect(c.note('a', 'pictures')).toBe(true)
    // The picture run's calls are not the stats job's share.
    expect(c.take('a', 1, 'stats')).toBe(true)
    expect(c.take('a', 1, 'stats')).toBe(false)
    expect(c.used('a')).toBe(3)
    at += 61 * 60_000
    expect(c.take('a', 1, 'stats')).toBe(true)
    // A limit on one account pauses that account; the application limit (4) pauses every one.
    c.pause('a', 80002)
    expect([c.paused('a'), c.paused('b')]).toEqual([true, false])
    c.pause('a', 4)
    expect(c.note('b', 'tags')).toBe(false)
    at += 61 * 60_000
    expect(c.note('b', 'tags')).toBe(true)
  })
})

describe('the engagement rate', () => {
  it("is the posts' mean likes and comments over the followers, in percent", () => {
    const media = [
      { like_count: 300, comments_count: 20 },
      { like_count: 100, comments_count: 0 },
      // Likes hidden: not counted.
      { comments_count: 50 },
    ]
    expect(engagementOf(10_000, media)).toBe(2.1)
    expect(engagementOf(3, [{ like_count: 1 }])).toBe(33.33)
    expect(engagementOf(0, media)).toBeNull()
    expect(engagementOf(1000, [])).toBeNull()
    expect(engagementOf(1, [{ like_count: 1e9 }])).toBe(999)
  })
})

describe('the creator stats job', () => {
  it("reads each due Instagram account once, records the followers and the rate, and leaves the brand's own", async () => {
    const t = await setUp()
    t.answers.set('ana.cooks', {
      followers: 12_000,
      media: [
        { like_count: 500, comments_count: 40 },
        { like_count: 400, comments_count: 20 },
      ],
    })
    t.answers.set('mia.ho', { error: 110 })
    const run = await t.job.once()
    expect(run).toEqual({ due: 2, read: 1, notFound: 1, noReader: 0, failed: 0, later: 0 })
    expect(t.asked).toEqual(['ana.cooks', 'mia.ho'])
    expect(await t.stats()).toEqual([
      expect.objectContaining({
        handle: 'ana.cooks',
        followers: 12000,
        engagement: '4.00',
        by: 'meta',
        tried: true,
      }),
      expect.objectContaining({ handle: 'casavostra', followers: null, tried: false }),
      expect.objectContaining({ handle: 'mia.ho', followers: null, by: null, tried: true }),
    ])
    // Nothing is due again the same month.
    expect(await t.job.once()).toEqual(expect.objectContaining({ due: 0 }))
    expect(t.asked).toHaveLength(2)
    t.setNow(new Date('2027-01-01T04:00:00Z'))
    await t.job.once()
    // Never read first, then the oldest.
    expect(t.asked).toEqual(['ana.cooks', 'mia.ho', 'mia.ho', 'ana.cooks'])
  })

  it("stops on the company's account at Meta's rate limit, and every job on it waits the hour", async () => {
    const t = await setUp()
    t.answers.set('ana.cooks', { error: 4 })
    const run = await t.job.once()
    expect(run).toEqual(expect.objectContaining({ due: 2, read: 0, later: 2 }))
    expect(t.asked).toEqual(['ana.cooks'])
    expect(t.counter.paused(IG)).toBe(true)
    expect((await t.stats()).every((s) => !s.tried)).toBe(true)
    // Within the hour: no call at all.
    await t.job.once()
    expect(t.asked).toEqual(['ana.cooks'])
    t.setNow(new Date(NOW.getTime() + 61 * 60_000))
    t.answers.set('ana.cooks', { followers: 10, media: [{ like_count: 1, comments_count: 0 }] })
    t.answers.set('mia.ho', { followers: 20, media: [] })
    expect(await t.job.once()).toEqual(expect.objectContaining({ read: 2 }))
  })

  it("reads another company's accounts while one company's reader waits", async () => {
    // `both` reaches company A and company B; B's brand temper reads through its own account.
    const t = await setUp({ as: 'both', limit: 1 })
    await t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by) values
        ('temper', 'instagram', $1, 'temper', $2, '{"via": "meta"}', 'b-owner')`,
      [IG_B, t.meta.sealToken(TOKEN, `instagram:temper:${IG_B}`)],
    )
    t.counter.pause(IG)
    t.answers.set('bentan', { followers: 800, media: [] })
    // The companies take turns: A's first account waits, B's is read.
    expect(await t.job.once()).toEqual(expect.objectContaining({ read: 1, later: 1 }))
    expect(t.asked).toEqual(['bentan'])
  })

  it('takes no more than its share of the hour, and leaves the rest to the next run', async () => {
    const t = await setUp({ share: 1 })
    t.answers.set('ana.cooks', { followers: 10, media: [] })
    t.answers.set('mia.ho', { followers: 20, media: [] })
    expect(await t.job.once()).toEqual(expect.objectContaining({ read: 1, later: 1 }))
    expect(t.asked).toEqual(['ana.cooks'])
    t.setNow(new Date(NOW.getTime() + 61 * 60_000))
    expect(await t.job.once()).toEqual(expect.objectContaining({ due: 1, read: 1 }))
    expect(t.asked).toEqual(['ana.cooks', 'mia.ho'])
  })

  it('marks a try for a company with no reader, so its accounts do not fill every run', async () => {
    const t = await setUp({ linked: false })
    expect(await t.job.once()).toEqual(expect.objectContaining({ due: 2, noReader: 2 }))
    expect(t.asked).toEqual([])
    expect(await t.job.once()).toEqual(expect.objectContaining({ due: 0 }))
  })

  it('marks a try after a brief failure, and reads the rest', async () => {
    const u = await setUp()
    u.answers.set('ana.cooks', { down: true })
    u.answers.set('mia.ho', { followers: 5, media: [] })
    expect(await u.job.once()).toEqual(expect.objectContaining({ read: 1, failed: 1 }))
    expect((await u.stats()).find((s) => s.handle === 'ana.cooks')).toEqual(
      expect.objectContaining({ followers: 12000, tried: true }),
    )
  })
})
