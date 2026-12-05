/**
 * What the staging core holds beside the demo's data (`seed.ts`): a Google account per demo brand
 * with a made-up location, the demo's Google reviews for those locations, the people who sign in
 * (copied from production's accounts: principal, loadout, user and company member), and the
 * person the AI drafts' spend ledger runs as (`REVIEWS_AS`). Each step is idempotent: a second run
 * adds only what is missing and changes nothing already there. `staging.ts` runs it.
 *
 * Nothing here talks to Google: the server runs with `REVIEWS_DEMO=on` (packages/connect), which
 * refuses Post reply and runs no reviews job. The account's tokens are no tokens.
 */
import { principalClaimsSql } from '../../../packages/core/src/claims'
import { type Conn, type Db } from '../../../packages/core/src/db'
import { addPrincipal, liveVersion, setLoadout } from '../../../packages/core/src/registry'
import type { Review } from '../../../packages/web-next/src/data/reviews'

/** The company `seed.ts` puts every demo brand in. */
export const DEMO_ORG = 'demo'
/** The principal of the drafts' spend ledger, when `REVIEWS_AS` names no other. */
export const REVIEWS_PERSON = 'staging-reviews'
/** What the seeded Google account's tokens hold: nothing that opens. */
const NO_TOKENS = 'staging-demo-no-tokens'

export interface Member {
  id: string
  email: string
  name: string
}

export type Role = 'owner' | 'admin' | 'member'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@:,]+@[^\s@:,]+\.[^\s@:,]+$/

/**
 * `SEED_MEMBERS`: entries `uuid:email[:name]`, one per line or comma-separated. The uuid is the
 * person's Supabase user id. A bad entry stops the seed and names its position only, never the
 * entry.
 */
export function parseMembers(text: string): Member[] {
  const entries = text
    .split(/[\n,]/)
    .map((e) => e.trim())
    .filter(Boolean)
  const out: Member[] = []
  const seen = new Set<string>()
  entries.forEach((entry, i) => {
    const [id = '', email = '', ...rest] = entry.split(':')
    if (!UUID.test(id) || !EMAIL.test(email)) {
      throw new Error(`SEED_MEMBERS: entry ${i + 1} is not uuid:email[:name]`)
    }
    const key = id.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    out.push({ id: key, email, name: rest.join(':').trim() })
  })
  return out
}

/** The made-up Google location of the demo brand at `position`: digits, as Google's ids are. */
export const locationIdOf = (position: number) => String(9100000000000000001n + BigInt(position))

/** One fake Google account per demo brand that has reviews, linked to its own location. */
export async function seedAccounts(db: Conn, brandIds: string[]) {
  let added = 0
  for (const [position, brand] of brandIds.entries()) {
    const [row] = await db.query<{ name: string }>(
      'select name from brandbase.brands where id = $1',
      [brand],
    )
    if (!row) continue
    const location = { account: '0', id: locationIdOf(position), title: `${row.name} (staging)` }
    const rows = await db.query(
      `insert into brandbase.accounts (brand_id, platform, account_id, username, tokens, details, connected_by)
       values ($1, 'google', $2, 'Staging demo', $3, $4::jsonb, 'staging-seed')
       on conflict (brand_id, platform) do nothing
       returning brand_id`,
      [brand, `staging-${brand}`, NO_TOKENS, JSON.stringify({ location })],
    )
    added += rows.length
  }
  return added
}

/**
 * The demo's reviews as rows for each brand's linked location, ages counted back from `now`. A
 * posted review keeps its reply, as Google approved it. Drafts are left out: the model writes them.
 */
export async function seedReviews(db: Conn, reviewsByBrand: Record<string, Review[]>, now: Date) {
  let added = 0
  for (const [brand, reviews] of Object.entries(reviewsByBrand)) {
    const [linked] = await db.query<{ id: string }>(
      `select details -> 'location' ->> 'id' as id from brandbase.accounts
       where brand_id = $1 and platform = 'google'`,
      [brand],
    )
    if (!linked?.id) continue
    const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000)
    for (const r of reviews) {
      const rows = await db.query(
        `insert into brandbase.reviews
           (brand_id, review_id, location, stars, author, text, created_at, updated_at,
            reply_text, reply_at, reply_state)
         values ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10)
         on conflict (brand_id, review_id) do nothing
         returning review_id`,
        [
          brand,
          r.id,
          linked.id,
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
 * keeps their role.
 */
export async function seedPerson(db: Conn, person: Member, ops: string[], role: Role) {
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
}

export interface StagingOptions {
  environment: string
  reviewsByBrand: Record<string, Review[]>
  members: Member[]
  role: Role
  /** `REVIEWS_AS` on the server. */
  reviewsAs: string
  now: Date
}

/** Every step, in order. Needs the demo's data (`seed.ts`) and a live version of the pack. */
export async function seedStaging(db: Conn, o: StagingOptions) {
  const live = await liveVersion(db, o.environment, 'brandbase')
  if (!live) throw new Error(`brandbase has no live version in ${o.environment}: release first`)
  const ops = Object.keys(live.content.ops)
  const [org] = await db.query('select 1 from brandbase.organizations where id = $1', [DEMO_ORG])
  if (!org) throw new Error(`no company ${DEMO_ORG}: run seed.ts first`)
  const accounts = await seedAccounts(db, Object.keys(o.reviewsByBrand))
  const reviews = await seedReviews(db, o.reviewsByBrand, o.now)
  for (const m of o.members) await seedPerson(db, m, ops, o.role)
  // The drafts' ledger reads every demo brand's Google account as this person: a member of the
  // company, who signs in nowhere (no Supabase account has this id).
  await seedPerson(
    db,
    { id: o.reviewsAs, email: `${o.reviewsAs}@staging.invalid`, name: 'Staging AI drafts' },
    ops,
    'member',
  )
  return { accounts, reviews, members: o.members.length }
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
    'select id from packs.principals where agent_of is null order by id',
  )
  // The seed's format: no comma or line break may split an entry, and an email holds no colon.
  const clean = (s: string) => s.replace(/[\s,]+/g, ' ').trim()
  const lines: string[] = []
  for (const { id } of people) {
    let row: { id: string; email: string; name: string } | undefined
    await db
      .transaction(async (tx) => {
        await tx.exec(`${principalClaimsSql(id, 'brandbase')};\nset local role pack_runtime`)
        ;[row] = await tx.query<{ id: string; email: string; name: string }>(
          `select id, email, name from brandbase.users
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
  return { lines, principals: people.length }
}
