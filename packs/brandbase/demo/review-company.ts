/**
 * Makes the company Meta's app reviewers sign in to, for the workflow
 * (.github/workflows/production.yml, task `review-company`). Safe to run again: it adds
 * what is missing, and gives the company and its two brands the names below.
 *
 *   tsx demo/review-company.ts    as DATABASE_URL and MIGRATOR_DATABASE_URL
 *
 * The company "Test Company 1" holds two brands: "Brand A", which our test Page and Instagram are
 * linked to by hand, and "Brand B", left empty for the reviewer's own Page. It goes on the list of
 * companies that may link Instagram and Facebook (make_orgs; the server refuses it Make), and the
 * person whose agent takes Meta's webhooks (`<person>/meta`, META_WEBHOOK_AS) joins it: comments
 * and messages of a company that person is not in are not kept.
 *
 * With REVIEWER (`<user id>:<email>`, a person already made in Supabase) that person becomes its
 * owner, so they may link accounts. A person with a place in any other company is refused: the
 * reviewer must see no real brand. Prints counts only, never who.
 */
import { pathToFileURL } from 'node:url'
import { type Db, openPostgres } from '../../../packages/core/src/db'
import { addPrincipal, liveVersion, setLoadout } from '../../../packages/core/src/registry'
import { REVIEW_ORG } from '../../../packages/connect/src/brandbase/review-org'
import { runSafely } from './safe-exit'

/** The ids keep the first names, `meta-review` too: an id never changes. */
export const REVIEW_BRANDS = [
  { id: 'review-a', name: 'Brand A', handle: '@testbrandbase' },
  { id: 'review-b', name: 'Brand B', handle: '@brandb' },
]
/** The tables whose forced row rules are lifted for the writes, inside the one transaction. */
const TABLES = ['organizations', 'org_members', 'make_orgs', 'brands', 'brand_kits', 'users']

export interface Reviewer {
  id: string
  email: string
}

/** `<uuid>:<email>`, or undefined for nothing given. The words never repeat what was given. */
export function parseReviewer(text: string | undefined): Reviewer | undefined {
  if (!text?.trim()) return undefined
  const m = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}):([^\s:@]+@[^\s:@]+\.[^\s:@]+)$/i.exec(
    text.trim(),
  )
  if (!m) throw new Error('the reviewer is <user id>:<email>')
  return { id: m[1]!.toLowerCase(), email: m[2]!.toLowerCase() }
}

/** `db` owns the core's registry; `migrator` may become `pack_migrator`, which owns the tables. */
export async function setUpReviewCompany(
  db: Db,
  migrator: Db,
  environment: string,
  reviewer?: Reviewer,
) {
  const live = await liveVersion(db, environment, 'brandbase')
  if (!live) throw new Error('brandbase has no live version here')
  const takers = await db.query<{ person: string }>(
    `select distinct p.agent_of as person from packs.loadouts l
     join packs.principals p on p.id = l.principal
     where l.pack = 'brandbase' and p.id = p.agent_of || '/meta' and 'inbox.meta_receive' = any (l.ops)`,
  )
  // Meta's webhooks run as one agent, `<person>/meta`. Others hold the move too (a person's Bubbles
  // copies all of theirs). With several `/meta`, this cannot tell which one the server names.
  if (takers.length !== 1)
    throw new Error(`${takers.length} people have an agent that takes Meta's webhooks, not one`)
  const taker = takers[0]!.person

  const done = await migrator.transaction(async (tx) => {
    await tx.exec('set local role pack_migrator')
    // Every call reads these tables: give up rather than hold them.
    await tx.exec("set local lock_timeout = '3s'")
    for (const t of TABLES) await tx.exec(`alter table brandbase.${t} no force row level security`)

    if (reviewer) {
      const elsewhere = await tx.query(
        'select 1 from brandbase.org_members where user_id = $1 and org_id <> $2',
        [reviewer.id, REVIEW_ORG],
      )
      if (elsewhere.length > 0) throw new Error('the reviewer is in another company')
    }
    // An id of ours that something else holds is left alone, and stops the run.
    const taken = await tx.query(
      'select 1 from brandbase.brands where id = any($1::text[]) and org_id <> $2',
      [REVIEW_BRANDS.map((b) => b.id), REVIEW_ORG],
    )
    if (taken.length > 0) throw new Error('a review brand’s id belongs to another company')

    await tx.query(
      `insert into brandbase.organizations (id, name) values ($1, 'Test Company 1')
       on conflict (id) do update set name = excluded.name`,
      [REVIEW_ORG],
    )
    await tx.query('insert into brandbase.make_orgs (org_id) values ($1) on conflict do nothing', [
      REVIEW_ORG,
    ])
    for (const [i, b] of REVIEW_BRANDS.entries()) {
      // As `brand.create` makes one: with an empty kit.
      await tx.query(
        `insert into brandbase.brands (id, org_id, name, handle, line, timezone, linked, position)
         values ($1, $2, $3, $4, '', 'Asia/Singapore', '{ig,fb}', $5)
         on conflict (id) do update set name = excluded.name, handle = excluded.handle`,
        [b.id, REVIEW_ORG, b.name, b.handle, i],
      )
      await tx.query(
        `insert into brandbase.brand_kits (brand_id, org_id, voice, colours, logo)
         values ($1, $2, '{"summary": "", "words": [], "examples": []}', '[]',
           '{"src": null, "name": null}') on conflict do nothing`,
        [b.id, REVIEW_ORG],
      )
    }
    if (reviewer) {
      await tx.query(
        `insert into brandbase.users (id, email, name) values ($1, $2, 'Meta reviewer')
         on conflict (id) do nothing`,
        [reviewer.id, reviewer.email],
      )
    }
    for (const id of [taker, ...(reviewer ? [reviewer.id] : [])]) {
      await tx.query(
        `insert into brandbase.org_members (user_id, org_id, role) values ($1, $2, 'owner')
         on conflict (user_id, org_id) do update set role = 'owner'`,
        [id, REVIEW_ORG],
      )
    }
    const [counts] = await tx.query<{ brands: number; people: number; linkable: boolean }>(
      `select (select count(*)::int from brandbase.brands where org_id = $1) as brands,
         (select count(*)::int from brandbase.org_members where org_id = $1) as people,
         exists (select 1 from brandbase.make_orgs where org_id = $1) as linkable`,
      [REVIEW_ORG],
    )

    for (const t of TABLES) await tx.exec(`alter table brandbase.${t} force row level security`)
    const [open] = await tx.query<{ n: number }>(
      `select count(*)::int as n from pg_class
       where oid = any($1::regclass[]) and not (relrowsecurity and relforcerowsecurity)`,
      [TABLES.map((t) => `brandbase.${t}`)],
    )
    if (open?.n !== 0) throw new Error('a table no longer forces its row rules')
    await tx.exec('reset role')
    return counts!
  })
  if (reviewer) {
    await db.transaction(async (tx) => {
      await addPrincipal(tx, reviewer.id)
      await setLoadout(tx, reviewer.id, 'brandbase', Object.keys(live.content.ops))
    })
  }
  return done
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runSafely('review-company', async () => {
    const url = process.env.DATABASE_URL
    const migratorUrl = process.env.MIGRATOR_DATABASE_URL
    const environment = process.env.CORE_ENVIRONMENT
    if (!url || !migratorUrl || !environment)
      throw new Error('DATABASE_URL, MIGRATOR_DATABASE_URL and CORE_ENVIRONMENT are required')
    const reviewer = parseReviewer(process.env.REVIEWER)
    const db = openPostgres(url, 1)
    const migrator = openPostgres(migratorUrl, 1)
    try {
      const c = await setUpReviewCompany(db, migrator, environment, reviewer)
      console.info(
        `Test Company 1: ${c.brands} brands, ${c.people} people, may link Meta: ${c.linkable}, reviewer: ${reviewer ? 'set' : 'not given'}`,
      )
    } finally {
      await migrator.close()
      await db.close()
    }
  })
}
