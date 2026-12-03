import type { PlatformLogoKey } from '@/components/platform-logos'
import type {
  CreatorCategory,
  Engagement,
  EngagementKind,
  Performance,
  RosterAccount,
  RosterPerson,
  RosterStatus,
  Rsvp,
} from '@/data/roster'

/** 1250 → "1.3K", 1_200_000 → "1.2M", 980 → "980". */
export function followersOf(n: number | null): string {
  if (n === null) return ''
  if (n < 1000) return String(n)
  const [v, unit] = n < 1_000_000 ? [n / 1000, 'K'] : [n / 1_000_000, 'M']
  const shown = v < 10 ? Math.round(v * 10) / 10 : Math.round(v)
  return `${shown}${unit}`
}

/** The platforms the app has a logo for; Xiaohongshu has none and shows its short name. */
export const LOGO: Partial<Record<RosterAccount['platform'], PlatformLogoKey>> = {
  instagram: 'ig',
  tiktok: 'tt',
  youtube: 'yt',
  facebook: 'fb',
  linkedin: 'li',
}

export const PLATFORM_NAME: Record<RosterAccount['platform'], string> = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  xiaohongshu: 'Xiaohongshu',
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
}

/** An account's page on its platform: its own address when the roster has one. */
export function profileUrl(a: RosterAccount): string {
  if (a.url) return a.url
  const h = encodeURIComponent(a.handle)
  switch (a.platform) {
    case 'instagram':
      return `https://www.instagram.com/${h}/`
    case 'tiktok':
      return `https://www.tiktok.com/@${h}`
    case 'youtube':
      return `https://www.youtube.com/@${h}`
    case 'facebook':
      return `https://www.facebook.com/${h}`
    case 'linkedin':
      return `https://www.linkedin.com/in/${h}`
    case 'xiaohongshu':
      return `https://www.xiaohongshu.com/search_result?keyword=${h}`
  }
}

/** The account a person is known by, and the picture to show: the first account that has one. */
export const mainOf = (p: RosterPerson) => p.accounts[0] ?? null
export const pictureOf = (p: RosterPerson) => p.accounts.find((a) => a.picture)?.picture ?? null

/**
 * The brands a remove cannot take off: the ones the core names (a post names the person), and the
 * brand of each engagement, as the core counts it. A remove of any other brand takes it off.
 */
export function keptBrandsOf(p: RosterPerson, engagements: Engagement[] | null): string[] {
  const list = engagements ?? p.engagements ?? []
  return [...new Set([...(p.keptBrands ?? []), ...list.flatMap((e) => (e.brand ? [e.brand] : []))])]
}

/** A status, any status, or the accounts that are no creators (`hidden`). */
export type StatusFilter = RosterStatus | 'all' | 'hidden'

/**
 * The two statuses the team sorts creators into. A prospect, from the old roster, counts as
 * active: its stored status is kept until someone sets one.
 */
export const shownStatus = (s: RosterStatus): 'active' | 'past' =>
  s === 'past' ? 'past' : 'active'

export const STATUS_NAME: Record<RosterStatus, string> = {
  active: 'Active',
  prospect: 'Prospect',
  past: 'Past',
}

/** A tag in one spelling, as the core keeps it (`tag_of`), or null when it is no tag. */
export function tagOf(raw: string): string | null {
  const t = raw
    .replace(/^[\s#]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  return /^[a-z0-9]([a-z0-9 &'-]{0,28}[a-z0-9])?$/.test(t) ? t : null
}

const fold = (t: string) =>
  t
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * The people a search and the filters leave, in the roster's order (by name). A search matches a
 * word of the name or of a tag from its start, or any part of a handle; "@" and "#" are ignored.
 */
export function filterRoster(
  people: RosterPerson[],
  {
    query,
    brand,
    status,
    niche = 'all',
    size = 'all',
  }: {
    query: string
    brand: string | 'all'
    status: StatusFilter
    niche?: string
    size?: SizeFilter
  },
): RosterPerson[] {
  const q = fold(query.trim().replace(/^[@#]+/, ''))
  return people.filter((p) => {
    // No creator: only the "Not creators" view lists them.
    if ((status === 'hidden') !== (p.hidden === true)) return false
    if (brand !== 'all' && !p.brands.includes(brand)) return false
    if (status !== 'all' && status !== 'hidden' && shownStatus(p.status) !== status) return false
    if (!inNiche(p, niche)) return false
    if (!inSize(reachOf(p).followers, size)) return false
    if (!q) return true
    const name = fold(p.name)
    return (
      name.startsWith(q) ||
      name.split(/[\s-]+/).some((w) => w.startsWith(q)) ||
      p.accounts.some((a) => fold(a.handle).includes(q)) ||
      matchedTag(p, query) !== null
    )
  })
}

/** The first of a person's tags a search matches by a word from its start, or null. */
export function matchedTag(p: RosterPerson, query: string): string | null {
  const q = fold(query.trim().replace(/^[@#]+/, ''))
  if (!q) return null
  return (
    (p.tags ?? []).find((t) => t.startsWith(q) || t.split(' ').some((w) => w.startsWith(q))) ?? null
  )
}

/**
 * An Instagram account a brand saved as a collaborator that no one on the roster holds: listed on
 * the Creators page beside the people, so the team can name it.
 */
export interface SavedHandle {
  orgId: string
  handle: string
  name: string | null
  picture: string | null
  followers: number | null
  /** The brands that saved it. */
  brands: string[]
  /** Marked not a creator, or one of the company's own accounts. */
  hidden?: boolean
}

/**
 * The saved handles of every brand, each once per company, with what is known of them: the
 * handles no one on the roster holds there, by name (an unnamed one by its handle).
 */
export function savedHandles(
  saved: Record<string, string[]>,
  orgOf: (brandId: string) => string,
  roster: RosterPerson[],
  profiles: Array<{
    orgId: string
    handle: string
    name: string | null
    picture: string | null
    followers: number | null
  }>,
  /** The accounts that are no creators, as `hiddenKey` spells them. */
  hidden: ReadonlySet<string> = new Set(),
): SavedHandle[] {
  const held = new Set(
    roster.flatMap((p) =>
      p.accounts.filter((a) => a.platform === 'instagram').map((a) => `${p.orgId}:${a.handle}`),
    ),
  )
  const known = new Map(profiles.map((p) => [`${p.orgId}:${p.handle}`, p]))
  const out = new Map<string, SavedHandle>()
  for (const [brandId, handles] of Object.entries(saved)) {
    const orgId = orgOf(brandId)
    if (!orgId) continue
    for (const raw of handles) {
      const handle = raw.replace(/^@+/, '').toLowerCase()
      const key = `${orgId}:${handle}`
      if (!/^[a-z0-9._]{1,30}$/.test(handle) || held.has(key)) continue
      const had = out.get(key)
      if (had) {
        if (!had.brands.includes(brandId)) had.brands.push(brandId)
        continue
      }
      const p = known.get(key)
      out.set(key, {
        orgId,
        handle,
        name: p?.name ?? null,
        picture: p?.picture ?? null,
        followers: p?.followers ?? null,
        brands: [brandId],
        hidden: hidden.has(hiddenKey(orgId, 'instagram', handle)),
      })
    }
  }
  return [...out.values()]
}

/** The saved handles a search and the filters leave; they count as active, never past. */
export function filterHandles(
  handles: SavedHandle[],
  {
    query,
    brand,
    status,
    niche = 'all',
    size = 'all',
  }: {
    query: string
    brand: string | 'all'
    status: StatusFilter
    niche?: string
    size?: SizeFilter
  },
): SavedHandle[] {
  const q = fold(query.trim().replace(/^@+/, ''))
  return handles.filter((h) => {
    if ((status === 'hidden') !== (h.hidden === true)) return false
    // A saved collaborator has no status of its own: a brand works with it now, so it is active.
    if (status === 'past') return false
    if (brand !== 'all' && !h.brands.includes(brand)) return false
    // It has no categories or tags of its own.
    if (niche !== 'all') return false
    if (!inSize(h.followers, size)) return false
    if (!q) return true
    const name = fold(h.name ?? '')
    return (
      name.startsWith(q) ||
      name.split(/[\s-]+/).some((w) => w.startsWith(q)) ||
      h.handle.includes(q)
    )
  })
}

/** One spelling for an account that is no creator: company, platform and handle. */
export const hiddenKey = (orgId: string, platform: string, handle: string) =>
  `${orgId}:${platform}:${handle}`

// ── The KOL sheet's fields (pack 1.28.0) ──────────────────────────────────────────────────────

/** The sheet's content categories, in its order, as the team names them. */
export const CATEGORY_NAME: Record<CreatorCategory, string> = {
  'health-wellness': 'Health & Wellness',
  parenting: 'Parenting',
  lifestyle: 'Lifestyle',
  'food-recommendations': 'Food: recommendations',
  'food-cooking': 'Food: cooking & recipes',
  travel: 'Travel',
  beauty: 'Beauty',
  fashion: 'Fashion',
  comedy: 'Comedy',
  creative: 'Art, home & living',
  entrepreneur: 'Entrepreneur',
  dink: 'DINK',
}
export const CATEGORIES = Object.keys(CATEGORY_NAME) as CreatorCategory[]

export const PERFORMANCE_NAME: Record<Performance, string> = {
  strong: 'Strong',
  average: 'Average',
  weak: 'Weak',
}

export const KIND_NAME: Record<EngagementKind, string> = {
  event: 'Event',
  gifting: 'Gifting',
  tasting: 'Media tasting',
  paid: 'Paid collab',
  other: 'Other',
}

export const RSVP_NAME: Record<Rsvp, string> = {
  invited: 'Invited',
  accepted: 'Accepted',
  declined: 'Declined',
  backup: 'Backup',
  attended: 'Attended',
}

/**
 * A niche to filter by: a content category (`cat:food-cooking`) or a tag (`tag:wine`), or all.
 */
export function inNiche(p: RosterPerson, niche: string): boolean {
  if (niche === 'all') return true
  if (niche.startsWith('cat:')) return (p.categories ?? []).includes(niche.slice(4) as never)
  if (niche.startsWith('tag:')) return (p.tags ?? []).includes(niche.slice(4))
  return true
}

/** The follower counts to filter by: the person's largest account. */
export const SIZES = [
  { value: 'nano', label: 'Under 10K', min: 0, max: 10_000 },
  { value: 'micro', label: '10K to 50K', min: 10_000, max: 50_000 },
  { value: 'mid', label: '50K to 100K', min: 50_000, max: 100_000 },
  { value: 'macro', label: '100K to 500K', min: 100_000, max: 500_000 },
  { value: 'mega', label: '500K and more', min: 500_000, max: Infinity },
] as const
export type SizeFilter = (typeof SIZES)[number]['value'] | 'all'

export function inSize(followers: number | null, size: SizeFilter): boolean {
  if (size === 'all') return true
  const band = SIZES.find((s) => s.value === size)
  if (!band || followers === null) return false
  return followers >= band.min && followers < band.max
}

/**
 * The account a person reaches the most people on: the most followers (the first of equals). Its
 * followers and engagement rate are the ones the list shows, filters and sorts by.
 */
export function reachOf(p: RosterPerson): { followers: number | null; engagement: number | null } {
  const main = reachAccountOf(p)
  return { followers: main?.followers ?? null, engagement: main?.engagement ?? null }
}

/** The account `reachOf` reads: the most followers (the first of equals), else the first. */
export function reachAccountOf(p: RosterPerson): RosterAccount | null {
  let best: RosterAccount | null = null
  for (const a of p.accounts) {
    if (a.followers === null) continue
    if (!best || a.followers > (best.followers ?? -1)) best = a
  }
  return best ?? p.accounts[0] ?? null
}

/** 2.4 → "2.4%", 0.05 → "0.05%". */
export function rateOf(n: number | null | undefined): string {
  if (n == null) return ''
  return `${Number(n.toFixed(2))}%`
}

/** The niches a roster offers to filter by: the categories anyone has, then the tags. */
export function nichesOf(people: RosterPerson[]): {
  categories: CreatorCategory[]
  tags: string[]
} {
  const cats = new Set(people.flatMap((p) => p.categories ?? []))
  const counts = new Map<string, number>()
  for (const p of people) for (const t of p.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
  return {
    categories: CATEGORIES.filter((c) => cats.has(c)),
    tags: [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => t),
  }
}

/** A person's engagements by year, the newest year first; undated ones last, under null. */
export function byYear(list: Engagement[]): Array<{ year: string | null; items: Engagement[] }> {
  const sorted = [...list].sort(
    (a, b) =>
      (b.date ?? '').localeCompare(a.date ?? '') ||
      (a.date === null ? 1 : 0) - (b.date === null ? 1 : 0),
  )
  const out: Array<{ year: string | null; items: Engagement[] }> = []
  for (const e of sorted) {
    const year = e.date ? e.date.slice(0, 4) : null
    const last = out.at(-1)
    if (last && last.year === year) last.items.push(e)
    else out.push({ year, items: [e] })
  }
  return out
}

/** "2026-11-06" → "6 Nov". */
export function dayOf(date: string | null): string {
  if (!date) return ''
  const [y, m, d] = date.split('-').map(Number)
  if (!y || !m || !d) return ''
  return `${d} ${MONTH[m - 1] ?? ''}`
}

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** When an account's stats were set, as "Nov 2026"; empty when never. */
export function statsDateOf(at: string | null | undefined): string {
  if (!at) return ''
  const d = new Date(at)
  if (Number.isNaN(d.getTime())) return ''
  return `${MONTH[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}
