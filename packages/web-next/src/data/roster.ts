/**
 * The demo's influencer roster: the company's creators, each linked to the brands they work
 * with. Static and invented, like `demo.ts`: the people are the collaborators of `suggestions.ts`
 * and a few creators no brand has worked with yet. On the core the roster is the company's own
 * (`influencer.list`, migration 0029), the old BrandFactory list.
 */

import { ACCOUNTS } from './suggestions'

export type RosterPlatform =
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'xiaohongshu'
  | 'facebook'
  | 'linkedin'
export type RosterStatus = 'active' | 'prospect' | 'past'

export interface RosterAccount {
  platform: RosterPlatform
  /** As the platform spells it in a link: no "@", in lower case. */
  handle: string
  followers: number | null
  engagement: number | null
  url: string | null
  /** Our own copy of the profile picture; none shows initials. */
  picture: string | null
  /** When the followers and the rate were last set (pack 1.28.0), and by whom. */
  statsAt?: string | null
  statsBy?: 'meta' | 'manual' | 'sheet' | null
}

/** What a creator makes content about: the KOL sheet's "Content categories". */
export type CreatorCategory =
  | 'health-wellness'
  | 'parenting'
  | 'lifestyle'
  | 'food-recommendations'
  | 'food-cooking'
  | 'travel'
  | 'beauty'
  | 'fashion'
  | 'comedy'
  | 'creative'
  | 'entrepreneur'
  | 'dink'

export type Performance = 'strong' | 'average' | 'weak'
export type EngagementKind = 'event' | 'gifting' | 'tasting' | 'paid' | 'other'
export type Rsvp = 'invited' | 'accepted' | 'declined' | 'backup' | 'attended'

/** One engagement of a creator: an invitation, a gifting, a tasting, a paid collab (pack 1.28.0). */
export interface Engagement {
  id: string
  brand: string | null
  /** The event or the campaign. */
  name: string
  kinds: EngagementKind[]
  /** YYYY-MM-DD, or null when no one set it. */
  date: string | null
  rsvp: Rsvp | null
  fee: string | null
  approved: boolean | null
  links: string[]
  performance: Performance | null
  notes: string
}

/** A creator's personal data: only the company's people read it, never an agent or a job. */
export interface Contact {
  email: string | null
  phone: string | null
  address: string | null
  dietary: string | null
}

export interface RosterPerson {
  id: string
  orgId: string
  slug: string
  name: string
  /** What they make content about: food, fashion, parenting… */
  category: string | null
  status: RosterStatus
  /** The team's own notes: rates, replies, who to ask. Never published; not in the list. */
  notes?: string
  /** The first is the account they are known by. */
  accounts: RosterAccount[]
  /** The ids of the brands they are linked to. */
  brands: string[]
  /**
   * The brands of `brands` that a remove cannot take off (pack 1.34.0): a post names the person,
   * or an engagement names the brand. A core before it sends none.
   */
  keptBrands?: string[]
  /**
   * Short topics in lower case ("italian food", "wine"): the team's own, then the ones a model
   * gave from the notes and the bio (pack 1.21.0). A core before it sends none.
   */
  tags?: string[]
  /** The KOL sheet's fields (pack 1.28.0); a core before it sends none. */
  categories?: CreatorCategory[]
  paidBefore?: boolean | null
  /** Their usual fee or barter value, as the team writes it. */
  rate?: string | null
  performance?: Performance | null
  country?: string | null
  sheetId?: string | null
  /** No creator: one of their accounts is marked so, or is the company's own. */
  hidden?: boolean
  /** Only in the read of one person, as the notes. */
  engagements?: Engagement[]
}

const slugOf = (name: string) =>
  name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** The demo's tags, by name: what each creator makes content about. */
const TAGS: Record<string, string[]> = {
  'Daniel Ang': ['hawker food', 'budget eats', 'singapore'],
  'Antonio Ferri': ['italian food', 'fine dining', 'wine'],
  'Sfoglina Bologna': ['fresh pasta', 'italian food', 'cooking classes'],
  'Marco Rossi': ['italian food', 'chef', 'recipes'],
  'Giulia Conti': ['italian food', 'home cooking', 'family'],
  'Raffles City': ['shopping', 'singapore'],
  'Nat Lim': ['food videos', 'restaurants'],
  'Clara Goh': ['fine dining', 'wine', 'date night'],
  'Maison Vauclair': ['french food', 'pastry'],
  'Duxton Hill Collective': ['restaurants', 'bars', 'singapore'],
  'Elise Moreau': ['wine', 'cocktails', 'bars'],
  'Lena Koh': ['brunch', 'cafes'],
  'Sam Lee': ['budget eats', 'hawker food'],
  'Farid Rahman': ['halal food', 'family'],
  'Flamenco SG': ['spanish food', 'live music'],
  'Carlos Ruiz': ['spanish food', 'tapas', 'wine'],
  'Lucía Romero': ['spanish food', 'home cooking'],
  'Javier Ortega': ['tapas', 'bars'],
  'Aiko Tan': ['japanese food', 'budget eats'],
  'Ben Lim': ['home cooking', 'recipes'],
  'Chloe Ng': ['street style', 'beauty'],
  'Dev Patel': ['indian food', 'restaurants'],
  'Ella Wong': ['family', 'kids', 'parenting'],
  'Hana Sato': ['coffee', 'cafes', 'japanese food'],
  'Mei Chen': ['fitness', 'healthy eating'],
  'Nora Lee': ['family', 'home'],
}

/** Followers the demo shows: a plausible spread, the same on every load. */
const FOLLOWERS = [48_200, 12_600, 215_000, 8_900, 33_400, 96_100, 5_300, 21_800, 140_500, 3_700]

/** A few creators the demo's brands have not worked with yet. */
const UNLINKED: Array<{
  name: string
  ig?: string
  tt?: string
  category: string
  status: RosterStatus
}> = [
  { name: 'Aiko Tan', ig: 'aikoeats', tt: 'aikoeats', category: 'food', status: 'prospect' },
  { name: 'Ben Lim', ig: 'benlim.cooks', category: 'food', status: 'prospect' },
  { name: 'Chloe Ng', ig: 'chloe.ng', tt: 'chloengg', category: 'fashion', status: 'prospect' },
  { name: 'Dev Patel', tt: 'devdines', category: 'food', status: 'past' },
  { name: 'Ella Wong', ig: 'ellawong.sg', category: 'parenting', status: 'prospect' },
  { name: 'Hana Sato', ig: 'hana.sips', category: 'food', status: 'active' },
  {
    name: 'Mei Chen',
    ig: 'meichen.fit',
    tt: 'meichenfit',
    category: 'fitness',
    status: 'prospect',
  },
  { name: 'Nora Lee', ig: 'noraleeathome', category: 'parenting', status: 'past' },
]

function build(): RosterPerson[] {
  const people = new Map<string, RosterPerson>()
  let n = 0
  for (const [brand, accounts] of Object.entries(ACCOUNTS)) {
    for (const a of accounts) {
      const handle = a.handle.replace(/^@/, '')
      const had = people.get(handle)
      if (had) {
        if (!had.brands.includes(brand)) had.brands.push(brand)
        continue
      }
      const followers = FOLLOWERS[n++ % FOLLOWERS.length]!
      people.set(handle, {
        id: `demo-${slugOf(a.name)}`,
        orgId: 'demo',
        slug: slugOf(a.name),
        name: a.name,
        category: 'food',
        status: a.collab ? 'active' : 'prospect',
        notes: a.collab ? `Collab post on ${a.collab}.` : '',
        accounts: [
          {
            platform: 'instagram',
            handle,
            followers,
            engagement: null,
            url: null,
            picture: a.picture ?? null,
          },
          ...(n % 3 === 0
            ? [
                {
                  platform: 'tiktok' as const,
                  handle,
                  followers: Math.round(followers / 3),
                  engagement: null,
                  url: null,
                  picture: null,
                },
              ]
            : []),
        ],
        brands: [brand],
        tags: TAGS[a.name] ?? [],
      })
    }
  }
  for (const u of UNLINKED) {
    const followers = FOLLOWERS[n++ % FOLLOWERS.length]!
    const accounts: RosterAccount[] = []
    if (u.ig) {
      accounts.push({
        platform: 'instagram',
        handle: u.ig,
        followers,
        engagement: null,
        url: null,
        picture: null,
      })
    }
    if (u.tt) {
      accounts.push({
        platform: 'tiktok',
        handle: u.tt,
        followers: Math.round(followers * 1.4),
        engagement: null,
        url: null,
        picture: null,
      })
    }
    people.set(u.name, {
      id: `demo-${slugOf(u.name)}`,
      orgId: 'demo',
      slug: slugOf(u.name),
      name: u.name,
      category: u.category,
      status: u.status,
      notes: '',
      accounts,
      brands: [],
      tags: TAGS[u.name] ?? [],
    })
  }
  return [...people.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** The demo's categories, by name; anyone else makes food recommendations. */
const CATEGORIES: Record<string, CreatorCategory[]> = {
  'Marco Rossi': ['food-cooking'],
  'Giulia Conti': ['food-cooking', 'parenting'],
  'Sfoglina Bologna': ['food-cooking', 'creative'],
  'Raffles City': ['lifestyle'],
  'Clara Goh': ['food-recommendations', 'lifestyle', 'dink'],
  'Elise Moreau': ['lifestyle'],
  'Ben Lim': ['food-cooking'],
  'Chloe Ng': ['fashion', 'beauty'],
  'Ella Wong': ['parenting'],
  'Mei Chen': ['health-wellness'],
  'Nora Lee': ['parenting', 'creative'],
  'Farid Rahman': ['food-recommendations', 'parenting'],
  'Duxton Hill Collective': ['lifestyle', 'entrepreneur'],
}

/** Engagement rates the demo shows, in percent: a plausible spread, the same on every load. */
const RATES = [3.4, 1.8, 0.9, 5.6, 2.7, 1.2, 7.9, 2.2, 1.5, 4.1, 6.3]

const engagement = (e: Partial<Engagement> & Pick<Engagement, 'id' | 'name'>): Engagement => ({
  brand: null,
  kinds: [],
  date: null,
  rsvp: null,
  fee: null,
  approved: null,
  links: [],
  performance: null,
  notes: '',
  ...e,
})

/** The KOL sheet's fields and engagements for a few demo creators. */
const SHEET: Record<string, Partial<RosterPerson>> = {
  'Clara Goh': {
    paidBefore: true,
    rate: '$500 E&F voucher',
    performance: 'strong',
    country: 'Singapore',
    engagements: [
      engagement({
        id: 'demo-e-clara-1',
        brand: 'casa-vostra',
        name: 'Post-launch hosting',
        kinds: ['event'],
        date: '2026-11-20',
        rsvp: 'accepted',
      }),
      engagement({
        id: 'demo-e-clara-2',
        brand: 'casa-vostra',
        name: 'Launch night',
        kinds: ['event'],
        date: '2026-11-06',
        rsvp: 'attended',
        links: ['https://www.instagram.com/p/demo-launch/'],
        performance: 'strong',
      }),
      engagement({
        id: 'demo-e-clara-3',
        brand: 'casa-vostra',
        name: 'PR kit seeding',
        kinds: ['gifting'],
        date: '2026-09-10',
        rsvp: 'backup',
        notes: '10 to 19 Sep',
      }),
      engagement({
        id: 'demo-e-clara-4',
        brand: 'temper',
        name: 'Media tasting',
        kinds: ['tasting', 'paid'],
        date: '2025-06-14',
        rsvp: 'attended',
        fee: '$500 E&F voucher',
        approved: true,
        links: ['https://www.instagram.com/p/demo-tasting/'],
        performance: 'average',
      }),
    ],
  },
  'Daniel Ang': {
    paidBefore: false,
    rate: 'Barter',
    performance: 'average',
    engagements: [
      engagement({
        id: 'demo-e-daniel-1',
        brand: 'casa-vostra',
        name: 'Media tasting',
        kinds: ['tasting'],
        date: '2026-09-27',
        rsvp: 'attended',
        fee: 'Dinner for two',
        approved: true,
        performance: 'average',
      }),
    ],
  },
  'Antonio Ferri': { paidBefore: true, rate: '$800', performance: 'strong' },
}

/** The demo's contact details, by person id: only the company's people read them. */
export const DEMO_CONTACTS: Record<string, Contact> = {
  'demo-clara-goh': {
    email: 'clara@example.com',
    phone: '+65 9123 4567',
    address: null,
    dietary: 'No shellfish',
  },
}

function enrich(people: RosterPerson[]): RosterPerson[] {
  return people.map((p, n) => ({
    ...p,
    categories: CATEGORIES[p.name] ?? ['food-recommendations'],
    accounts: p.accounts.map((a, k) => ({
      ...a,
      engagement: a.platform === 'instagram' || k === 0 ? RATES[(n + k) % RATES.length]! : null,
      statsAt: a.platform === 'instagram' ? '2026-11-01T03:00:00.000Z' : null,
      statsBy: a.platform === 'instagram' ? ('meta' as const) : null,
    })),
    paidBefore: null,
    rate: null,
    performance: null,
    country: null,
    hidden: false,
    engagements: [],
    ...SHEET[p.name],
    // An engagement's brand links the person to it, as on the core.
    brands: [
      ...new Set([
        ...p.brands,
        ...(SHEET[p.name]?.engagements ?? []).flatMap((e) => (e.brand ? [e.brand] : [])),
      ]),
    ],
  }))
}

export const DEMO_ROSTER: RosterPerson[] = enrich(build())
