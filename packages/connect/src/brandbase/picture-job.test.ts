import { type Files } from '@brandfactory/core/src/files'
import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { setUpSystem, SYSTEM_AGENT } from '../../../../packs/brandbase/demo/system-setup'
import { discoveryCounter } from './discovery'
import { metaApp } from './meta'
import { BUSY, pictureJob } from './picture-job'
import { NOW, testCore } from './test-core'

const IG = '17841400000000001'
const IG_2 = '17841400000000002'
const IG_B = '17841400000000003'
const JPEG = new Uint8Array(
  await sharp({ create: { width: 320, height: 320, channels: 3, background: '#c86' } })
    .jpeg()
    .toBuffer(),
)
const MIN = 60_000

const files: Files = {
  secret: 'x'.repeat(32),
  publicUrl: 'https://core.test',
  store: {
    signedWriteUrl: async (_key, type) => ({
      url: 'https://storage.test/put',
      headers: { 'content-type': type },
    }),
    signedReadUrl: async (key) => `https://storage.test/${key}`,
  },
}

/** Everyone has a picture on Meta but those `answers` says otherwise: a code, or `down`. */
async function setUp({ share = 60, limit = 10 } = {}) {
  const asked: string[] = []
  const answers = new Map<string, number | 'down'>()
  const state = { storeDown: false }
  const meta = metaApp({
    appId: 'a',
    appSecret: 's',
    configId: 'c',
    redirectUrl: 'https://brandbase.test/connect/meta',
    masterKey: Buffer.alloc(32, 7),
    fetch: (async (input: string | URL | Request) => {
      const url = new URL(String(input))
      const ig = url.pathname.replace('/v26.0/', '')
      const token = url.searchParams.get('access_token')
      const handle = /username\(([^)]+)\)/.exec(url.searchParams.get('fields') ?? '')![1]!
      asked.push(`${ig === IG ? 'a1' : ig === IG_2 ? 'a2' : 'b'}:${handle}`)
      const answer = answers.get(token!) ?? answers.get(handle)
      if (answer === 'down') return new Response('busy', { status: 502 })
      if (answer) {
        return Response.json({ error: { message: 'no', code: answer } }, { status: 400 })
      }
      return Response.json({
        business_discovery: {
          name: `Name ${handle}`,
          followers_count: 10,
          profile_picture_url: 'https://scontent-sin6-1.cdninstagram.com/v/x.jpg',
        },
      })
    }) as typeof fetch,
  })
  const media = (async (input: string | URL | Request) =>
    String(input) === 'https://storage.test/put'
      ? new Response(null, { status: state.storeDown ? 503 : 200 })
      : new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } })) as typeof fetch
  const t = await testCore(NOW, files)
  await setUpSystem(t.db, 'local')
  const calls = discoveryCounter(() => t.core.now().getTime())
  const job = pictureJob(
    t.core,
    meta,
    { as: SYSTEM_AGENT },
    { fetch: media, gapMs: 0, share, limit, discovery: calls },
  )
  const link = (brand: string, id: string, token = `token-${id}`) =>
    t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
       values ($1, 'instagram', $2, 'x', $3, '{"via": "meta"}', 'owner')
       on conflict (brand_id, platform) do update set tokens = excluded.tokens`,
      [brand, id, meta.sealToken(token, `instagram:${brand}:${id}`)],
    )
  const save = (brand: string, ...handles: string[]) =>
    t.db.query(`update brandbase.brands set collaborators = $2 where id = $1`, [
      brand,
      JSON.stringify({ ig: handles.map((h) => `@${h}`) }),
    ])
  /** Every Instagram account with a picture kept, by company. */
  const kept = async () =>
    (
      await t.db.query<{ who: string }>(
        `select org_id || ':' || handle as who from brandbase.influencer_accounts where picture is not null
         union all select org_id || ':' || handle from brandbase.account_profiles where picture is not null order by 1`,
      )
    ).map((r) => r.who)
  const read = async (handle: string) =>
    (
      await t.db.query(
        `select 1 from brandbase.account_profiles where handle = $1 and read_at is not null
         union all select 1 from brandbase.influencer_accounts where handle = $1 and platform = 'instagram' and read_at is not null`,
        [handle],
      )
    ).length > 0
  let at = NOW.getTime()
  const later = (ms: number) => t.setNow(new Date((at += ms)))
  return { ...t, job, asked, answers, state, calls, link, save, kept, read, later }
}

describe('the picture job', () => {
  it('reads what is added, as BrandBase system, each through its own company’s account', async () => {
    const t = await setUp()
    await t.link('casa', IG)
    await t.link('temper', IG_B)
    expect(await t.job.once()).toMatchObject({ due: 2, pictures: 2 })
    expect(t.asked.sort()).toEqual(['a1:ana.cooks', 'b:bentan'])
    expect(await t.kept()).toEqual(['co-a:ana.cooks', 'co-b:bentan'])
    expect(await t.job.once()).toMatchObject({ due: 0 })
    // A collaborator typed on a post: the next run has their picture and their name.
    await t.save('osteria', 'New.One')
    expect(await t.job.once()).toMatchObject({ pictures: 1 })
    expect(
      await t.db.query(
        'select handle, name from brandbase.account_profiles where picture is not null',
      ),
    ).toEqual([{ handle: 'new.one', name: 'Name new.one' }])
    t.later(31 * 24 * 60 * MIN)
    expect(await t.job.once()).toMatchObject({ due: 3 })
  })

  it('leaves a company with no account linked waiting, and reads it once one is', async () => {
    const t = await setUp()
    expect(await t.job.once()).toMatchObject({ due: 0 })
    expect(await t.read('ana.cooks')).toBe(false)
    await t.link('osteria', IG)
    expect(await t.job.once()).toMatchObject({ pictures: 1 })
    expect(await t.kept()).toEqual(['co-a:ana.cooks'])
  })

  it('asks once about a personal account, and tries a failure again before it lets go', async () => {
    const t = await setUp()
    await t.link('casa', IG)
    await t.save('casa', 'personal', 'flaky')
    t.answers.set('personal', 110)
    t.answers.set('flaky', 'down')
    expect(await t.job.once()).toMatchObject({ pictures: 1, notFound: 1, failed: 1 })
    expect(await t.read('personal')).toBe(true)
    expect(await t.read('flaky')).toBe(false)
    // Not at once: some minutes on.
    expect(await t.job.once()).toMatchObject({ due: 0 })
    t.later(6 * MIN)
    await t.job.once()
    t.later(6 * MIN)
    await t.job.once()
    expect(await t.read('flaky')).toBe(true)
    t.later(6 * MIN)
    expect(await t.job.once()).toMatchObject({ due: 0 })
    expect(t.asked.filter((a) => a.includes('flaky'))).toHaveLength(3)
  })

  it('tries again when the picture did not copy', async () => {
    const t = await setUp()
    await t.link('casa', IG)
    t.state.storeDown = true
    expect(await t.job.once()).toMatchObject({ pictures: 0, failed: 1 })
    t.state.storeDown = false
    t.later(6 * MIN)
    expect(await t.job.once()).toMatchObject({ pictures: 1 })
  })

  it('stops at Meta’s limit for an hour and marks nobody read', async () => {
    const t = await setUp()
    await t.link('casa', IG)
    await t.save('casa', 'one', 'two')
    t.answers.set('ana.cooks', 80002)
    expect(await t.job.once()).toMatchObject({ due: 3, pictures: 0, later: 3 })
    expect(t.asked).toHaveLength(1)
    t.later(30 * MIN)
    await t.job.once()
    expect(t.asked).toHaveLength(1)
    t.answers.clear()
    t.later(31 * MIN)
    expect(await t.job.once()).toMatchObject({ pictures: 3 })
  })

  it('keeps to its share of the hour, waits while the other jobs are busy, and spreads over accounts', async () => {
    const t = await setUp({ share: 1 })
    await t.link('casa', IG)
    await t.link('osteria', IG_2)
    await t.save('casa', 'one', 'two', 'three')
    expect(await t.job.once()).toMatchObject({ due: 4, pictures: 2, later: 2 })
    expect(t.asked.map((a) => a.slice(0, 2)).sort()).toEqual(['a1', 'a2'])
    t.later(61 * MIN)
    for (let i = 0; i < BUSY; i++) t.calls.note(IG, 'stats')
    expect(await t.job.once()).toMatchObject({ pictures: 1, later: 1 })
    expect(t.asked.at(-1)).toMatch(/^a2/)
  })

  it('puts a refused sign-in aside, uses the company’s other account, and takes a renewed one at once', async () => {
    const t = await setUp()
    await t.link('casa', IG, 'dead')
    for (const code of [190, 10]) {
      t.answers.set('dead', code)
      expect(await t.job.once()).toMatchObject({ pictures: 0, later: 1 })
      expect(await t.read('ana.cooks')).toBe(false)
      await t.job.once()
      expect(t.asked).toHaveLength(code === 190 ? 1 : 2)
      t.later(61 * MIN)
    }
    await t.job.once()
    await t.link('casa', IG, 'renewed')
    expect(await t.job.once()).toMatchObject({ pictures: 1 })
  })

  it('rests after a run that failed whole, as with a principal that may not make its moves', async () => {
    const t = await setUp()
    await t.link('casa', IG)
    await addPrincipal(t.db, 'owner/meta', 'owner')
    await setLoadout(t.db, 'owner/meta', 'brandbase', ['brand.list'])
    const job = pictureJob(t.core, {} as never, { as: 'owner/meta' })
    const calls = () =>
      t.db.query("select 1 from packs.op_calls where op = 'influencer.picture_due'")
    expect(await job.once()).toBeNull()
    const n = (await calls()).length
    expect(await job.once()).toBeNull()
    expect(await calls()).toHaveLength(n)
  })
})
