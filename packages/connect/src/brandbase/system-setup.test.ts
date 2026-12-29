import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { addPrincipal, setLoadout } from '@brandfactory/core/src/registry'
import { call } from '@brandfactory/core/src/run'
import { describe, expect, it } from 'vitest'
import { setUpReviewCompany } from '../../../../packs/brandbase/demo/review-company'
import { productionBrands } from '../../../../packs/brandbase/demo/staging-brands'
import { productionPeople } from '../../../../packs/brandbase/demo/staging-seed'
import {
  catchUp,
  checkSystem,
  refusedMoves,
  reviewPlace,
  serves,
  setUpSystem,
  SYSTEM_AGENT,
  SYSTEM_OPS,
  SYSTEM_PERSON,
  theTaker,
} from '../../../../packs/brandbase/demo/system-setup'
import { testCore } from './test-core'

const REVIEWER = { id: '11111111-2222-3333-4444-555555555555', email: 'reviewer@example.com' }
const here = path.dirname(fileURLToPath(import.meta.url))

/** The fixture as production stands: `owner`, of company A only, has the agent the server names. */
async function before() {
  const t = await testCore()
  await addPrincipal(t.db, 'owner/meta', 'owner')
  await setLoadout(t.db, 'owner/meta', 'brandbase', [...SYSTEM_OPS, 'inbox.meta_read'])
  const as = (who: string, op: string, input: Record<string, unknown> = {}) =>
    call(t.core, {
      authorization: undefined,
      as: who,
      internal: true,
      pack: 'brandbase',
      op,
      input,
    })
  const brands = async (who: string) =>
    ((await as(who, 'brand.list')) as { id: string }[]).map((b) => b.id).sort()
  const link = (brand: string, id: string) =>
    t.db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
       values ($1, 'facebook', $2, 'Page', 'sealed', '{"via": "meta"}', 'owner')`,
      [brand, id],
    )
  const dm = (id: string) => ({
    id,
    kind: 'dm',
    fromName: 'Ana',
    fromHandle: '',
    text: 'Hello',
    receivedAt: '2026-10-06T03:00:00.000Z',
    external: {},
  })
  const receive = (who: string, account: string, id: string) =>
    as(who, 'inbox.meta_receive', {
      platform: 'facebook',
      account,
      items: [dm(id)],
      removed: [],
    })
  /** Puts the calls logged so far ten minutes back. */
  const later = () => t.db.exec(`update packs.op_calls set at = at - interval '10 minutes'`)
  return { ...t, as, brands, link, receive, later }
}

const unforced = `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'brandbase' and c.relkind = 'r'
    and not (c.relrowsecurity and c.relforcerowsecurity)`

describe('BrandBase system', () => {
  it('reaches every company, a new one with nothing to set up, and people reach what they did', async () => {
    const { db, brands, receive, link } = await before()
    const people = ['member', 'owner', 'both']
    const reach = await Promise.all(people.map(brands))
    expect(reach).toEqual([
      ['casa', 'osteria'],
      ['casa', 'osteria'],
      ['casa', 'osteria', 'temper'],
    ])
    await setUpSystem(db, 'local')
    await setUpSystem(db, 'local')
    expect(await brands(SYSTEM_AGENT)).toEqual(['casa', 'osteria', 'temper'])

    await db.exec(`insert into brandbase.organizations (id, name) values ('co-new', 'New');
      insert into brandbase.brands (id, org_id, name, handle) values ('fresh', 'co-new', 'Fresh', '@fresh')`)
    await link('fresh', '7001')
    await expect(receive('owner/meta', '7001', 'm-1')).rejects.toThrow()
    expect(await receive(SYSTEM_AGENT, '7001', 'm-1')).toMatchObject({ brand: 'fresh', stored: 1 })
    expect(await Promise.all(people.map(brands))).toEqual(reach)
    expect(await db.query(unforced)).toEqual([])
  })

  it('keeps each message in the brand whose account it came to', async () => {
    const { db, link, receive } = await before()
    await setUpSystem(db, 'local')
    await link('casa', '7001')
    await link('temper', '7002')
    await receive(SYSTEM_AGENT, '7001', 'm-casa')
    await receive(SYSTEM_AGENT, '7002', 'm-temper')
    expect(
      await db.query(
        `select id, brand_id from brandbase.inbox_messages where id in ('m-casa', 'm-temper') order by id`,
      ),
    ).toEqual([
      { id: 'm-casa', brand_id: 'casa' },
      { id: 'm-temper', brand_id: 'temper' },
    ])
  })

  it('offers a shared post the brands of the account’s own company only', async () => {
    const { db, as } = await before()
    await setUpSystem(db, 'local')
    await db.exec(`insert into brandbase.capture_accounts
        (account_id, org_id, username, page_id, tokens, connected_by)
        values ('9001', 'co-a', 'a.saves', '8001', 'sealed', 'owner'),
               ('9002', 'co-b', 'b.saves', '8002', 'sealed', 'owner');
      insert into brandbase.capture_people (org_id, handle, allowed, at)
        values ('co-a', 'ana', true, '2026-10-01'), ('co-b', 'ben', true, '2026-10-01')`)
    const take = async (account: string, handle: string, id: string) => {
      const input = { id, account, sender: account + '1', handle, name: null }
      return (await as(SYSTEM_AGENT, 'capture.take', input)) as {
        allowed: boolean
        choices: { brand: string }[]
      }
    }
    const a = await take('9001', 'ana', 'x-1')
    expect(a.choices.map((c) => c.brand).sort()).toEqual(['casa', 'osteria'])
    expect((await take('9002', 'ben', 'x-2')).choices.map((c) => c.brand)).toEqual(['temper'])
    // Trusted by one company is a stranger to the other.
    expect(await take('9002', 'ana', 'x-3')).toMatchObject({ allowed: false, choices: [] })
    const save = (brand: string) =>
      as(SYSTEM_AGENT, 'capture.save', {
        id: 'x-1',
        sender: '90011',
        brand,
        src: null,
        kind: null,
        name: null,
        handle: null,
        link: 'https://www.instagram.com/reel/abc/',
        title: null,
      })
    await expect(save('temper')).rejects.toMatchObject({ status: expect.any(Number) })
    expect(
      await db.query(`select 1 from brandbase.pasted_links where brand_id = 'temper'`),
    ).toEqual([])
    expect(await save('casa')).toBeTruthy()
  })

  it('may do its own moves only, and manages no company', async () => {
    const { db, core, as } = await before()
    await setUpSystem(db, 'local')
    await expect(as(SYSTEM_AGENT, 'brand.state', { brand: 'casa' })).rejects.toThrow(
      'not in the loadout',
    )
    // Even with every move of the pack it is no owner: it adds no brand.
    const all = ['brand.create', ...SYSTEM_OPS]
    await setLoadout(db, SYSTEM_PERSON, 'brandbase', all)
    await expect(
      call(core, {
        authorization: undefined,
        as: SYSTEM_PERSON,
        pack: 'brandbase',
        op: 'brand.create',
        input: { org: 'co-a', name: 'Mine', handle: '@mine', linked: [] },
      }),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('reaches nothing once its account is off', async () => {
    const { db, as } = await before()
    await setUpSystem(db, 'local')
    await db.query('update brandbase.users set deactivated_at = now() where id = $1', [
      SYSTEM_PERSON,
    ])
    expect(await as(SYSTEM_AGENT, 'account.meta_list')).toEqual([])
    const [seen] = await db.transaction(async (tx) => {
      await tx.exec(
        `insert into claims.calls (user_id) values ('${SYSTEM_PERSON}'); set local role pack_runtime`,
      )
      return tx.query<{ n: number }>(`select count(*)::int as n from brandbase.brands`)
    })
    expect(seen).toEqual({ n: 0 })
  })

  it('stays out of the exports staging is made from', async () => {
    const { db } = await before()
    const [people, brands] = [await productionPeople(db), await productionBrands(db)]
    await setUpSystem(db, 'local')
    expect(await productionPeople(db)).toEqual(people)
    expect(await productionBrands(db)).toEqual(brands)
    expect(people.lines.join()).not.toContain(SYSTEM_PERSON)
  })
})

describe('the switch', () => {
  it('passes when the system reaches all the person’s agent reaches, and names moves it lacks', async () => {
    const { db, core, link } = await before()
    await link('casa', '7001')
    await link('temper', '7002')
    const { counts, notHeld } = await checkSystem(core)
    expect(counts['brand.list']).toEqual({ before: 2, system: 3 })
    expect(counts['account.meta_list']).toEqual({ before: 1, system: 2 })
    expect(notHeld).toEqual(['inbox.meta_read'])
    // An empty delivery to each account wrote nothing.
    expect(
      await db.query('select 1 from brandbase.inbox_messages where external is not null'),
    ).toEqual([])
  })

  it('stops when the person’s agent made a move lately that the system may not', async () => {
    const { db, core, as } = await before()
    await setLoadout(db, 'owner/meta', 'brandbase', [...SYSTEM_OPS, 'brand.state'])
    await as('owner/meta', 'brand.state', { brand: 'casa' })
    await expect(checkSystem(core)).rejects.toThrow('brand.state')
  })

  it('knows by the call log whom the server works as, not by the check’s own calls', async () => {
    const { db, core, as, later } = await before()
    expect(await serves(db, 'owner/meta')).toBe(false)
    await as('owner/meta', 'account.meta_list')
    expect(await serves(db, 'owner/meta')).toBe(true)
    await checkSystem(core)
    expect(await serves(db, SYSTEM_AGENT)).toBe(false)
    await later()
    expect(await serves(db, SYSTEM_AGENT)).toBe(false)
    await as(SYSTEM_AGENT, 'account.meta_list')
    expect(await serves(db, SYSTEM_AGENT)).toBe(true)
    expect(await serves(db, 'owner/meta')).toBe(false)
    const since = '2026-01-01'
    expect(await refusedMoves(db, SYSTEM_AGENT, since)).toEqual([])
    await expect(as(SYSTEM_AGENT, 'brand.state', { brand: 'casa' })).rejects.toThrow()
    expect(await refusedMoves(db, SYSTEM_AGENT, since)).toEqual(['brand.state'])
  })

  it('gives the person’s agent the moves it lacks for a switch back, and no other', async () => {
    const { db, as } = await before()
    const had = SYSTEM_OPS.filter((op) => !op.startsWith('capture.'))
    await setLoadout(db, 'owner/meta', 'brandbase', [...had, 'inbox.meta_read'])
    await expect(as('owner/meta', 'capture.accounts')).rejects.toThrow('not in the loadout')
    const given = await catchUp(db)
    expect(given).toEqual(SYSTEM_OPS.filter((op) => op.startsWith('capture.')))
    expect(await as('owner/meta', 'capture.accounts')).toEqual([])
    expect((await theTaker(db)).ops).toContain('inbox.meta_read')
    expect(await catchUp(db)).toEqual([])
  })

  it('finds the person’s agent the server named, whoever else starts one of that name', async () => {
    const { db, core, as } = await before()
    await as('owner/meta', 'account.meta_list')
    await addPrincipal(db, 'member/meta', 'member')
    await setLoadout(db, 'member/meta', 'brandbase', [...SYSTEM_OPS])
    // As a session makes a call: the read is internal, so it is refused, and proves nothing.
    await expect(
      call(core, {
        authorization: undefined,
        as: 'member/meta',
        pack: 'brandbase',
        op: 'account.meta_list',
        input: {},
      }),
    ).rejects.toThrow()
    expect((await theTaker(db)).agent).toBe('owner/meta')
    await db.exec('delete from packs.op_calls')
    await expect(theTaker(db)).rejects.toThrow('2 people')
  })

  it('stops when the system would miss what the person’s agent reaches', async () => {
    const { db, core } = await before()
    await db.query('update brandbase.users set deactivated_at = now() where id = $1', [
      SYSTEM_PERSON,
    ])
    await expect(checkSystem(core)).rejects.toThrow()
  })

  it('takes the person out of the reviewers’ company, and back in', async () => {
    const { db, brands, as, later } = await before()
    await setUpSystem(db, 'local')
    await as('owner/meta', 'account.meta_list')
    // Set up is not switched: the person's agent still serves, so they join and stay.
    await setUpReviewCompany(db, db, 'local')
    await expect(reviewPlace(db, db, 'leave')).rejects.toThrow('does not work as the system')
    await later()
    await as(SYSTEM_AGENT, 'account.meta_list')
    await expect(reviewPlace(db, db, 'leave')).rejects.toThrow('would have nobody')
    expect(await brands('owner')).toContain('review-a')

    await setUpReviewCompany(db, db, 'local', REVIEWER)
    expect(await reviewPlace(db, db, 'leave')).toBe(1)
    expect(await reviewPlace(db, db, 'leave')).toBe(0)
    expect(await brands('owner')).toEqual(['casa', 'osteria'])
    expect(await brands(SYSTEM_AGENT)).toEqual(expect.arrayContaining(['review-a', 'review-b']))
    // The task run again leaves the person out, also while the server has been down for a while.
    await later()
    await setUpReviewCompany(db, db, 'local', REVIEWER)
    expect(await brands('owner')).toEqual(['casa', 'osteria'])

    expect(await reviewPlace(db, db, 'join')).toBe(1)
    expect(await brands('owner')).toContain('review-a')
    expect(await db.query(unforced)).toEqual([])
  })
})

/**
 * The files whose moves run as the server's principal, whole or in part, and the moves in them that
 * a signed-in person makes instead. A move added to one of these goes into `SYSTEM_OPS` or here.
 */
const JOBS: Record<string, string[]> = {
  // Both Google jobs keep a refreshed token with `account.retoken`.
  'accounts.ts': [
    'account.board',
    'account.forget',
    'account.holders',
    'account.link',
    'post.tiktok_done',
    'post.tiktok_read',
    'post.tiktok_start',
  ],
  'creator-stats.ts': [],
  'creator-tags.ts': [],
  'discovery.ts': [],
  'google-calendar-sync.ts': [],
  'google-reviews.ts': [],
  'host.ts': [],
  'insights-job.ts': [],
  'meta-capture.ts': [],
  'meta-inbox.ts': ['inbox.meta_claim', 'inbox.meta_done', 'inbox.meta_hidden', 'inbox.meta_read'],
  'meta-poll.ts': [],
  'picture-copy.ts': [],
  'picture-job.ts': [],
  // The Test button's empty delivery.
  'meta-routes.ts': ['account.meta_check', 'inbox.meta_forget'],
  // The Insights job copies a picture as Make's readings do; those run as MAKE_READINGS_AS.
  'readings.ts': ['post.sync', 'post.sync_cover'],
  // Whether a Page is still used, in every company, before its webhooks go.
  'save-routes.ts': [
    'capture.account_add',
    'capture.account_brand',
    'capture.account_drop',
    'capture.faces',
    'capture.manage_check',
    'capture.person_add',
    'capture.person_brands',
    'capture.person_drop',
    'capture.settings',
  ],
}

/** The files whose every move is a signed-in person's, the feed's owner's or another principal's. */
const OTHERS = [
  'calendar-feed.ts',
  'google-calendar-routes.ts',
  'google-routes.ts',
  'launchpad-calendar.ts',
  'make-routes.ts',
  'meta-collabs.ts',
  'meta-post.ts',
  'review-drafts-now.ts',
  'roster-pictures.ts',
]

it('holds exactly the moves the server’s jobs make', () => {
  const packOps = new Set(
    readdirSync(path.resolve(here, '../../../../packs/brandbase/ops')).map((f) =>
      f.replace(/\.json$/, ''),
    ),
  )
  const files = readdirSync(here).filter((f) => f.endsWith('.ts') && !/\.test\.ts$|fakes/.test(f))
  const made = new Set<string>()
  const naming: string[] = []
  for (const file of files) {
    const ops = [
      ...readFileSync(path.join(here, file), 'utf8').matchAll(/'([a-z_]+\.[a-z_]+)'/g),
    ].flatMap(([, op]) => (packOps.has(op!) ? [op!] : []))
    if (ops.length > 0) naming.push(file)
    for (const op of ops) if (JOBS[file] && !JOBS[file].includes(op)) made.add(op)
  }
  // A new file that names a move goes into one of the two lists.
  expect(naming.sort()).toEqual([...Object.keys(JOBS), ...OTHERS].sort())
  expect([...SYSTEM_OPS].sort()).toEqual([...made].sort())
})
