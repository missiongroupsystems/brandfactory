/**
 * Production's brands and their setup, copied to the staging core so the team can try the review
 * drafts on the real brand kits (docs/executing/staging-core-plan.md, "The brand copy").
 *
 * `productionBrands` reads production (the Production workflow's `export-brands` task,
 * `export-brands.ts`): read only, as each active person reads, in a transaction that is rolled
 * back, under the row rules. The file it gives holds only the columns `EXPORTED` names: the
 * companies, the people's places in them, the brands, their kits (voice, colours, logos, the guide
 * for review replies with its templates and outlet emails), the voice's and the guide's versions,
 * and the Google reviews with their AI drafts. Never an account, a token, a sign-in, a connection,
 * a calendar feed, a post, an idea, a file or a spend.
 *
 * `importBrands` and `seedBrandAccounts` write it into staging (`staging.ts`, `SEED_BRANDS_FILE`),
 * upserting by id: a second run changes nothing.
 */
import { principalClaimsSql } from '../../../packages/core/src/claims'
import { type Conn, type Db } from '../../../packages/core/src/db'
import { SYSTEM_PERSON } from './system-setup'
import type { Review } from '../../../packages/web-next/src/data/reviews'

/** The export file's first field: a file of another shape is refused. */
export const BRANDS_FORMAT = 'brandbase-staging-brands/1'

/** What a staging-only Google account's tokens hold: nothing that opens. */
export const NO_TOKENS = 'staging-demo-no-tokens'
/** Who "connected" a staging-only Google account. Only such rows are ever changed. */
export const STAGING_SEED = 'staging-seed'

/**
 * Every table and column the export reads, and nothing else. Left out on purpose: `brands.linked`
 * and `brands.tiktok_defaults` (live links and a platform's settings), `reviews.synced_at`,
 * `review_drafts.cost_usd` (a spend). Left out whole: accounts, connections, make_orgs, the
 * calendar feeds and Google calendars, posts, ideas, media and files, the inboxes, users (the
 * people come from `export-users`), review_replies, review_syncs and review_spend.
 */
export const EXPORTED = {
  organizations: ['id', 'name', 'created_at'],
  org_members: ['user_id', 'org_id', 'role', 'created_at'],
  brands: [
    'id',
    'org_id',
    'name',
    'handle',
    'line',
    'position',
    'timezone',
    'locations',
    'collaborators',
    'created_at',
  ],
  brand_kits: [
    'brand_id',
    'org_id',
    'voice',
    'colours',
    'logo',
    'logos',
    'review_guide',
    'version',
    'updated_at',
  ],
  voice_versions: ['brand_id', 'n', 'by', 'note', 'voice', 'created_at'],
  review_guide_versions: ['brand_id', 'n', 'by', 'note', 'guide', 'created_at'],
  reviews: [
    'brand_id',
    'review_id',
    'location',
    'stars',
    'author',
    'anonymous',
    'text',
    'created_at',
    'updated_at',
    'reply_text',
    'reply_at',
    'reply_state',
  ],
  review_drafts: [
    'brand_id',
    'review_id',
    'n',
    'text',
    'template',
    'free',
    'made_by',
    'created_at',
  ],
} as const

export type Table = keyof typeof EXPORTED

/** Each table's key: rows are deduplicated by it on export and upserted by it on import. */
export const KEYS: Record<Table, readonly string[]> = {
  organizations: ['id'],
  org_members: ['user_id', 'org_id'],
  brands: ['id'],
  brand_kits: ['brand_id'],
  voice_versions: ['brand_id', 'n'],
  review_guide_versions: ['brand_id', 'n'],
  reviews: ['brand_id', 'review_id'],
  review_drafts: ['brand_id', 'review_id', 'n'],
}

type Row = Record<string, unknown>

export interface BrandsExport {
  format: typeof BRANDS_FORMAT
  tables: Record<Table, Row[]>
}

const TABLES = Object.keys(EXPORTED) as Table[]
const keyOf = (table: Table, row: Row) => KEYS[table].map((k) => String(row[k])).join('\u001f')

const ROLLBACK = 'export-brands: roll back'

/**
 * Production's brands and their setup, as the active people see them: each person principal's
 * view is read with their claims and the runtime role, in a transaction that is rolled back, and
 * the views are joined. A brand no active person reaches is not exported.
 */
export async function productionBrands(db: Db) {
  const people = await db.query<{ id: string }>(
    // BrandBase system is nobody who signs in, and it reaches companies its readers must not.
    'select id from packs.principals where agent_of is null and id <> $1 order by id',
    [SYSTEM_PERSON],
  )
  const found = Object.fromEntries(TABLES.map((t) => [t, new Map<string, Row>()])) as Record<
    Table,
    Map<string, Row>
  >
  // The roles each read ran as: pack_runtime only, or the row rules did not hold.
  const roles = new Set<string>()
  let readers = 0
  for (const { id } of people) {
    await db
      .transaction(async (tx) => {
        await tx.exec(`${principalClaimsSql(id, 'brandbase')};\nset local role pack_runtime`)
        const [me] = await tx.query<{ role: string }>('select current_user as role')
        roles.add(me!.role)
        const active = await tx.query(
          `select 1 from brandbase.users where id = brandbase.caller() and deactivated_at is null`,
        )
        if (active.length > 0) {
          readers++
          for (const table of TABLES) {
            const cols = EXPORTED[table].map((c) => `"${c}"`).join(', ')
            const rows = await tx.query<Row>(`select ${cols} from brandbase.${table}`)
            for (const row of rows) found[table].set(keyOf(table, row), row)
          }
        }
        throw new Error(ROLLBACK)
      })
      .catch((err: Error) => {
        if (err.message !== ROLLBACK) throw err
      })
  }
  if ([...roles].some((r) => r !== 'pack_runtime')) {
    throw new Error('export-brands: a read ran past the row rules')
  }
  const tables = Object.fromEntries(
    TABLES.map((t) => [
      t,
      [...found[t].entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, r]) => r),
    ]),
  ) as Record<Table, Row[]>
  const data: BrandsExport = { format: BRANDS_FORMAT, tables }
  return { data, principals: people.length, readers, roles: [...roles] }
}

/** The counts the export and the import print: never a name, an email or a review's words. */
export function countsOf(data: BrandsExport) {
  return Object.fromEntries(TABLES.map((t) => [t, data.tables[t].length])) as Record<Table, number>
}

/**
 * An export file read back, checked: its format, every table present as a list, and no column
 * outside `EXPORTED`. A bad file stops the seed before it writes.
 */
export function parseBrands(text: string): BrandsExport {
  let data: Partial<BrandsExport>
  try {
    data = JSON.parse(text) as Partial<BrandsExport>
  } catch {
    // JSON.parse quotes the text it could not read: a fixed message, never the file's words.
    throw new Error('the brands file is not JSON')
  }
  if (data?.format !== BRANDS_FORMAT) throw new Error(`the brands file is not ${BRANDS_FORMAT}`)
  for (const table of TABLES) {
    const rows = data.tables?.[table]
    if (!Array.isArray(rows)) throw new Error(`the brands file has no ${table}`)
    const allowed = new Set<string>(EXPORTED[table])
    for (const row of rows) {
      const extra = Object.keys(row ?? {}).find((k) => !allowed.has(k))
      if (extra) throw new Error(`the brands file has a column it may not hold: ${table}.${extra}`)
    }
  }
  if (data.tables!.brands.length === 0) throw new Error('the brands file holds no brand')
  return data as BrandsExport
}

/**
 * Upserts rows by the table's key: a new row is added, a changed one takes the file's values, and
 * an equal one is left alone. Returns how many rows were added or changed.
 */
async function upsert(
  db: Conn,
  table: Table,
  rows: Row[],
  cols: readonly string[] = EXPORTED[table],
) {
  if (rows.length === 0) return 0
  const key = KEYS[table]
  const list = cols.map((c) => `"${c}"`).join(', ')
  const rest = cols.filter((c) => !key.includes(c))
  const set = rest.map((c) => `"${c}" = excluded."${c}"`).join(', ')
  const differs = `(${rest.map((c) => `t."${c}"`).join(', ')}) is distinct from (${rest
    .map((c) => `excluded."${c}"`)
    .join(', ')})`
  const done = await db.query(
    `insert into brandbase.${table} as t (${list})
     select ${list} from jsonb_populate_recordset(null::brandbase.${table}, $1::jsonb)
     on conflict (${key.map((k) => `"${k}"`).join(', ')}) do update set ${set} where ${differs}
     returning 1`,
    [JSON.stringify(rows)],
  )
  return done.length
}

/**
 * A demo brand whose id production also has (casa-vostra, temper, carlitos) is cleared before the
 * copy takes it over: its creators' engagements first (their key to the brand is checked at the
 * commit), then the brand itself, which takes with it every row tied to it (posts, ideas, shoots,
 * comments, the inbox, the moodboard, its kit, accounts and reviews, its live links), then any
 * row left with its id. The copy then writes the brand afresh. Returns how many were cleared.
 */
export async function clearDemoBrands(db: Conn, demoOrg: string, brandIds: string[]) {
  const taken = (
    await db.query<{ id: string }>(
      'select id from brandbase.brands where org_id = $1 and id = any($2::text[])',
      [demoOrg, brandIds],
    )
  ).map((b) => b.id)
  if (taken.length === 0) return 0
  await db.query('delete from brandbase.influencer_engagements where brand_id = any($1::text[])', [
    taken,
  ])
  await db.query('delete from brandbase.brands where id = any($1::text[])', [taken])
  const tables = await db.query<{ table_name: string }>(
    `select c.table_name from information_schema.columns c
     join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'brandbase' and c.column_name = 'brand_id' and t.table_type = 'BASE TABLE'
     order by c.table_name`,
  )
  for (const { table_name } of tables) {
    if (!/^[a-z_]+$/.test(table_name)) continue
    await db.query(`delete from brandbase."${table_name}" where brand_id = any($1::text[])`, [
      taken,
    ])
  }
  return taken.length
}

/** The repository's copy of the Google Doc's guide for a brand: by its id, else by its name. */
export function repoGuideFor(
  brand: { id: string; name: string },
  guides: Readonly<Record<string, unknown>>,
) {
  const slug = brand.name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return guides[brand.id] ?? guides[slug] ?? null
}

const BLANK_KIT = {
  voice: { summary: '', words: [], examples: [] },
  colours: [],
  logo: { src: null, name: null },
  logos: [],
  version: 1,
}

export interface ImportOptions {
  /** The demo company `seed.ts` made: its brands production does not have are removed. */
  demoOrg: string
  /**
   * The people who sign in to staging (`export-users`): a place in a company goes to them only.
   * Null: every account staging has.
   */
  members: string[] | null
  /** `REVIEWS_AS`: a member of every company, so the drafts job reads every brand. */
  reviewsAs: string
  /** The repository's copy of the Google Doc ("Brand Autoreply Templates"), by brand id. */
  repoGuides: Readonly<Record<string, unknown>>
  now: Date
}

/**
 * Writes production's brands into staging. In order: the companies, the brands, their kits (a
 * kit with no guide takes the repository's copy of the Google Doc for its brand, as version 1),
 * the voice's and the guide's versions (each brand's list becomes production's), the reviews (a
 * brand's list becomes production's when production has any) and their drafts, the people's
 * places in the companies, and last the demo company's brands production does not have, with all
 * their demo data. Each step upserts by id: a second run adds and changes nothing.
 */
export async function importBrands(db: Conn, data: BrandsExport, o: ImportOptions) {
  const t = data.tables
  const brandIds = t.brands.map((b) => String(b.id))
  const changed: Record<string, number> = {}

  const takenOver = await clearDemoBrands(db, o.demoOrg, brandIds)

  changed.organizations = await upsert(db, 'organizations', t.organizations)
  // A new brand starts with no live link: `linked` keeps its default.
  changed.brands = await upsert(db, 'brands', t.brands)

  // Kits, with the Google Doc's guide where production's kit has none.
  const kits = new Map(t.brand_kits.map((k) => [String(k.brand_id), { ...k }]))
  const guideVersions = [...t.review_guide_versions]
  let fromRepo = 0
  for (const b of t.brands) {
    const id = String(b.id)
    let kit = kits.get(id)
    if (!kit) {
      kit = { brand_id: id, org_id: b.org_id, ...BLANK_KIT, review_guide: null, updated_at: o.now }
      kits.set(id, kit)
    }
    if (kit.review_guide) continue
    const guide = repoGuideFor({ id, name: String(b.name) }, o.repoGuides)
    if (!guide) continue
    kit.review_guide = guide
    fromRepo++
    if (!guideVersions.some((v) => v.brand_id === id)) {
      guideVersions.push({
        brand_id: id,
        n: 1,
        by: 'Brand Autoreply Templates',
        note: 'From the Google Doc',
        guide,
        created_at: o.now,
      })
    }
  }
  changed.brand_kits = await upsert(db, 'brand_kits', [...kits.values()])

  // Each brand's versions become production's: the demo's own versions of a brand go.
  const replace = async (table: Table, rows: Row[], brands: string[]) => {
    const keep = rows.map((r) => keyOf(table, r))
    const gone = await db.query(
      `delete from brandbase.${table}
       where brand_id = any($1::text[])
         and not (concat_ws(chr(31), ${KEYS[table].map((k) => `${k}::text`).join(', ')}) = any($2::text[]))
       returning 1`,
      [brands, keep],
    )
    return gone.length + (await upsert(db, table, rows))
  }
  changed.voice_versions = await replace('voice_versions', t.voice_versions, brandIds)
  changed.review_guide_versions = await replace('review_guide_versions', guideVersions, brandIds)
  // A brand with real reviews holds those only; the others keep the demo's (seedBrandAccounts).
  const reviewed = [...new Set(t.reviews.map((r) => String(r.brand_id)))]
  changed.reviews = await replace('reviews', t.reviews, reviewed)
  changed.review_drafts = await upsert(db, 'review_drafts', t.review_drafts)

  // The people's places in production's companies, for the people staging has, and the drafts'
  // ledger person in each. Anyone else in those companies leaves.
  const orgIds = t.organizations.map((x) => String(x.id))
  const people = new Set(
    (
      await db.query<{ id: string }>(
        'select id from brandbase.users where $1::text[] is null or id = any($1::text[])',
        [o.members],
      )
    ).map((u) => u.id),
  )
  const theirs = t.org_members.filter((m) => people.has(String(m.user_id)))
  const places = [
    ...theirs,
    ...orgIds.map((org) => ({
      user_id: o.reviewsAs,
      org_id: org,
      role: 'member',
      created_at: o.now,
    })),
  ]
  const left = await db.query(
    `delete from brandbase.org_members where org_id = any($1::text[])
       and not (concat_ws(chr(31), user_id, org_id) = any($2::text[]))
     returning 1`,
    [orgIds, places.map((p) => keyOf('org_members', p))],
  )
  changed.org_members =
    left.length + (await upsert(db, 'org_members', places, ['user_id', 'org_id', 'role']))

  // The demo's brands production does not have go, and everything of theirs with them.
  const removed = await db.query<{ id: string }>(
    `delete from brandbase.brands where org_id = $1 and not (id = any($2::text[])) returning id`,
    [o.demoOrg, brandIds],
  )
  return {
    changed,
    fromRepo,
    removed: removed.length,
    takenOver,
    skippedPlaces: t.org_members.length - theirs.length,
  }
}

/** The made-up Google location of the brand at `position`: digits, as Google's ids are. */
export const locationIdOf = (position: number) => String(9100000000000000001n + BigInt(position))

interface OutletEmail {
  label?: unknown
  email?: unknown
  location?: unknown
}

/** The most made-up locations a staging brand gets, one per outlet of its guide. */
const MAX_STAGING_LOCATIONS = 6

/**
 * The locations a staging account links for a brand, one per outlet, as a brand with several
 * outlets links on production. With reviews: production's locations of its reviews, the latest
 * first. Else the outlets tied to a location in its guide; else one made-up location per outlet of
 * its guide (the first keeps the id a brand had when staging linked one location); else one
 * made-up location. Each name holds an outlet's name from the guide's emails, so the reply's
 * contact email is the outlet's (`emailFor` in packages/connect finds it by the location's id,
 * else by that name).
 */
export function stagingLocations(
  brand: { name: string; position: number },
  guide: unknown,
  realLocations: string[],
) {
  const emails = ((guide as { emails?: OutletEmail[] } | null)?.emails ?? []).filter(
    (e) => typeof e.label === 'string' && e.label.trim() && typeof e.email === 'string',
  )
  const tiedTo = (e: OutletEmail) =>
    typeof e.location === 'string' && e.location ? e.location : ''
  const free = emails.filter((e) => !tiedTo(e))
  const base = BigInt(locationIdOf(brand.position))
  const ids = realLocations.length
    ? [...new Set(realLocations)]
    : emails.some(tiedTo)
      ? [...new Set(emails.map(tiedTo).filter(Boolean))]
      : Array.from({ length: Math.max(1, Math.min(free.length, MAX_STAGING_LOCATIONS)) }, (_, k) =>
          String(base + BigInt(k) * 1_000_000_000n),
        )
  const left = [...free]
  const seen = new Set<string>()
  return ids.map((id, k) => {
    const outlet = emails.find((e) => tiedTo(e) === id) ?? left.shift()
    const label = outlet ? String(outlet.label).trim() : ''
    const named = label && !brand.name.toLowerCase().includes(label.toLowerCase())
    let title = `${brand.name}${named ? ` ${label}` : ''}`
    if (seen.has(title)) title = `${title} ${k + 1}`
    seen.add(title)
    return { account: '0', id, title: `${title} (staging)` }
  })
}

/**
 * One staging-only Google account per brand, with dummy tokens, linking its locations: production's
 * for a brand with real reviews, else made-up ones. An existing staging-only account takes the new
 * locations; an account of any other kind is never changed. Returns the accounts added or changed.
 */
export async function upsertStagingAccount(
  db: Conn,
  brand: string,
  locations: { account: string; id: string; title: string }[],
) {
  const rows = await db.query(
    `insert into brandbase.accounts as a (brand_id, platform, account_id, username, tokens, details, connected_by)
     values ($1, 'google', $2, 'Staging demo', $3, $4::jsonb, $5)
     on conflict (brand_id, platform) do update set details = excluded.details, updated_at = now()
       where a.connected_by = $5 and a.tokens = $3 and a.details is distinct from excluded.details
     returning brand_id`,
    [brand, `staging-${brand}`, NO_TOKENS, JSON.stringify({ locations }), STAGING_SEED],
  )
  return rows.length
}

/**
 * The demo reviews a brand with no real reviews gets: its own demo list when the demo has one,
 * else every demo review that names no demo brand, with no reply (a reply names the brand).
 */
export function demoReviewsFor(
  brand: string,
  reviewsByBrand: Record<string, Review[]>,
  names: string[],
) {
  const own = reviewsByBrand[brand]
  if (own) return own
  return Object.values(reviewsByBrand)
    .flat()
    .filter((r) => !names.some((n) => r.text.toLowerCase().includes(n.toLowerCase())))
    .map(({ reply: _reply, ...r }) => ({ ...r, brandId: brand }) as Review)
}

/**
 * A staging-only Google account for every brand of the export: production's reviews stay on
 * production's locations, every one of them; a brand with none gets demo reviews (`demoReviewsFor`), so its drafts
 * can be tried. The reviews themselves are written by `seedReviews` in staging-seed.ts.
 */
export async function seedBrandAccounts(
  db: Conn,
  data: BrandsExport,
  reviewsByBrand: Record<string, Review[]>,
  demoNames: string[],
) {
  // Each brand's real locations, the one with the latest review first.
  const latest = new Map<string, Map<string, number>>()
  for (const r of data.tables.reviews) {
    const at = new Date(String(r.created_at)).getTime()
    const brand = latest.get(String(r.brand_id)) ?? new Map<string, number>()
    const location = String(r.location)
    brand.set(location, Math.max(brand.get(location) ?? 0, at))
    latest.set(String(r.brand_id), brand)
  }
  const realOf = (brand: string) =>
    [...(latest.get(brand) ?? new Map<string, number>())]
      .sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))
      .map(([location]) => location)
  const demo: Record<string, Review[]> = {}
  let accounts = 0
  const brands = [...data.tables.brands].sort(
    (a, b) => Number(a.position) - Number(b.position) || String(a.id).localeCompare(String(b.id)),
  )
  for (const [position, b] of brands.entries()) {
    const id = String(b.id)
    const [kit] = await db.query<{ review_guide: unknown }>(
      'select review_guide from brandbase.brand_kits where brand_id = $1',
      [id],
    )
    const real = realOf(id)
    const locations = stagingLocations({ name: String(b.name), position }, kit?.review_guide, real)
    accounts += await upsertStagingAccount(db, id, locations)
    if (real.length === 0) demo[id] = demoReviewsFor(id, reviewsByBrand, demoNames)
  }
  return { accounts, demo }
}
