import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { loadEnv } from '../../packages/core/src/env'
import { readPack } from '../../packages/core/src/pack'
import { freshDb, goLive, person } from '../../packages/core/src/testing'
import { REVIEW_GUIDES } from '../../packages/web-next/src/data/review-guides'
import { REVIEWS_BY_BRAND } from '../../packages/web-next/src/data/reviews'
import {
  locationIdOf,
  parseMembers,
  passesRowRules,
  productionPeople,
  refuseProduction,
  REVIEWS_PERSON,
  seedStaging,
} from './demo/staging-seed'

const content = readPack(path.dirname(fileURLToPath(import.meta.url)))
const A = '11111111-2222-3333-4444-555555555555'
const B = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'

describe('SEED_MEMBERS', () => {
  it('reads uuid:email[:name] entries by line or comma, once each', () => {
    expect(parseMembers(`${A}:a@x.com:Ann Lee\n${B}:b@x.com, ${A}:a@x.com`)).toEqual({
      members: [
        { id: A, email: 'a@x.com', name: 'Ann Lee' },
        { id: B, email: 'b@x.com', name: '' },
      ],
      skipped: 0,
    })
    expect(parseMembers('')).toEqual({ members: [], skipped: 0 })
  })

  it('skips a bad entry and counts it, keeping the good ones', () => {
    expect(parseMembers(`${A}:a@x.com\nnot-a-uuid:secret@x.com\n${B}:no-at-sign`)).toEqual({
      members: [{ id: A, email: 'a@x.com', name: '' }],
      skipped: 2,
    })
  })
})

describe('the staging seed’s guards', () => {
  it("refuses production's project and environment", () => {
    expect(() =>
      refuseProduction('postgres://postgres.qcxikcauwonrbftqiitp:x@pooler/postgres', 'staging'),
    ).toThrow(/refuses production's database/)
    expect(() => refuseProduction('postgres://x@db.otherref/postgres', 'production')).toThrow(
      /refuses production/,
    )
    expect(() =>
      refuseProduction('postgres://x@db.QCXIKCAUWONRBFTQIITP.supabase.co/postgres', 'staging'),
    ).toThrow(/refuses production's database/)
    expect(() => refuseProduction('postgres://x@db.otherref/postgres', 'Production')).toThrow(
      /refuses production/,
    )
    expect(() => refuseProduction('postgres://x@db.otherref/postgres', 'staging')).not.toThrow()
  })

  it('knows a login that passes the row rules from one that does not', async () => {
    const db = await freshDb()
    expect(await passesRowRules(db)).toBe(true)
    await db.transaction(async (tx) => {
      await tx.exec('set local role pack_runtime')
      expect(await passesRowRules(tx)).toBe(false)
    })
  })
})

/** A database as `seed.ts` leaves it: the demo company and its three brands, the pack live. */
async function staged() {
  const db = await freshDb()
  await goLive(db, content, 'staging')
  await db.exec(`
    insert into brandbase.organizations (id, name) values ('demo', 'Demo');
    insert into brandbase.brands (id, name, handle, linked, position, org_id) values
      ('casa-vostra', 'Casa Vostra', '@casavostra', '{ig}', 0, 'demo'),
      ('temper', 'Temper', '@temper', '{ig}', 1, 'demo'),
      ('carlitos', 'Carlitos', '@carlitos', '{ig}', 2, 'demo');`)
  return db
}

describe('the staging seed', () => {
  const options = {
    environment: 'staging',
    reviewsByBrand: REVIEWS_BY_BRAND,
    members: [{ id: A, email: 'a@x.com', name: 'Ann' }],
    role: 'member' as const,
    reviewsAs: REVIEWS_PERSON,
    now: new Date('2026-12-05T00:00:00Z'),
  }
  const total = Object.values(REVIEWS_BY_BRAND).flat().length

  it('links each brand to its own location, adds its reviews and its people, and runs again with no change', async () => {
    const db = await staged()
    const once = { members: 1, conflicts: 0, removed: 0 }
    expect(await seedStaging(db, options)).toEqual({ accounts: 3, reviews: total, ...once })
    expect(await seedStaging(db, options)).toEqual({ accounts: 0, reviews: 0, ...once })

    // Every review is on its brand's linked location, as the rule review.linked asks.
    const [linked] = await db.query<{ n: number }>(
      `select count(*)::int as n from brandbase.reviews r join brandbase.accounts a
         on a.brand_id = r.brand_id and a.platform = 'google'
         and a.details -> 'locations' @> jsonb_build_array(jsonb_build_object('id', r.location))`,
    )
    expect(linked!.n).toBe(total)
    const [casa] = await db.query<{ details: unknown }>(
      `select details from brandbase.accounts where brand_id = 'casa-vostra'`,
    )
    expect(casa!.details).toEqual({
      locations: [{ account: '0', id: locationIdOf(0), title: 'Casa Vostra (staging)' }],
    })
    // A posted review keeps its reply.
    const posted = await db.query(`select 1 from brandbase.reviews where reply_text is not null`)
    expect(posted.length).toBe(
      Object.values(REVIEWS_BY_BRAND)
        .flat()
        .filter((r) => r.reply).length,
    )

    // The person and the drafts' ledger person: principal, every move, account, company.
    for (const [id, role] of [
      [A, 'member'],
      [REVIEWS_PERSON, 'member'],
    ]) {
      const [l] = await db.query<{ ops: string[] }>(
        `select ops from packs.loadouts where principal = $1 and pack = 'brandbase'`,
        [id],
      )
      expect(l!.ops.length).toBe(Object.keys(content.ops).length)
      expect(
        await db.query(`select role from brandbase.org_members where user_id = $1`, [id]),
      ).toEqual([{ role }])
    }
  })

  it('links one location per outlet of a brand’s guide, and spreads the demo reviews over them', async () => {
    const db = await staged()
    await db.query(
      `insert into brandbase.brand_kits (brand_id, org_id, voice, colours, logo, review_guide)
       values ('casa-vostra', 'demo', '{}', '[]', '{}', $1::jsonb)`,
      [JSON.stringify(REVIEW_GUIDES['casa-vostra'])],
    )
    await seedStaging(db, options)
    const [casa] = await db.query<{ details: { locations: { id: string; title: string }[] } }>(
      `select details from brandbase.accounts where brand_id = 'casa-vostra'`,
    )
    expect(casa!.details.locations.map((l) => l.title)).toEqual([
      'Casa Vostra Raffles City (staging)',
      'Casa Vostra Tampines Mall (staging)',
      'Casa Vostra JEM (staging)',
      'Casa Vostra Wisma Atria (staging)',
    ])
    // The first outlet keeps the id the brand had with one location, so its reviews stay put.
    expect(casa!.details.locations[0]!.id).toBe(locationIdOf(0))
    // Every outlet holds reviews, and every review is on one of the brand's locations.
    const per = await db.query<{ location: string; n: number }>(
      `select location, count(*)::int as n from brandbase.reviews where brand_id = 'casa-vostra'
       group by location order by location`,
    )
    expect(per.map((p) => p.location).sort()).toEqual(
      casa!.details.locations.map((l) => l.id).sort(),
    )
    expect(per.reduce((n, p) => n + p.n, 0)).toBe(REVIEWS_BY_BRAND['casa-vostra']!.length)
    expect(await seedStaging(db, options)).toMatchObject({ accounts: 0, reviews: 0 })
  })

  it('removes a member the list no longer names, and keeps the ledger person', async () => {
    const db = await staged()
    await seedStaging(db, {
      ...options,
      members: [
        { id: A, email: 'a@x.com', name: '' },
        { id: B, email: 'b@x.com', name: '' },
      ],
    })
    expect(await seedStaging(db, options)).toMatchObject({ members: 1, removed: 1 })
    expect(await db.query(`select user_id from brandbase.org_members order by user_id`)).toEqual([
      { user_id: A },
      { user_id: REVIEWS_PERSON },
    ])
    const [b] = await db.query<{ ops: string[] }>(
      `select ops from packs.loadouts where principal = $1`,
      [B],
    )
    expect(b!.ops).toEqual([])
    // An empty list removes no one.
    expect(await seedStaging(db, { ...options, members: [] })).toMatchObject({ removed: 0 })
    expect((await db.query(`select 1 from brandbase.org_members`)).length).toBe(2)
  })

  it('skips a person whose email another account holds, and says so', async () => {
    const db = await staged()
    await seedStaging(db, options)
    const out = await seedStaging(db, {
      ...options,
      members: [...options.members, { id: B, email: 'a@x.com', name: 'Twin' }],
    })
    expect(out).toMatchObject({ members: 1, conflicts: 1 })
    expect(await db.query(`select 1 from packs.principals where id = $1`, [B])).toEqual([])
  })

  it('refuses a database with no live version or no demo company', async () => {
    const db = await staged()
    await expect(seedStaging(db, { ...options, environment: 'production' })).rejects.toThrow(
      /no live version in production/,
    )
    await db.exec(`delete from brandbase.brands; delete from brandbase.organizations`)
    await expect(seedStaging(db, options)).rejects.toThrow(/no company demo/)
  })
})

describe('the sealed export (users-crypt.sh)', () => {
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'demo/users-crypt.sh')
  const run = (mode: string, from: string, to: string, password = 'db-password-1') =>
    execFileSync('bash', [script, mode, from, to, 'users'], {
      env: { PATH: process.env.PATH, STAGING_DB_PASSWORD: password },
      stdio: 'pipe',
    })
  const plain = `${A}:ann.lee@example.com:Ann Lee\n${B}:bo@example.com:Bo\n`

  it('uploads no plain text: the sealed file is openssl’s, and holds no id, email or name', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'users-'))
    writeFileSync(path.join(dir, 'users.txt'), plain)
    run('encrypt', path.join(dir, 'users.txt'), path.join(dir, 'users.enc'))
    const sealed = readFileSync(path.join(dir, 'users.enc'))
    expect(sealed.subarray(0, 8).toString()).toBe('Salted__')
    const text = sealed.toString('latin1')
    for (const word of [A, 'ann.lee@example.com', 'Ann Lee', 'bo@example.com']) {
      expect(text).not.toContain(word)
    }
    expect(() => JSON.parse(text)).toThrow()
    run('decrypt', path.join(dir, 'users.enc'), path.join(dir, 'back.txt'))
    expect(readFileSync(path.join(dir, 'back.txt'), 'utf8')).toBe(plain)
  })

  it('opens with the same password only, and reads no plain file as sealed', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'users-'))
    writeFileSync(path.join(dir, 'users.txt'), plain)
    run('encrypt', path.join(dir, 'users.txt'), path.join(dir, 'users.enc'))
    expect(() =>
      run('decrypt', path.join(dir, 'users.enc'), path.join(dir, 'x.txt'), 'another'),
    ).toThrow()
    expect(existsSync(path.join(dir, 'x.txt'))).toBe(false)
    expect(() => run('decrypt', path.join(dir, 'users.txt'), path.join(dir, 'y.txt'))).toThrow()
  })

  it('checks the HMAC tag before it decrypts: a changed byte, a wrong password or no tag stop it', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'users-'))
    const sealedPath = path.join(dir, 'users.enc')
    writeFileSync(path.join(dir, 'users.txt'), plain)
    run('encrypt', path.join(dir, 'users.txt'), sealedPath)
    expect(readFileSync(`${sealedPath}.tag`, 'utf8')).toMatch(/^[0-9a-f]{64}$/)
    const stderrOf = (fn: () => unknown) => {
      try {
        fn()
      } catch (e) {
        return String((e as { stderr?: Buffer }).stderr)
      }
      throw new Error('it did not fail')
    }
    // A wrong password fails at the tag, before openssl reads anything.
    expect(stderrOf(() => run('decrypt', sealedPath, path.join(dir, 'a.txt'), 'another'))).toMatch(
      /tag does not match/,
    )
    // One changed byte past the header.
    const bytes = readFileSync(sealedPath)
    bytes.writeUInt8(bytes.readUInt8(bytes.length - 1) ^ 1, bytes.length - 1)
    writeFileSync(path.join(dir, 'changed.enc'), bytes)
    writeFileSync(path.join(dir, 'changed.enc.tag'), readFileSync(`${sealedPath}.tag`))
    expect(
      stderrOf(() => run('decrypt', path.join(dir, 'changed.enc'), path.join(dir, 'b.txt'))),
    ).toMatch(/tag does not match/)
    // No tag beside the file.
    writeFileSync(path.join(dir, 'bare.enc'), readFileSync(sealedPath))
    expect(
      stderrOf(() => run('decrypt', path.join(dir, 'bare.enc'), path.join(dir, 'c.txt'))),
    ).toMatch(/no tag/)
    for (const out of ['a.txt', 'b.txt', 'c.txt'])
      expect(existsSync(path.join(dir, out))).toBe(false)
  })
})

describe('export-users', () => {
  it('reads each active person’s own account past the row rules, and keeps nothing', async () => {
    const db = await freshDb()
    await goLive(db, content)
    await db.exec(content.fixture)
    for (const id of ['member', 'both', 'gone', 'stranger']) await person(db, id, content)
    await db.exec(`update brandbase.users set name = 'Mem, Ber' where id = 'member'`)
    const calls = await db.query('select * from claims.calls')
    const out = await productionPeople(db)
    // owner (goLive's) and both have accounts; member's comma goes; gone is deactivated;
    // stranger has no account.
    // Every read ran as the runtime role, under the row rules.
    expect(out).toEqual({
      roles: ['pack_runtime'],
      principals: 5,
      lines: [
        'both:both@example.com:',
        'member:member@example.com:Mem Ber',
        'owner:owner@example.com:',
      ],
    })
    expect(await db.query('select * from claims.calls')).toEqual(calls)
  })
})

describe('fly.staging.toml', () => {
  const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
  // The [env] table's `NAME = "value"` lines, as Fly hands them to the server.
  const toml = readFileSync(path.join(repo, 'fly.staging.toml'), 'utf8')
  const start = toml.indexOf('\n[env]')
  const block = toml.slice(start, toml.indexOf('\n[', start + 1))
  const env = Object.fromEntries(
    [...block.matchAll(/^\s*([A-Z_]+)\s*=\s*"([^"]*)"\s*$/gm)].map((m) => [m[1]!, m[2]!]),
  )

  it('lets both staging web addresses call the core, as the server reads the list', () => {
    const read = loadEnv({
      ...env,
      DATABASE_URL: 'postgres://core_server@db.example.supabase.co:5432/postgres',
      FILES_SECRET: 'x'.repeat(32),
      AGENT_SECRET: 'y'.repeat(32),
    })
    expect(read.corsOrigins).toEqual([
      'https://staging.brandbase.missionsystems.ai',
      'https://brandbase-staging.vercel.app',
    ])
  })

  it("sends files to the staging branch's Storage, never production's", () => {
    expect(env.FILES_PROVIDER).toBe('supabase')
    expect(env.SUPABASE_URL).toBe('https://xndgmqtyektqvnaxfpky.supabase.co')
    expect(env.SUPABASE_URL!.toLowerCase()).not.toContain('qcxikcauwonrbftqiitp')
    // Sign-in alone stays on production's project.
    expect(env.SUPABASE_JWKS_URL).toContain('qcxikcauwonrbftqiitp')
  })
})
