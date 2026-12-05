import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { readPack } from '../../packages/core/src/pack'
import { freshDb, goLive, person } from '../../packages/core/src/testing'
import { REVIEWS_BY_BRAND } from '../../packages/web-next/src/data/reviews'
import {
  locationIdOf,
  parseMembers,
  productionPeople,
  REVIEWS_PERSON,
  seedStaging,
} from './demo/staging-seed'

const content = readPack(path.dirname(fileURLToPath(import.meta.url)))
const A = '11111111-2222-3333-4444-555555555555'
const B = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee'

describe('SEED_MEMBERS', () => {
  it('reads uuid:email[:name] entries by line or comma, once each', () => {
    expect(parseMembers(`${A}:a@x.com:Ann Lee\n${B}:b@x.com, ${A}:a@x.com`)).toEqual([
      { id: A, email: 'a@x.com', name: 'Ann Lee' },
      { id: B, email: 'b@x.com', name: '' },
    ])
    expect(parseMembers('')).toEqual([])
  })

  it('names a bad entry by its place, never its words', () => {
    expect(() => parseMembers(`${A}:a@x.com\nnot-a-uuid:secret@x.com`)).toThrow(
      'SEED_MEMBERS: entry 2 is not uuid:email[:name]',
    )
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
    role: 'owner' as const,
    reviewsAs: REVIEWS_PERSON,
    now: new Date('2026-12-05T00:00:00Z'),
  }
  const total = Object.values(REVIEWS_BY_BRAND).flat().length

  it('links each brand to its own location, adds its reviews and its people, and runs again with no change', async () => {
    const db = await staged()
    expect(await seedStaging(db, options)).toEqual({ accounts: 3, reviews: total, members: 1 })
    expect(await seedStaging(db, options)).toEqual({ accounts: 0, reviews: 0, members: 1 })

    // Every review is on its brand's linked location, as the rule review.linked asks.
    const [linked] = await db.query<{ n: number }>(
      `select count(*)::int as n from brandbase.reviews r join brandbase.accounts a
         on a.brand_id = r.brand_id and a.platform = 'google'
         and a.details -> 'location' ->> 'id' = r.location`,
    )
    expect(linked!.n).toBe(total)
    const [casa] = await db.query<{ details: unknown }>(
      `select details from brandbase.accounts where brand_id = 'casa-vostra'`,
    )
    expect(casa!.details).toEqual({
      location: { account: '0', id: locationIdOf(0), title: 'Casa Vostra (staging)' },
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
      [A, 'owner'],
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

  it('refuses a database with no live version or no demo company', async () => {
    const db = await staged()
    await expect(seedStaging(db, { ...options, environment: 'production' })).rejects.toThrow(
      /no live version in production/,
    )
    await db.exec(`delete from brandbase.brands; delete from brandbase.organizations`)
    await expect(seedStaging(db, options)).rejects.toThrow(/no company demo/)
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
    expect(out).toEqual({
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
