import type {
  CreatorCategory,
  EngagementKind,
  Performance,
  RosterAccount,
  RosterPerson,
} from '@/data/roster'

import { hiddenKey } from './model'
import type { SheetRow } from './roster-store'

/**
 * The team's KOL Master Database, read for the Creators import: a CSV or an XLSX with the sheet's
 * header row. Two layouts are known, found by their headers:
 *
 * - the master tab, one row per creator: First Name, Last Name, IG handle, IG followers, IG ER (%),
 *   TikTok and XHS the same, Stats last updated, Content categories, Brands engaged, Engagement
 *   type(s), Paid collab before?, Fee / barter value, Past campaigns / events, Content link(s),
 *   Performance, Email, Phone, Address, Dietary Restrictions, Notes, ID;
 * - the "Paid KOL Engagements" tab, one row per engagement: Name, Country, IG handle, Followers,
 *   Fee/Barter Value, Brand, Visit Date, Approved?, Content link.
 *
 * Each row becomes one `influencer.sheet_row` (rows of one handle become one), and the preview
 * says, by handle, who is added, who is updated with what, and who is left out.
 */

/** A table: the header row's cells, then each row's, as text. */
export interface Table {
  name: string
  rows: string[][]
}

// ── CSV ───────────────────────────────────────────────────────────────────────────────────────

/** RFC 4180: quoted cells may hold the separator, quotes ("") and line breaks. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const first = src.split(/\r?\n/, 1)[0] ?? ''
  // The separator the header uses most: a comma, a semicolon (a European Excel) or a tab.
  const sep = [',', ';', '\t'].sort((a, b) => count(first, b) - count(first, a))[0]!
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"' && cell === '') quoted = true
    else if (c === sep) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  // Blank lines stay, so the preview's row numbers are the file's; the ones at the end go.
  while (rows.length > 0 && rows.at(-1)!.every((c) => c.trim() === '')) rows.pop()
  return rows
}

const count = (s: string, c: string) => s.split(c).length - 1

// ── Headers ───────────────────────────────────────────────────────────────────────────────────

/** A header in one spelling: lower case, letters and digits, single spaces. */
const norm = (h: string) =>
  h
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9%]+/g, ' ')
    .replace(/%/g, ' er ')
    .replace(/\s+/g, ' ')
    .trim()

/** The fields a header names, by its spelling (`norm`). */
const HEADERS: Record<string, string> = {
  'first name': 'first',
  'last name': 'last',
  name: 'name',
  country: 'country',
  'ig handle': 'ig',
  'instagram handle': 'ig',
  instagram: 'ig',
  'ig followers': 'igFollowers',
  followers: 'igFollowers',
  'ig er er': 'igEr',
  'ig er': 'igEr',
  'tiktok handle': 'tt',
  tiktok: 'tt',
  'tiktok followers': 'ttFollowers',
  'tiktok er er': 'ttEr',
  'tiktok er': 'ttEr',
  'xhs handle': 'xhs',
  'xhs xiaohongshu handle': 'xhs',
  'xiaohongshu handle': 'xhs',
  'xhs followers': 'xhsFollowers',
  'xhs er er': 'xhsEr',
  'xhs er': 'xhsEr',
  'stats last updated': 'statsAt',
  'content categories': 'categories',
  'brands engaged': 'brands',
  brand: 'brand',
  'engagement type s': 'kinds',
  'engagement types': 'kinds',
  'engagement type': 'kinds',
  'paid collab before': 'paidBefore',
  'paid collab before y n': 'paidBefore',
  'fee barter value': 'fee',
  'fee and barter value': 'fee',
  'past campaigns events': 'campaigns',
  'content link s': 'links',
  'content links': 'links',
  'content link': 'links',
  performance: 'performance',
  email: 'email',
  phone: 'phone',
  address: 'address',
  'dietary restrictions': 'dietary',
  notes: 'notes',
  id: 'id',
  'visit date': 'visitDate',
  approved: 'approved',
}

export type Layout = 'master' | 'paid'

/** The table's layout, from its header row, or null when it is neither of the sheet's. */
export function layoutOf(header: string[]): Layout | null {
  const fields = new Set(header.map((h) => HEADERS[norm(h)]))
  if (fields.has('visitDate') || fields.has('approved')) return 'paid'
  if (fields.has('first') || fields.has('categories') || (fields.has('ig') && fields.has('id'))) {
    return 'master'
  }
  return null
}

// ── Values ────────────────────────────────────────────────────────────────────────────────────

/** "41,000", "41K", "1.2M" → a whole number; anything else → null. */
export function numberOf(raw: string): number | null {
  const lower = raw.trim().toLowerCase()
  // "1,5K" and "41.000", as a European sheet writes 1.5K and 41,000; otherwise a comma groups
  // thousands.
  const t = /^\d+,\d{1,2}\s*[km]$/.test(lower)
    ? lower.replace(',', '.')
    : /^\d{1,3}(\.\d{3})+$/.test(lower)
      ? lower.replace(/\./g, '')
      : lower.replace(/,/g, '')
  const m = /^(\d+(?:\.\d+)?)\s*([km])?$/.exec(t)
  if (!m) return null
  const n = Number(m[1]) * (m[2] === 'k' ? 1000 : m[2] === 'm' ? 1_000_000 : 1)
  return Number.isFinite(n) ? Math.round(n) : null
}

/** "2.4%" or "2.4" → 2.4, in percent. An XLSX percent cell comes as "2.4%" (xlsx.ts). */
export function rateOf(raw: string): number | null {
  const t = raw.trim().replace(/,/g, '.')
  const m = /^(\d+(?:\.\d+)?)\s*%?$/.exec(t)
  if (!m) return null
  const n = Number(m[1])
  if (!Number.isFinite(n) || n > 999) return null
  return Math.round(n * 100) / 100
}

/** Engagements with one key each: a second of the same key is named `<key>-2`, and so on. */
export function uniqueKeys<T extends { key: string }>(list: T[]): T[] {
  const taken = new Set<string>()
  return list.map((e) => {
    let key = e.key
    // The first free name: a list merged before may hold `k` and `k-2` already.
    for (let n = 2; taken.has(key); n++) key = `${e.key.slice(0, 58)}-${n}`
    taken.add(key)
    return key === e.key ? e : { ...e, key }
  })
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

/**
 * A date as YYYY-MM-DD: "2026-10-01", "1/10/2026" (day first, as in Singapore), "1 Oct 2026",
 * "Oct 2026" (its first day), or Excel's serial day number. Null otherwise.
 */
export function dateOf(raw: string): string | null {
  const t = raw.trim().toLowerCase()
  if (!t) return null
  const iso = (y: number, m: number, d: number) => {
    const date = new Date(Date.UTC(y, m - 1, d))
    if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
      return null
    }
    return date.toISOString().slice(0, 10)
  }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t)
  if (m) return iso(+m[1]!, +m[2]!, +m[3]!)
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t)
  if (m) return iso(m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!, +m[2]!, +m[1]!)
  m = /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/.exec(t)
  if (m && MONTHS.includes(m[2]!)) return iso(+m[3]!, MONTHS.indexOf(m[2]!) + 1, +m[1]!)
  m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(t)
  if (m && MONTHS.includes(m[1]!)) return iso(+m[3]!, MONTHS.indexOf(m[1]!) + 1, +m[2]!)
  m = /^([a-z]{3})[a-z]*\.?\s+(\d{4})$/.exec(t)
  if (m && MONTHS.includes(m[1]!)) return iso(+m[2]!, MONTHS.indexOf(m[1]!) + 1, 1)
  // Excel's serial day: 1 is 1 Jan 1900, with its leap-year bug; 45000 is in 2023.
  m = /^(\d{5})(?:\.\d+)?$/.exec(t)
  if (m && +m[1]! > 20000 && +m[1]! < 80000) {
    return new Date(Date.UTC(1899, 11, 30) + +m[1]! * 86_400_000).toISOString().slice(0, 10)
  }
  return null
}

/** Y, Yes, TRUE → true; N, No, FALSE → false; else null. */
export function yesOf(raw: string): boolean | null {
  const t = raw.trim().toLowerCase()
  if (/^(y|yes|true|1|✓|approved)$/.test(t)) return true
  if (/^(n|no|false|0|✗|x|not approved)$/.test(t)) return false
  return null
}

/** A handle from "@Name", "name" or a profile's address; null when it holds none. */
export function handleOf(raw: string): string | null {
  let t = raw.trim()
  if (!t || /^(-|n\/?a|nil|none)$/i.test(t)) return null
  const url =
    /^(?:https?:\/\/)?(?:www\.)?(?:instagram\.com|tiktok\.com|xiaohongshu\.com\/user\/profile)\/@?([^/?#\s]+)/i.exec(
      t,
    )
  if (url) {
    // A post's or a reel's address names no account.
    if (/^(p|reel|reels|tv|stories|explore|video)$/i.test(url[1]!)) return null
    t = url[1]!
  }
  t = t.replace(/^@+/, '').trim().toLowerCase()
  return /^[^\s@/?#]{1,100}$/.test(t) ? t : null
}

/** Cells that hold several values: split at commas, semicolons, slashes between words, lines. */
const listOf = (raw: string) =>
  raw
    .split(/[,;\n]|\s+\/\s+|\s*\|\s*/)
    .map((s) => s.trim())
    .filter(Boolean)

const CATEGORY_OF: Record<string, CreatorCategory> = {
  'health and wellness': 'health-wellness',
  health: 'health-wellness',
  wellness: 'health-wellness',
  fitness: 'health-wellness',
  parenting: 'parenting',
  family: 'parenting',
  lifestyle: 'lifestyle',
  'food recommendations': 'food-recommendations',
  food: 'food-recommendations',
  'food cooking and recipes': 'food-cooking',
  'cooking and recipes': 'food-cooking',
  cooking: 'food-cooking',
  recipes: 'food-cooking',
  travel: 'travel',
  beauty: 'beauty',
  fashion: 'fashion',
  comedy: 'comedy',
  'creative art home living': 'creative',
  creative: 'creative',
  entrepreneur: 'entrepreneur',
  dink: 'dink',
}

const KIND_OF: Record<string, EngagementKind> = {
  'event invite': 'event',
  event: 'event',
  events: 'event',
  gifting: 'gifting',
  gift: 'gifting',
  'media tasting': 'tasting',
  tasting: 'tasting',
  'paid collab': 'paid',
  paid: 'paid',
  other: 'other',
}

/** The sheet's brand codes, by the brand's name as the app spells it. */
export const BRAND_CODES: Record<string, string> = {
  clt: 'Carlitos',
  tmp: 'Temper',
  cv: 'Casa Vostra',
  cmc: 'Chin Mee Chin',
  wlw: 'Willow',
  frb: 'Firebird',
  pta: 'Petra',
  mtn: 'Mountain',
  crl: "Curly's",
}

const brandWord = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

/** A brand of the company from a code (CV), its name (Casa Vostra) or its id; else null. */
export function brandOf(raw: string, brands: Array<{ id: string; name: string }>): string | null {
  const t = raw.trim()
  if (!t) return null
  const named = BRAND_CODES[brandWord(t)] ?? t
  const w = brandWord(named)
  return brands.find((b) => brandWord(b.name) === w || brandWord(b.id) === w)?.id ?? null
}

/** A short key for an engagement row, the same for the same row: FNV-1a in hex. */
function keyOf(...parts: Array<string | null | undefined>): string {
  let h = 0x811c9dc5
  for (const ch of parts.map((p) => p ?? '').join('|')) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

// ── Rows ──────────────────────────────────────────────────────────────────────────────────────

/** A creator the file gives, with what the import would write and what it could not read. */
export interface SheetCreator {
  row: SheetRow
  /** Where it is in the file, for the team: "Master, row 4". */
  where: string
  problems: string[]
  /** The tab's layout: a master row's fields win over a paid row's. */
  layout: Layout
}

const PLATFORMS: Array<[string, RosterAccount['platform']]> = [
  ['ig', 'instagram'],
  ['tt', 'tiktok'],
  ['xhs', 'xiaohongshu'],
]

/**
 * The creators a table gives, in its order. A row with neither a name nor a handle is skipped.
 * Rows of one Instagram handle (the paid tab's engagements, say) become one creator.
 */
export function creatorsOf(
  table: Table,
  org: string,
  brands: Array<{ id: string; name: string }>,
): SheetCreator[] {
  // The header row: the first of the first ten that names the sheet's columns (titles may sit
  // above it).
  const top = table.rows.findIndex((r, i) => i < 10 && layoutOf(r) !== null)
  if (top === -1) return []
  const header = table.rows[top]!
  const body = table.rows.slice(top + 1)
  const layout = layoutOf(header)!
  const col = new Map<string, number>()
  header.forEach((h, i) => {
    const f = HEADERS[norm(h)]
    if (f && !col.has(f)) col.set(f, i)
  })
  const out: SheetCreator[] = []
  const byHandle = new Map<string, SheetCreator>()
  body.forEach((cells, n) => {
    const get = (f: string) => (col.has(f) ? (cells[col.get(f)!] ?? '').trim() : '')
    const problems: string[] = []
    const accounts: SheetRow['accounts'] = []
    for (const [f, platform] of PLATFORMS) {
      const raw = get(f)
      const handle = handleOf(raw)
      if (raw && !handle) problems.push(`${raw} is no handle`)
      if (!handle) continue
      // The paid tab has no stats date: its followers are not stats (the monthly read sets them).
      const followers = layout === 'master' ? numberOf(get(`${f}Followers`)) : null
      const engagement = layout === 'master' ? rateOf(get(`${f}Er`)) : null
      accounts.push({
        platform,
        handle,
        ...(followers !== null && { followers }),
        ...(engagement !== null && { engagement }),
      })
    }
    const name =
      [get('first'), get('last')].filter(Boolean).join(' ') || get('name') || accounts[0]?.handle
    if (!name) return
    const linked = (raw: string) => {
      const id = brandOf(raw, brands)
      if (!id) problems.push(`no brand “${raw}”`)
      return id
    }
    // Links apart at spaces and lines, or at a comma before the next link (a link may hold one).
    const links = get('links')
      .split(/\s+|[,;](?=\s*https?:\/\/)/)
      .map((l) => l.trim().replace(/[,;]+$/, ''))
      .filter((l) => /^https:\/\/\S+$/.test(l) && l.length <= 500)
    const performance = (get('performance').toLowerCase() as Performance) || null
    const perf =
      performance && ['strong', 'average', 'weak'].includes(performance) ? performance : null
    const row: SheetRow = { org, name: name.slice(0, 120), accounts }
    if (layout === 'master') {
      const cats = listOf(get('categories')).flatMap((c) => {
        const k = CATEGORY_OF[norm(c)]
        if (!k) problems.push(`no category “${c}”`)
        return k ? [k] : []
      })
      const brandIds = listOf(get('brands')).flatMap((b) => {
        const id = linked(b)
        return id ? [id] : []
      })
      const kinds = [
        ...new Set(
          listOf(get('kinds')).flatMap((k) => (KIND_OF[norm(k)] ? [KIND_OF[norm(k)]!] : [])),
        ),
      ]
      const statsAt = dateOf(get('statsAt'))
      if (get('statsAt') && !statsAt) problems.push(`no date “${get('statsAt')}”`)
      Object.assign(row, {
        sheet_id: get('id').slice(0, 60) || null,
        stats_at: statsAt,
        categories: cats.length ? [...new Set(cats)] : null,
        brands: brandIds.length ? [...new Set(brandIds)] : null,
        paid_before: yesOf(get('paidBefore')),
        rate: get('fee').slice(0, 200) || null,
        performance: perf,
        country: get('country').slice(0, 60) || null,
        notes: get('notes').slice(0, 20000) || null,
        email: get('email').slice(0, 200) || null,
        phone: get('phone').slice(0, 60) || null,
        address: get('address').slice(0, 500) || null,
        dietary: get('dietary').slice(0, 500) || null,
      } satisfies Partial<SheetRow>)
      // The sheet sums a creator's past work up in a few cells: one record keeps it.
      const campaigns = get('campaigns')
      if (campaigns || links.length) {
        row.engagements = [
          {
            key: 'sheet-summary',
            name: campaigns.slice(0, 200) || 'Past engagements',
            kinds,
            brand: brandIds.length === 1 ? brandIds[0]! : null,
            links: links.slice(0, 10),
            performance: perf,
          },
        ]
      }
    } else {
      const brand = get('brand') ? linked(get('brand')) : null
      const date = dateOf(get('visitDate'))
      if (get('visitDate') && !date) problems.push(`no date “${get('visitDate')}”`)
      const fee = get('fee').slice(0, 200) || null
      row.country = get('country').slice(0, 60) || null
      row.engagements = [
        {
          key: `paid-${keyOf(brand, date, fee, links[0])}`,
          name: 'Paid collab',
          kinds: ['paid'],
          brand,
          date,
          fee,
          approved: yesOf(get('approved')),
          links: links.slice(0, 10),
        },
      ]
    }
    const ig = accounts.find((a) => a.platform === 'instagram')?.handle
    const had = ig ? byHandle.get(ig) : undefined
    if (had) {
      merge(had, { row, where: had.where, problems, layout })
      return
    }
    const creator = { row, where: `${table.name}, row ${top + n + 2}`, problems, layout }
    if (ig) byHandle.set(ig, creator)
    out.push(creator)
  })
  return out
}

/** Every table's creators, merged by Instagram handle: a paid tab's engagements join the master's. */
export function creatorsOfTables(
  tables: Table[],
  org: string,
  brands: Array<{ id: string; name: string }>,
): SheetCreator[] {
  const all = tables.flatMap((t) => creatorsOf(t, org, brands))
  const out: SheetCreator[] = []
  const byIg = new Map<string, SheetCreator>()
  for (const c of all) {
    const ig = c.row.accounts.find((a) => a.platform === 'instagram')?.handle
    const had = ig ? byIg.get(ig) : undefined
    if (!had) {
      if (ig) byIg.set(ig, c)
      out.push(c)
      continue
    }
    merge(had, c)
  }
  return out
}

/**
 * Two rows of one Instagram handle as one creator, kept in `had`: a master row's fields win over
 * a paid row's, the first row's over a later one's; the accounts, the engagements and the fields
 * one row lacks join from the other.
 */
function merge(had: SheetCreator, c: SheetCreator) {
  const [main, other] = c.layout === 'master' && had.layout !== 'master' ? [c, had] : [had, c]
  const accounts = [
    ...main.row.accounts,
    ...other.row.accounts.filter(
      (a) => !main.row.accounts.some((m) => m.platform === a.platform && m.handle === a.handle),
    ),
  ].slice(0, 10)
  // The core takes at most 50 engagements a row.
  const engagements = uniqueKeys([
    ...(had.row.engagements ?? []),
    ...(c.row.engagements ?? []),
  ]).slice(0, 50)
  had.row = { ...stripEmpty(other.row), ...stripEmpty(main.row), accounts, engagements }
  had.where = main.where
  had.layout = main.layout
  had.problems.push(...c.problems)
}

const stripEmpty = (row: SheetRow) =>
  Object.fromEntries(
    Object.entries(row).filter(([, v]) => v !== null && v !== undefined),
  ) as SheetRow

// ── The preview ───────────────────────────────────────────────────────────────────────────────

export type PreviewAction = 'add' | 'update' | 'same' | 'hidden'

export interface PreviewRow extends SheetCreator {
  action: PreviewAction
  /** For an update, what changes, in a few words each. */
  changes: string[]
  /** The person on the roster it writes into. */
  person: RosterPerson | null
}

/**
 * What applying the creators would do, by handle as the core finds them: an account a person on
 * the roster holds updates that person; else the sheet's ID; else a new creator. One of whose
 * accounts is no creator is left out.
 */
export function previewOf(
  creators: SheetCreator[],
  roster: RosterPerson[],
  hidden: ReadonlySet<string>,
): PreviewRow[] {
  return creators.map((c) => {
    const { row } = c
    const isHidden = row.accounts.some((a) => hidden.has(hiddenKey(row.org, a.platform, a.handle)))
    if (isHidden) return { ...c, action: 'hidden', changes: [], person: null }
    const ours = roster.filter((p) => p.orgId === row.org)
    // As the core finds them: the holder of the first of the row's accounts someone holds.
    const person =
      row.accounts
        .map((g) =>
          ours.find((p) =>
            p.accounts.some((a) => a.platform === g.platform && a.handle === g.handle),
          ),
        )
        .find(Boolean) ??
      (row.sheet_id
        ? ours.find((p) => p.sheetId === row.sheet_id)
        : row.accounts.length === 0
          ? ours.find((p) => p.name.toLowerCase() === row.name.trim().toLowerCase())
          : undefined)
    if (!person) return { ...c, action: 'add', changes: [], person: null }
    const changes: string[] = []
    const problems = [...c.problems]
    for (const g of row.accounts) {
      const a = person.accounts.find((x) => x.platform === g.platform && x.handle === g.handle)
      if (!a) {
        // As the core: an account another person holds stays theirs.
        const other = ours.find(
          (p) =>
            p !== person &&
            p.accounts.some((x) => x.platform === g.platform && x.handle === g.handle),
        )
        if (other) problems.push(`@${g.handle} is ${other.name}’s, left out`)
        else changes.push(`+ @${g.handle}`)
        continue
      }
      // As the core: the sheet's stats are written only over older ones, or where none are dated.
      const stored = a.statsAt ? a.statsAt.slice(0, 10) : null
      const newer = stored === null || (row.stats_at != null && row.stats_at >= stored)
      const stats = g.followers != null || g.engagement != null
      if (!newer || !stats) continue
      if (
        (g.followers != null && g.followers !== a.followers) ||
        (g.engagement != null && g.engagement !== a.engagement) ||
        (row.stats_at != null && row.stats_at !== stored)
      ) {
        changes.push(`@${g.handle} stats`)
      }
    }
    const cats = row.categories ?? null
    if (cats && cats.join() !== (person.categories ?? []).join()) changes.push('categories')
    const newBrands = (row.brands ?? []).filter((b) => !person.brands.includes(b))
    if (newBrands.length)
      changes.push(`+ ${newBrands.length} brand${newBrands.length > 1 ? 's' : ''}`)
    if (row.paid_before != null && row.paid_before !== (person.paidBefore ?? null))
      changes.push('paid before')
    if (row.rate && row.rate !== person.rate) changes.push('fee')
    if (row.performance && row.performance !== person.performance) changes.push('performance')
    if (row.country && row.country !== person.country) changes.push('country')
    // As the core: the row's notes join the team's once. The list has no notes, so on the core the
    // preview cannot tell whether they are there yet.
    if (row.notes) {
      if (person.notes === undefined) changes.push('notes, if new')
      else if (!person.notes.includes(row.notes.trim())) changes.push('notes')
    }
    if (row.email || row.phone || row.address || row.dietary) changes.push('contact')
    const n = row.engagements?.length ?? 0
    if (n) changes.push(`${n} engagement${n > 1 ? 's' : ''}`)
    return { ...c, problems, action: changes.length ? 'update' : 'same', changes, person }
  })
}
