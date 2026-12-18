import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { emailFor, guideOf } from '../../packages/connect/src/brandbase/review-drafts'
import { readPack } from '../../packages/core/src/pack'
import { freshDb, goLive, person } from '../../packages/core/src/testing'
import { BRANDS } from '../../packages/web-next/src/data/brands'
import { REVIEW_GUIDES } from '../../packages/web-next/src/data/review-guides'
import { REVIEWS_BY_BRAND } from '../../packages/web-next/src/data/reviews'
import {
  BRANDS_FORMAT,
  type BrandsExport,
  EXPORTED,
  NO_TOKENS,
  parseBrands,
  productionBrands,
  repoGuideFor,
  locationIdOf,
  stagingLocations,
} from './demo/staging-brands'
import { safeError } from './demo/safe-exit'
import { REVIEWS_PERSON, seedStaging } from './demo/staging-seed'

const dir = path.dirname(fileURLToPath(import.meta.url))
const content = readPack(dir)

/** A guide as the Google Doc gives one: an outlet email and a template with a placeholder. */
const GUIDE = {
  tone: 'Warm and sincere.',
  pairs: [{ adopt: 'Warm thanks', avoid: 'Corporate words' }],
  email: 'hello@casa.example',
  emails: [{ label: 'Raffles City', email: 'raffles@casa.example', location: null }],
  cases: [
    {
      id: 'food',
      sentiment: 'positive',
      label: 'Compliments on food',
      when: '',
      noText: false,
      minStars: 1,
      maxStars: 5,
      text: 'Thank you, [Name]! We are glad you enjoyed the [dish names].\nSee you soon.',
    },
  ],
}
const LOGO = { id: 'logo', src: 'https://core.example/files/sig/brandbase/x.png', name: 'logo.png' }

/**
 * Production as the pack's fixture has it (casa and osteria in co-a, temper in co-b), with a kit,
 * a guide and its version, two voice versions and two reviews with a draft for casa, a kit with no
 * guide for temper, none for osteria; and what must never leave: a Google account with tokens,
 * a review's sync, a spend, a reply job and a calendar feed.
 */
async function production() {
  const db = await freshDb()
  await goLive(db, content)
  await db.exec(content.fixture)
  for (const id of ['member', 'both', 'gone', 'b-owner']) await person(db, id, content)
  const voice = { summary: 'Warm', words: [], examples: ['Ciao'] }
  await db.query(
    `insert into brandbase.brand_kits (brand_id, org_id, voice, colours, logo, logos, review_guide, version)
     values ('casa', 'co-a', $1, '[{"name": "Red", "hex": "#D9572B"}]', $2, $3, $4, 5),
            ('temper', 'co-b', $1, '[]', '{"src": null, "name": null}', '[]', null, 1)`,
    [voice, LOGO, [LOGO], GUIDE].map((v) => JSON.stringify(v)),
  )
  await db.query(
    `insert into brandbase.voice_versions (brand_id, n, by, note, voice) values
       ('casa', 1, 'Ann', 'First', $1), ('casa', 2, 'Bo', 'Second', $1)`,
    [JSON.stringify(voice)],
  )
  await db.query(
    `insert into brandbase.review_guide_versions (brand_id, n, by, note, guide)
     values ('casa', 1, 'Brand Autoreply Templates', 'From the Google Doc', $1)`,
    [JSON.stringify(GUIDE)],
  )
  await db.exec(`
    insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
      values ('casa', 'google', 'g-1', 'Casa', 'SEALED-REAL-TOKENS',
        '{"location": {"account": "1", "id": "4242", "title": "Casa Vostra Raffles City"}}', 'owner');
    insert into brandbase.reviews (brand_id, review_id, location, stars, author, text, created_at, updated_at)
      values ('casa', 'g-r1', '4242', 5, 'Real Person', 'Great pasta', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z'),
             ('casa', 'g-r2', '4242', 2, 'Other Person', 'Slow', '2026-12-02T00:00:00Z', '2026-12-02T00:00:00Z');
    insert into brandbase.review_drafts (brand_id, review_id, n, text, cost_usd, made_by, template)
      values ('casa', 'g-r1', 1, 'Thank you!', 0.01, 'staging-reviews', 'food');
    insert into brandbase.review_spend (brand_id, usd) values ('casa', 0.01);
    insert into brandbase.review_syncs (brand_id, location) values ('casa', '4242');
    insert into brandbase.review_replies (brand_id, review_id, text, status, sent_by, claimed_at)
      values ('casa', 'g-r2', 'Sorry', 'sent', 'owner', now());
  `)
  return db
}

/** Staging as `seed.ts` leaves it: the demo company and its three brands, the pack live. */
async function staged() {
  const db = await freshDb()
  await goLive(db, content, 'staging')
  await db.exec(`
    insert into brandbase.organizations (id, name) values ('demo', 'Demo');
    insert into brandbase.brands (id, name, handle, linked, position, org_id) values
      ('casa-vostra', 'Casa Vostra', '@casavostra', '{ig}', 0, 'demo'),
      ('temper', 'Temper', '@temper', '{ig}', 1, 'demo'),
      ('carlitos', 'Carlitos', '@carlitos', '{ig}', 2, 'demo');
    insert into brandbase.brand_kits (brand_id, org_id, voice, colours, logo) select id, 'demo',
      '{"summary": "Demo", "words": [], "examples": []}', '[]', '{}' from brandbase.brands;
    insert into brandbase.voice_versions (brand_id, n, by, voice)
      values ('temper', 3, 'Demo', '{"summary": "Demo", "words": [], "examples": []}');
    insert into brandbase.posts (id, brand_id, format, hook) values
      ('carlitos-p1', 'carlitos', 'reel', 'Demo'), ('temper-p1', 'temper', 'reel', 'Demo');
    insert into brandbase.ideas (id, brand_id, format, hook) values ('temper-i1', 'temper', 'reel', 'Demo');
    insert into brandbase.shoots (id, brand_id, title, day, start, "end", origin)
      values ('temper-s1', 'temper', 'Demo', '2026-10-08', '10:00', '12:00', 'lark');
    insert into brandbase.comments (id, brand_id, kind, target_id, name, text)
      values ('temper-c1', 'temper', 'shoot', 'temper-s1', 'Guest', 'Demo');
    insert into brandbase.connections (brand_id, key, status) values ('temper', 'lark', 'connected');
    insert into brandbase.influencers (id, org_id, slug, name)
      values ('00000000-0000-0000-0000-000000000001', 'demo', 'demo-creator', 'Demo Creator');
    insert into brandbase.influencer_engagements (influencer_id, org_id, brand_id, name)
      values ('00000000-0000-0000-0000-000000000001', 'demo', 'temper', 'Demo tasting');`)
  return db
}

/** The export as the seed reads it back: through JSON, as the sealed file carries it. */
async function exported() {
  const db = await production()
  try {
    return parseBrands(JSON.stringify((await productionBrands(db)).data))
  } finally {
    await db.close()
  }
}

const people = [
  { id: 'member', email: 'member@example.com', name: '' },
  { id: 'both', email: 'both@example.com', name: '' },
]
const options = (brands?: BrandsExport) => ({
  environment: 'staging',
  reviewsByBrand: REVIEWS_BY_BRAND,
  members: people,
  role: 'member' as const,
  reviewsAs: REVIEWS_PERSON,
  now: new Date('2026-12-05T00:00:00Z'),
  brands,
  repoGuides: REVIEW_GUIDES,
  demoNames: BRANDS.map((b) => b.name),
})

describe('export-brands', () => {
  it('reads the brands, kits, guides and reviews as the active people do, and nothing else', async () => {
    const db = await production()
    const calls = await db.query('select * from claims.calls')
    const { data, roles, principals, readers } = await productionBrands(db)
    // Every read ran under the row rules, and the rolled-back reads kept nothing.
    expect(roles).toEqual(['pack_runtime'])
    expect(await db.query('select * from claims.calls')).toEqual(calls)
    // owner (goLive's), member, both and b-owner; gone is deactivated.
    expect({ principals, readers }).toEqual({ principals: 5, readers: 4 })

    expect(data.format).toBe(BRANDS_FORMAT)
    expect(Object.keys(data.tables).sort()).toEqual(Object.keys(EXPORTED).sort())
    for (const [table, rows] of Object.entries(data.tables)) {
      for (const row of rows) {
        expect(Object.keys(row).sort()).toEqual(
          [...EXPORTED[table as keyof typeof EXPORTED]].sort(),
        )
      }
    }
    expect(data.tables.brands.map((b) => b.id)).toEqual(['casa', 'osteria', 'temper'])
    expect(data.tables.organizations.map((o) => o.id)).toEqual(['co-a', 'co-b'])
    // The deactivated person's place is not read.
    expect(data.tables.org_members.map((m) => `${m.user_id}@${m.org_id}`)).toEqual([
      'b-owner@co-b',
      'both@co-a',
      'both@co-b',
      'member@co-a',
      'owner@co-a',
    ])
    expect(data.tables.reviews.map((r) => r.review_id)).toEqual(['g-r1', 'g-r2'])
    expect(data.tables.review_drafts).toMatchObject([{ review_id: 'g-r1', template: 'food' }])

    // No account, token, connection, live link, spend, sync or reply job.
    const text = JSON.stringify(data)
    for (const word of [
      'SEALED-REAL-TOKENS',
      'tokens',
      'g-1',
      'linked',
      'tiktok_defaults',
      'cost_usd',
      'synced_at',
      'lark',
      'Sorry',
    ]) {
      expect(text).not.toContain(word)
    }
  })

  it('carries the guide, its templates and its outlet emails word for word', async () => {
    const data = await exported()
    const casa = data.tables.brand_kits.find((k) => k.brand_id === 'casa')!
    expect(casa.review_guide).toEqual(GUIDE)
    expect(casa.logos).toEqual([LOGO])
    expect(data.tables.review_guide_versions).toMatchObject([
      { brand_id: 'casa', n: 1, guide: GUIDE },
    ])
  })

  it('reads back only a file of its own shape', () => {
    const good = { format: BRANDS_FORMAT, tables: { ...emptyTables(), brands: [{ id: 'a' }] } }
    expect(() => parseBrands(JSON.stringify(good))).not.toThrow()
    expect(() => parseBrands(JSON.stringify({ ...good, format: 'other' }))).toThrow(/not brandbase/)
    expect(() =>
      parseBrands(JSON.stringify({ format: BRANDS_FORMAT, tables: emptyTables() })),
    ).toThrow(/no brand/)
    const extra = { ...good, tables: { ...good.tables, brands: [{ id: 'a', tokens: 'x' }] } }
    expect(() => parseBrands(JSON.stringify(extra))).toThrow(/brands\.tokens/)
  })

  it('is sealed and opened by users-crypt.sh, and the sealed file holds none of its words', async () => {
    const data = await exported()
    const tmp = mkdtempSync(path.join(tmpdir(), 'brands-'))
    const plain = JSON.stringify(data)
    writeFileSync(path.join(tmp, 'brands.json'), plain)
    const run = (mode: string, from: string, to: string, kind = 'brands') =>
      execFileSync('bash', [path.join(dir, 'demo/users-crypt.sh'), mode, from, to, kind], {
        env: { PATH: process.env.PATH, STAGING_DB_PASSWORD: 'db-password-1' },
        stdio: 'pipe',
      })
    run('encrypt', path.join(tmp, 'brands.json'), path.join(tmp, 'brands.enc'))
    const sealed = readFileSync(path.join(tmp, 'brands.enc'))
    expect(sealed.subarray(0, 8).toString()).toBe('Salted__')
    for (const word of ['Casa Vostra', 'Raffles City', 'raffles@casa.example', 'Real Person']) {
      expect(sealed.toString('latin1')).not.toContain(word)
    }
    run('decrypt', path.join(tmp, 'brands.enc'), path.join(tmp, 'back.json'))
    expect(parseBrands(readFileSync(path.join(tmp, 'back.json'), 'utf8'))).toEqual(data)

    // Each export has its own keys: a users file renamed as the brands file fails its tag.
    writeFileSync(path.join(tmp, 'users.txt'), 'a:b@x.example:C\n')
    run('encrypt', path.join(tmp, 'users.txt'), path.join(tmp, 'swap.enc'), 'users')
    let stderr = ''
    try {
      run('decrypt', path.join(tmp, 'swap.enc'), path.join(tmp, 'swap.json'))
    } catch (e) {
      stderr = String((e as { stderr?: Buffer }).stderr)
    }
    expect(stderr).toMatch(/tag does not match/)
    expect(existsSync(path.join(tmp, 'swap.json'))).toBe(false)
    expect(() =>
      run('encrypt', path.join(tmp, 'users.txt'), path.join(tmp, 'x.enc'), 'other'),
    ).toThrow()
  })
})

function emptyTables() {
  return Object.fromEntries(Object.keys(EXPORTED).map((t) => [t, []]))
}

describe('the staging seed with production’s brands', () => {
  async function seeded() {
    const brands = await exported()
    const db = await staged()
    // The demo's seed first, as a staging core that has run before holds it.
    await seedStaging(db, options())
    return { db, brands }
  }

  it('shows production’s brands only, with their kits, guides, versions and places', async () => {
    const { db, brands } = await seeded()
    const out = await seedStaging(db, options(brands))
    expect(out.brands).toMatchObject({ removed: 2, fromRepo: 1, skippedPlaces: 2, takenOver: 1 })

    expect(await db.query('select id, org_id, linked from brandbase.brands order by id')).toEqual([
      { id: 'casa', org_id: 'co-a', linked: [] },
      { id: 'osteria', org_id: 'co-a', linked: [] },
      // A demo brand production also has is written afresh: production's company, no live link.
      { id: 'temper', org_id: 'co-b', linked: [] },
    ])
    // ...and none of its demo rows stays under the real brand.
    for (const table of [
      'posts',
      'ideas',
      'shoots',
      'comments',
      'connections',
      'influencer_engagements',
    ]) {
      expect(await db.query(`select 1 from brandbase.${table} where brand_id = 'temper'`)).toEqual(
        [],
      )
    }
    expect(await db.query(`select 1 from brandbase.influencer_engagements`)).toEqual([])
    // The removed demo brands' data went with them.
    for (const table of ['brand_kits', 'accounts', 'reviews']) {
      expect(
        await db.query(
          `select 1 from brandbase.${table} where brand_id in ('casa-vostra', 'carlitos')`,
        ),
      ).toEqual([])
    }
    expect(await db.query(`select 1 from brandbase.posts`)).toEqual([])

    const kits = await db.query<{ brand_id: string; review_guide: unknown; logos: unknown }>(
      'select brand_id, org_id, review_guide, logos from brandbase.brand_kits order by brand_id',
    )
    expect(kits).toEqual([
      { brand_id: 'casa', org_id: 'co-a', review_guide: GUIDE, logos: [LOGO] },
      // No kit in production: a blank one, and no guide in the repository either.
      { brand_id: 'osteria', org_id: 'co-a', review_guide: null, logos: [] },
      // No guide in production: the repository's copy of the Google Doc.
      { brand_id: 'temper', org_id: 'co-b', review_guide: REVIEW_GUIDES.temper, logos: [] },
    ])
    expect(
      await db.query('select brand_id, n, by from brandbase.review_guide_versions order by 1'),
    ).toEqual([
      { brand_id: 'casa', n: 1, by: 'Brand Autoreply Templates' },
      { brand_id: 'temper', n: 1, by: 'Brand Autoreply Templates' },
    ])
    // The voice's versions are production's: temper's demo version went.
    expect(
      await db.query('select brand_id, n from brandbase.voice_versions order by 1, 2'),
    ).toEqual([
      { brand_id: 'casa', n: 1 },
      { brand_id: 'casa', n: 2 },
    ])
    // Each person staging has keeps their production places; the ledger person is in each.
    expect(
      await db.query(
        `select user_id, org_id, role from brandbase.org_members where org_id <> 'demo' order by 2, 1`,
      ),
    ).toEqual([
      { user_id: 'both', org_id: 'co-a', role: 'member' },
      { user_id: 'member', org_id: 'co-a', role: 'member' },
      { user_id: REVIEWS_PERSON, org_id: 'co-a', role: 'member' },
      { user_id: 'both', org_id: 'co-b', role: 'admin' },
      { user_id: REVIEWS_PERSON, org_id: 'co-b', role: 'member' },
    ])
  })

  it('links every brand to a staging-only Google account with no tokens, named for an outlet', async () => {
    const { db, brands } = await seeded()
    await seedStaging(db, options(brands))
    const accounts = await db.query<{
      brand_id: string
      tokens: string
      connected_by: string
      details: { locations: { id: string; title: string }[] }
    }>(`select brand_id, tokens, connected_by, details from brandbase.accounts order by brand_id`)
    expect(accounts.map((a) => a.brand_id)).toEqual(['casa', 'osteria', 'temper'])
    for (const a of accounts) {
      expect(a.tokens).toBe(NO_TOKENS)
      expect(a.connected_by).toBe('staging-seed')
    }
    const [casa] = accounts[0]!.details.locations
    // Production's reviews stay on production's location, under an outlet's name.
    expect(accounts[0]!.details.locations).toEqual([
      { account: '0', id: '4242', title: 'Casa Vostra Raffles City (staging)' },
    ])
    expect(emailFor(guideOf(GUIDE)!, casa!.id, casa!.title)).toBe('raffles@casa.example')
    expect(accounts[1]!.details.locations.map((l) => l.title)).toEqual(['Osteria (staging)'])

    // casa holds its real reviews and their draft only; the others hold demo reviews.
    const reviews = await db.query<{ brand_id: string; n: number; located: number }>(
      `select r.brand_id, count(*)::int as n,
         count(*) filter (where a.details -> 'locations' @> jsonb_build_array(jsonb_build_object('id', r.location)))::int as located
       from brandbase.reviews r join brandbase.accounts a on a.brand_id = r.brand_id
       group by r.brand_id order by r.brand_id`,
    )
    expect(reviews[0]).toEqual({ brand_id: 'casa', n: 2, located: 2 })
    expect(reviews[2]).toEqual({
      brand_id: 'temper',
      n: REVIEWS_BY_BRAND.temper.length,
      located: REVIEWS_BY_BRAND.temper.length,
    })
    // osteria's demo reviews name no demo brand.
    expect(reviews[1]!.n).toBeGreaterThan(0)
    expect(reviews[1]!.located).toBe(reviews[1]!.n)
    const named = await db.query(
      `select 1 from brandbase.reviews where brand_id = 'osteria'
         and (text ilike '%casa vostra%' or text ilike '%temper%' or text ilike '%carlitos%'
              or reply_text is not null)`,
    )
    expect(named).toEqual([])
    expect(await db.query(`select review_id, n, template from brandbase.review_drafts`)).toEqual([
      { review_id: 'g-r1', n: 1, template: 'food' },
    ])
  })

  it('runs again with no change', async () => {
    const { db, brands } = await seeded()
    await seedStaging(db, options(brands))
    const again = await seedStaging(db, options(brands))
    expect(again).toMatchObject({ accounts: 0, reviews: 0, removed: 0 })
    expect(again.brands).toMatchObject({ removed: 0 })
    expect(Object.values(again.brands!.changed).every((n) => n === 0)).toBe(true)
    // A later seed with no brands file (a new person) leaves production's brands as they are.
    const before = await db.query('select * from brandbase.accounts order by brand_id')
    expect(await seedStaging(db, options())).toMatchObject({ accounts: 0, reviews: 0 })
    expect(await db.query('select * from brandbase.accounts order by brand_id')).toEqual(before)
  })
})

describe('a failed script', () => {
  it('prints a database error’s code, table and constraint only, never the row', async () => {
    const db = await production()
    const err = await db
      .query(
        `insert into brandbase.reviews (brand_id, review_id, location, stars, author, text, created_at, updated_at)
         values ('casa', 'g-r9', '4242', 9, 'Secret Author', 'Secret words', now(), now())`,
      )
      .then(() => null)
      .catch((e: unknown) => e)
    expect(err).not.toBeNull()
    // The raw error does carry the row: that is what must not reach the public log.
    expect(JSON.stringify(err, Object.getOwnPropertyNames(err))).toContain('Secret Author')
    const line = safeError(err)
    expect(line).toMatch(/^failed \(code=23514 table=reviews constraint=\S+\)$/)
    for (const word of ['Secret', 'casa', 'g-r9', '4242']) expect(line).not.toContain(word)
  })

  it('prints its own plain message, and a fixed line for anything else', () => {
    expect(safeError(new Error('set DATABASE_URL'))).toBe('failed: set DATABASE_URL')
    expect(safeError(new SyntaxError('Unexpected token s in "secret"'))).toBe(
      'failed (no detail is printed)',
    )
    expect(() => parseBrands('{"secret": ')).toThrow(/^the brands file is not JSON$/)
  })
})

describe('the staging location and the repository’s guides', () => {
  it('names the location for an outlet with no location, or takes the one an outlet is tied to', () => {
    const tied = { emails: [{ label: 'JEM', email: 'jem@x.example', location: '777' }] }
    expect(stagingLocations({ name: 'Casa', position: 0 }, tied, [])).toEqual([
      { account: '0', id: '777', title: 'Casa JEM (staging)' },
    ])
    expect(stagingLocations({ name: 'Casa', position: 0 }, null, [])).toEqual([
      { account: '0', id: locationIdOf(0), title: 'Casa (staging)' },
    ])
    // An outlet whose name the brand's name holds already is not said twice.
    const own = { emails: [{ label: 'Casa', email: 'c@x.example', location: null }] }
    expect(stagingLocations({ name: 'Casa', position: 0 }, own, []).map((l) => l.title)).toEqual([
      'Casa (staging)',
    ])
  })

  it('gives a brand one location per outlet, the first on the id it had, and each real location', () => {
    const outlets = {
      emails: [
        { label: 'Raffles City', email: 'r@x.example', location: null },
        { label: 'JEM', email: 'j@x.example', location: null },
      ],
    }
    const made = stagingLocations({ name: 'Casa', position: 2 }, outlets, [])
    expect(made).toEqual([
      { account: '0', id: locationIdOf(2), title: 'Casa Raffles City (staging)' },
      {
        account: '0',
        id: String(BigInt(locationIdOf(2)) + 1_000_000_000n),
        title: 'Casa JEM (staging)',
      },
    ])
    // Production's locations, each once, each with the next outlet's name, then the brand's own.
    expect(
      stagingLocations({ name: 'Casa', position: 2 }, outlets, ['11', '12', '11', '13']).map(
        (l) => [l.id, l.title],
      ),
    ).toEqual([
      ['11', 'Casa Raffles City (staging)'],
      ['12', 'Casa JEM (staging)'],
      ['13', 'Casa (staging)'],
    ])
  })

  it('finds a brand’s guide in the repository by its id, else by its name', () => {
    expect(repoGuideFor({ id: 'petra', name: 'x' }, REVIEW_GUIDES)).toBe(REVIEW_GUIDES.petra)
    expect(repoGuideFor({ id: 'cv', name: 'Casa Vostra' }, REVIEW_GUIDES)).toBe(
      REVIEW_GUIDES['casa-vostra'],
    )
    expect(repoGuideFor({ id: 'x', name: 'Nobody' }, REVIEW_GUIDES)).toBeNull()
  })
})
