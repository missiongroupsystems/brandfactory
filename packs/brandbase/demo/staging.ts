/**
 * The staging core's own data, after `seed.ts` and a release (`.github/workflows/staging.yml`,
 * task `seed`): a Google account and location per demo brand, the demo's Google reviews, the
 * people who sign in, and the drafts' ledger person. Idempotent (`staging-seed.ts`).
 *
 *   DATABASE_URL=… CORE_ENVIRONMENT=staging SEED_MEMBERS_FILE=users.txt \
 *     pnpm -F @brandfactory/pack-brandbase exec tsx demo/staging.ts
 *
 * The people come from `SEED_MEMBERS_FILE` (the production `export-users` task's file) or else
 * `SEED_MEMBERS`, as `uuid:email[:name]` entries. `SEED_MEMBERS_ROLE` (owner, admin or member;
 * default owner) is each one's role in the demo company. `REVIEWS_AS` (default staging-reviews)
 * must match the server's. It refuses CORE_ENVIRONMENT=production. It prints counts only.
 */
import { readFileSync } from 'node:fs'
import { openPostgres } from '../../../packages/core/src/db'
import type * as ReviewsData from '../../../packages/web-next/src/data/reviews'
import { parseMembers, REVIEWS_PERSON, type Role, seedStaging } from './staging-seed'

// `web-next` is not an ES module package, so its files load as CommonJS (as in `seed.ts`).
const load = async <T>(name: string): Promise<T> => {
  const mod = await import(`../../../packages/web-next/src/data/${name}`)
  return (mod.default ?? mod) as T
}
const { REVIEWS_BY_BRAND } = await load<typeof ReviewsData>('reviews.ts')

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error('set DATABASE_URL to the staging database')
  const environment = process.env.CORE_ENVIRONMENT ?? 'local'
  if (environment === 'production') throw new Error('the staging seed refuses production')
  const role = (process.env.SEED_MEMBERS_ROLE || 'owner') as Role
  if (!['owner', 'admin', 'member'].includes(role)) {
    throw new Error('SEED_MEMBERS_ROLE is owner, admin or member')
  }
  const file = process.env.SEED_MEMBERS_FILE
  const members = parseMembers(file ? readFileSync(file, 'utf8') : (process.env.SEED_MEMBERS ?? ''))
  const db = openPostgres(url, 1)
  try {
    const done = await db.transaction((tx) =>
      seedStaging(tx, {
        environment,
        reviewsByBrand: REVIEWS_BY_BRAND,
        members,
        role,
        reviewsAs: process.env.REVIEWS_AS || REVIEWS_PERSON,
        now: new Date(),
      }),
    )
    console.info(
      `staging: ${done.accounts} Google accounts and ${done.reviews} reviews added; ` +
        `${done.members} people can sign in`,
    )
  } finally {
    await db.close()
  }
}

await main()
