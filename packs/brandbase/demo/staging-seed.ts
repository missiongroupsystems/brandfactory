/**
 * What the staging core holds beside the demo's data (`seed.ts`): a Google account per demo brand
 * with made-up locations (one per outlet), the demo's Google reviews spread over those locations,
 * the people who sign in (copied from production's accounts: principal, loadout, user and company
 * member), and the
 * person the AI drafts' spend ledger runs as (`REVIEWS_AS`). Each step is idempotent: a second run
 * adds only what is missing and changes nothing already there. `staging.ts` runs it. With
 * production's brands (`brands`, from `export-brands`), the demo's brands production does not have
 * go, and the Google accounts and demo reviews go to production's brands (`staging-brands.ts`).
 *
 * Nothing here talks to Google: the server runs with `REVIEWS_DEMO=on` (packages/connect), which
 * refuses Post reply and runs no reviews job. The account's tokens are no tokens.
 */
import { principalClaimsSql } from '../../../packages/core/src/claims'
import { type Conn, type Db } from '../../../packages/core/src/db'
import { addPrincipal, liveVersion, setLoadout } from '../../../packages/core/src/registry'
import { SYSTEM_PERSON } from './system-setup'
import type { Review } from '../../../packages/web-next/src/data/reviews'
import {
  type BrandsExport,
  importBrands,
  locationIdOf,
  seedBrandAccounts,
  stagingLocations,
  upsertStagingAccount,
} from './staging-brands'

export { locationIdOf }

/** The company `seed.ts` puts every demo brand in. */
export const DEMO_ORG = 'demo'
/** The principal of the drafts' spend ledger, when `REVIEWS_AS` names no other. */
export const REVIEWS_PERSON = 'staging-reviews'

export interface Member {
  id: string
  email: string
  name: string
}

export type Role = 'owner' | 'admin' | 'member'

/** Production's Supabase project. Staging never seeds a database whose address names it. */
export const PRODUCTION_REF = 'qcxikcauwonrbftqiitp'

/**
 * Stops a seed (the staging seed, and the demo seed under it) on production's database, by its
 * project ref in any case, or on the production environment.
 */
export function refuseProduction(url: string, environment: string) {
  if (url.toLowerCase().includes(PRODUCTION_REF))
    throw new Error("the seed refuses production's database")
  if (environment.toLowerCase() === 'production') throw new Error('the seed refuses production')
}

/**
 * The seed writes past the row rules, as a migration does: its login must be a superuser or hold
 * BYPASSRLS, or each insert would meet the walls one by one. Checked before anything is written.
 */
export async function passesRowRules(db: Conn) {
  const [me] = await db.query<{ ok: boolean }>(
    'select (rolsuper or rolbypassrls) as ok from pg_roles where rolname = current_user',
  )
  return me?.ok === true
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@:,]+@[^\s@:,]+\.[^\s@:,]+$/

/**
 * `SEED_MEMBERS`: entries `uuid:email[:name]`, one per line or comma-separated. The uuid is the
 * person's Supabase user id. A bad entry is skipped and counted, never printed.
 */
export function parseMembers(text: string): { members: Member[]; skipped: number } {
  const entries = text
    .split(/[\n,]/)
    .map((e) => e.trim())
    .filter(Boolean)
  const members: Member[] = []
  const seen = new Set<string>()
  let skipped = 0
  for (const entry of entries) {
    const [id = '', email = '', ...rest] = entry.split(':')
    if (!UUID.test(id) || !EMAIL.test(email)) {
      skipped++
      continue
    }
    const key = id.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    members.push({ id: key, email, name: rest.join(':').trim() })
  }
  return { members, skipped }
}

/**
 * One fake Google account per demo brand that has reviews, linked to its own locations, one per
 * outlet of the brand's guide for review replies when it has outlets (`stagingLocations`), so each
 * reply's contact email is its outlet's. Its tokens are no tokens. `only`: the brands to
 * link; the others keep their place, so each keeps its location id.
 */
export async function seedAccounts(db: Conn, brandIds: string[], only?: Set<string>) {
  let added = 0
  for (const [position, brand] of brandIds.entries()) {
    if (only && !only.has(brand)) continue
    const [row] = await db.query<{ name: string; review_guide: unknown }>(
      `select b.name, k.review_guide from brandbase.brands b
       left join brandbase.brand_kits k on k.brand_id = b.id where b.id = $1`,
      [brand],
    )
    if (!row) continue
    const locations = stagingLocations({ name: row.name, position }, row.review_guide, [])
    added += await upsertStagingAccount(db, brand, locations)
  }
  return added
}

/**
 * The demo's reviews as rows for each brand's linked locations, spread over them in turn, so every
 * outlet has reviews; ages counted back from `now`. A posted review keeps its reply, as Google
 * approved it. Drafts are left out: the model writes them. A demo review already there moves to
 * its location when that changed.
 */
export async function seedReviews(db: Conn, reviewsByBrand: Record<string, Review[]>, now: Date) {
  let added = 0
  for (const [brand, reviews] of Object.entries(reviewsByBrand)) {
    const linked = await db.query<{ id: string }>(
      `select l ->> 'id' as id from brandbase.accounts a,
         jsonb_array_elements(coalesce(a.details -> 'locations', '[]')) with ordinality as x (l, n)
       where a.brand_id = $1 and a.platform = 'google' order by x.n`,
      [brand],
    )
    if (linked.length === 0) continue
    const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
    for (const [i, r] of reviews.entries()) {
      const rows = await db.query(
        `insert into brandbase.reviews
           (brand_id, review_id, location, stars, author, text, created_at, updated_at,
            reply_text, reply_at, reply_state)
         values ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10)
         on conflict (brand_id, review_id) do update set location = excluded.location
           where brandbase.reviews.location <> excluded.location
         returning review_id`,
        [
          brand,
          r.id,
          linked[i % linked.length]!.id,
          r.stars,
          r.author,
          r.text,
          ago(r.minutes),
          r.reply?.text ?? null,
          r.reply ? ago(r.reply.minutes) : null,
          r.reply ? 'APPROVED' : null,
        ],
      )
      added += rows.length
    }
  }
  return added
}

/**
 * A person who may sign in: a principal with every move of the live version, an account and a
 * place in the demo company. An existing account keeps its email and name; an existing member
 * keeps their role. Another account that holds the email (emails are unique) stops this person,
 * who is added nowhere: `false`.
 */
export async function seedPerson(db: Conn, person: Member, ops: string[], role: Role) {
  const taken = await db.query('select 1 from brandbase.users where email = $1 and id <> $2', [
    person.email,
    person.id,
  ])
  if (taken.length > 0) return false
  await addPrincipal(db, person.id)
  await setLoadout(db, person.id, 'brandbase', ops)
  await db.query(
    `insert into brandbase.users (id, email, name) values ($1, $2, $3) on conflict do nothing`,
    [person.id, person.email, person.name],
  )
  await db.query(
    `insert into brandbase.org_members (user_id, org_id, role) values ($1, $2, $3)
     on conflict do nothing`,
    [person.id, DEMO_ORG, role],
  )
  return true
}

/**
 * The demo company's members who are not in `keep` lose their place and every move: someone
 * production no longer lists cannot sign in to staging. Their account and principal stay, so what
 * they wrote keeps its author.
 */
export async function pruneMembers(db: Conn, keep: string[]) {
  const gone = await db.query<{ user_id: string }>(
    `delete from brandbase.org_members where org_id = $1 and not (user_id = any($2::text[]))
     returning user_id`,
    [DEMO_ORG, keep],
  )
  for (const { user_id } of gone) await setLoadout(db, user_id, 'brandbase', [])
  return gone.length
}

export interface StagingOptions {
  environment: string
  reviewsByBrand: Record<string, Review[]>
  members: Member[]
  role: Role
  /** `REVIEWS_AS` on the server. */
  reviewsAs: string
  now: Date
  /**
   * Production's brands (the `export-brands` task's file, `staging-brands.ts`). With it, staging
   * shows production's brands instead of the demo's.
   */
  brands?: BrandsExport
  /** The repository's copy of the Google Doc's guides, for a production brand with none. */
  repoGuides?: Readonly<Record<string, unknown>>
  /** The demo brands' names: a demo review that names one is not given to another brand. */
  demoNames?: string[]
}

/** Every step, in order. Needs the demo's data (`seed.ts`) and a live version of the pack. */
export async function seedStaging(db: Conn, o: StagingOptions) {
  const live = await liveVersion(db, o.environment, 'brandbase')
  if (!live) throw new Error(`brandbase has no live version in ${o.environment}: release first`)
  const ops = Object.keys(live.content.ops)
  const [org] = await db.query('select 1 from brandbase.organizations where id = $1', [DEMO_ORG])
  if (!org) throw new Error(`no company ${DEMO_ORG}: run seed.ts first`)
  let members = 0
  let conflicts = 0
  for (const m of o.members) {
    if (await seedPerson(db, m, ops, o.role)) members++
    else conflicts++
  }
  // The drafts' ledger reads every demo brand's Google account as this person: a member of the
  // company, who signs in nowhere (no Supabase account has this id).
  await seedPerson(
    db,
    { id: o.reviewsAs, email: `${o.reviewsAs}@staging.invalid`, name: 'Staging AI drafts' },
    ops,
    'member',
  )
  // The list is the whole set of people: anyone else leaves. An empty list (no export, no
  // SEED_MEMBERS) removes no one.
  const removed =
    o.members.length > 0 ? await pruneMembers(db, [...o.members.map((m) => m.id), o.reviewsAs]) : 0
  if (!o.brands) {
    // The demo company's brands only: a later run with no brands file (a new person) leaves a
    // production brand's account and reviews as the brand copy made them.
    const demoBrands = new Set(
      (
        await db.query<{ id: string }>(
          'select id from brandbase.brands where org_id = $1 and id = any($2::text[])',
          [DEMO_ORG, Object.keys(o.reviewsByBrand)],
        )
      ).map((b) => b.id),
    )
    const accounts = await seedAccounts(db, Object.keys(o.reviewsByBrand), demoBrands)
    const reviews = await seedReviews(
      db,
      Object.fromEntries(Object.entries(o.reviewsByBrand).filter(([id]) => demoBrands.has(id))),
      o.now,
    )
    return { accounts, reviews, members, conflicts, removed }
  }
  // Production's brands: written after the people, whose places in the companies they carry.
  const brands = await importBrands(db, o.brands, {
    demoOrg: DEMO_ORG,
    members: o.members.length > 0 ? o.members.map((m) => m.id) : null,
    reviewsAs: o.reviewsAs,
    repoGuides: o.repoGuides ?? {},
    now: o.now,
  })
  const { accounts, demo } = await seedBrandAccounts(
    db,
    o.brands,
    o.reviewsByBrand,
    o.demoNames ?? [],
  )
  const reviews = await seedReviews(db, demo, o.now)
  return { accounts, reviews, members, conflicts, removed, brands }
}

const ROLLBACK = 'export-users: roll back'

/**
 * Production's people who may sign in, as `uuid:email:name` lines (`export-users.ts`). The row
 * rules show a person only their own account, and the login cannot pass them: so each person
 * principal's own row is read as a call reads it, with their claims and the runtime role, in a
 * transaction that is rolled back, so nothing is kept. Agents, principals with no account and
 * deactivated accounts are left out.
 */
export async function productionPeople(db: Db) {
  const people = await db.query<{ id: string }>(
    // BrandBase system is nobody who signs in, and it reaches companies its readers must not.
    'select id from packs.principals where agent_of is null and id <> $1 order by id',
    [SYSTEM_PERSON],
  )
  // The seed's format: no comma or line break may split an entry, and an email holds no colon.
  const clean = (s: string) => s.replace(/[\s,]+/g, ' ').trim()
  const lines: string[] = []
  // The roles each read ran as: pack_runtime only, or the row rules did not hold.
  const roles = new Set<string>()
  for (const { id } of people) {
    let row: { id: string; email: string; name: string; role: string } | undefined
    await db
      .transaction(async (tx) => {
        await tx.exec(`${principalClaimsSql(id, 'brandbase')};\nset local role pack_runtime`)
        const [me] = await tx.query<{ role: string }>('select current_user as role')
        roles.add(me!.role)
        ;[row] = await tx.query<{ id: string; email: string; name: string; role: string }>(
          `select id, email, name, current_user as role from brandbase.users
           where id = brandbase.caller() and deactivated_at is null`,
        )
        throw new Error(ROLLBACK)
      })
      .catch((err: Error) => {
        if (err.message !== ROLLBACK) throw err
      })
    if (row && !row.email.includes(':')) {
      lines.push(`${row.id}:${clean(row.email)}:${clean(row.name)}`)
    }
  }
  if ([...roles].some((r) => r !== 'pack_runtime')) {
    throw new Error('export-users: a read ran past the row rules')
  }
  return { lines, principals: people.length, roles: [...roles] }
}
