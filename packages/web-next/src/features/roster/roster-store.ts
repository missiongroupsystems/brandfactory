'use client'

import * as React from 'react'

import { BRANDS } from '@/data/brands'
import {
  type Contact,
  DEMO_CONTACTS,
  DEMO_ROSTER,
  type Engagement,
  type RosterAccount,
  type RosterPerson,
} from '@/data/roster'
import {
  CORE_URL,
  currentBrand,
  onAccount,
  push,
  remote,
  request,
  sent,
  settled,
} from '@/lib/remote'

import { hiddenKey } from './model'

/**
 * The company's influencer roster: every person, their accounts and the brands they are linked
 * to. On the core it is the company's own (`influencer.list`), loaded once the account has loaded
 * and the same for every member: a change shows at once and is sent behind it, and a refusal
 * loads the roster again. The demo starts on its invented roster and keeps changes until a reload.
 */

let people: RosterPerson[] = remote ? [] : DEMO_ROSTER
let loaded = !remote

/**
 * A saved collaborator's Instagram account that no one on the roster holds: the name the post
 * page shows for it (a person gave it, the import brought it, or Business Discovery read it), its
 * picture and followers. One per company and handle (without "@").
 */
export interface HandleProfile {
  orgId: string
  handle: string
  name: string | null
  picture: string | null
  followers: number | null
}
let profiles: HandleProfile[] = []
/** The demo's one company. */
export const DEMO_ORG = 'demo'

/** An account that is no creator: marked so (`influencer.not_creator`), or the company's own. */
export interface HiddenAccount {
  orgId: string
  platform: RosterAccount['platform']
  handle: string
  own?: boolean
}
/** The demo's own accounts: each brand's handle, as the core counts them. */
const demoHidden = () =>
  new Set(
    BRANDS.map((b) => hiddenKey(DEMO_ORG, 'instagram', b.handle.replace(/^@+/, '').toLowerCase())),
  )
/** Every account that is no creator, as `hiddenKey` spells them. */
let hidden: Set<string> = remote ? new Set() : demoHidden()
/** The company's own accounts among them: the mark cannot be taken away. */
let own: Set<string> = remote ? new Set() : demoHidden()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The core keeps a picture as its path on the core; the address is this core's. */
const address = (path: string | null) =>
  path && path.startsWith('/files/') ? `${CORE_URL}${path}` : path

const withAddresses = (list: RosterPerson[]) =>
  list.map((p) => ({
    ...p,
    accounts: p.accounts.map((a) => ({
      ...a,
      picture: address(a.picture),
    })),
  }))

/** Reads started, and changes made here: an answer older than either is not shown. */
let reads = 0
let changes = 0

/** `keep`: a read that fails leaves the roster as it is, for one nobody asked for. */
export async function loadRoster({ keep = false } = {}): Promise<void> {
  const read = ++reads
  const before = changes
  // After the changes on their way: a read must not put back what the screen moved past.
  await settled()
  try {
    const [list, named, marked] = await Promise.all([
      request<RosterPerson[]>('GET', '/roster'),
      request<HandleProfile[]>('GET', '/roster/profiles'),
      // A core before brandbase 1.28.0 has no list of accounts that are no creators: none.
      request<HiddenAccount[]>('GET', '/roster/hidden').catch(() => [] as HiddenAccount[]),
    ])
    // A newer read is on its way: it answers instead.
    if (read !== reads) return
    // Changed while this read was out: read again once the change is sent.
    if (changes !== before) return loadRoster({ keep })
    people = withAddresses(list)
    profiles = named.map((p) => ({ ...p, picture: address(p.picture) }))
    hidden = new Set(marked.map((h) => hiddenKey(h.orgId, h.platform, h.handle)))
    own = new Set(marked.filter((h) => h.own).map((h) => hiddenKey(h.orgId, h.platform, h.handle)))
  } catch (err) {
    if (read !== reads || keep) return
    // A core still on brandbase 1.18.0 has no roster yet: the screens show none.
    console.error('roster', err)
    people = []
    profiles = []
  }
  loaded = true
  emit()
}

if (remote) {
  // Once per account load: the roster is the companies', not one brand's.
  let started = false
  onAccount(() => {
    if (started) return
    started = true
    void loadRoster()
  })
}

/**
 * How long after an account is added its picture may come: the server reads it from Instagram
 * within a minute (packages/connect, picture-job.ts), so the roster loads again at these times.
 */
export const PICTURE_WAITS_MS = [15_000, 40_000, 80_000, 180_000]
let waits: Array<ReturnType<typeof setTimeout>> = []

/** An Instagram account was added: its picture shows once the server has it, with no reload. */
export function awaitPicture() {
  if (!remote) return
  waits.forEach(clearTimeout)
  waits = PICTURE_WAITS_MS.map((ms) =>
    setTimeout(() => {
      if (document.visibilityState === 'visible') void loadRoster({ keep: true })
    }, ms),
  )
}

const snapshot = () => people
const isLoaded = () => loaded
const profileSnapshot = () => profiles

export function useProfiles(): HandleProfile[] {
  return React.useSyncExternalStore(subscribe, profileSnapshot, profileSnapshot)
}

/**
 * Names a saved collaborator's account for the company (null takes the name away): the post
 * page's pickers show it at once.
 */
export function nameHandle(orgId: string, handle: string, name: string | null) {
  const h = handle.replace(/^@+/, '').toLowerCase()
  changes++
  const had = profiles.find((p) => p.orgId === orgId && p.handle === h)
  profiles = had
    ? profiles.map((p) => (p === had ? { ...p, name } : p))
    : [...profiles, { orgId, handle: h, name, picture: null, followers: null }]
  emit()
  send(() =>
    request('PUT', `/roster/profiles/${encodeURIComponent(orgId)}/${encodeURIComponent(h)}`, {
      name,
    }),
  )
}

export function useRoster(): RosterPerson[] {
  return React.useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** False until the core's roster has come in; the demo's is there at once. */
export function useRosterLoaded(): boolean {
  return React.useSyncExternalStore(subscribe, isLoaded, isLoaded)
}

function change(id: string, update: (p: RosterPerson) => RosterPerson) {
  changes++
  people = people.map((p) => (p.id === id ? update(p) : p))
  emit()
}

/** Sends a change after the others; a refusal shows and the roster loads again. */
function send(make: () => Promise<unknown>) {
  push(currentBrand(), async () => {
    try {
      await make()
    } catch (err) {
      void loadRoster()
      throw err
    }
  })
}

export type PersonEdit = Partial<
  Pick<
    RosterPerson,
    | 'name'
    | 'category'
    | 'status'
    | 'notes'
    | 'categories'
    | 'paidBefore'
    | 'rate'
    | 'performance'
    | 'country'
  >
>

export function editPerson(id: string, edit: PersonEdit) {
  change(id, (p) => ({ ...p, ...edit }))
  // The core's move names the field paid_before.
  const { paidBefore, ...rest } = edit
  const body = paidBefore === undefined ? rest : { ...rest, paid_before: paidBefore }
  send(() => request('PATCH', `/roster/${id}`, body))
}

/**
 * Adds a tag (in the core's spelling, `tagOf`) after the team's others; one the person has is not
 * added twice. A model's tag the team adds becomes the team's own, and so never goes away.
 */
export function addTag(id: string, tag: string) {
  change(id, (p) => ({
    ...p,
    tags: (p.tags ?? []).includes(tag) ? p.tags : [...(p.tags ?? []), tag],
  }))
  sendTags(id, () => request('POST', `/roster/${id}/tags`, { tag }))
}

/** Removes a tag; the model never gives it back. */
export function dropTag(id: string, tag: string) {
  change(id, (p) => ({ ...p, tags: (p.tags ?? []).filter((t) => t !== tag) }))
  sendTags(id, () => request('DELETE', `/roster/${id}/tags/${encodeURIComponent(tag)}`))
}

/** Each person's brand links and unlinks on their way, as `brandKey` spells them. */
let brandsOnWay: ReadonlySet<string> = new Set()
const brandKey = (id: string, brand: string) => `${id} ${brand}`
const brandsOnWaySnapshot = () => brandsOnWay

/** Whether a link or unlink of this brand is on its way for the person: its control waits. */
export function useBrandOnWay(): (id: string, brand: string) => boolean {
  const onWay = React.useSyncExternalStore(subscribe, brandsOnWaySnapshot, brandsOnWaySnapshot)
  return React.useCallback((id, brand) => onWay.has(brandKey(id, brand)), [onWay])
}

/**
 * Sends a brand's link or unlink. A second press on the same brand while the first is on its way
 * does nothing, so the requests cannot cross and leave the screen apart from the core.
 */
function sendBrand(id: string, brand: string, apply: () => void, make: () => Promise<unknown>) {
  // The demo sends nothing, so nothing is on its way.
  if (!remote) return apply()
  const key = brandKey(id, brand)
  if (brandsOnWay.has(key)) return
  brandsOnWay = new Set(brandsOnWay).add(key)
  apply()
  // `sent` answers once the request has its answer, or at once when it sends nothing.
  void sent(currentBrand(), async () => {
    try {
      await make()
    } catch (err) {
      void loadRoster()
      throw err
    }
  }).finally(() => {
    const next = new Set(brandsOnWay)
    next.delete(key)
    brandsOnWay = next
    emit()
  })
}

/**
 * Links a person to a brand of their company (`influencer.brand_link`); one they have is not
 * added twice. A refusal (a brand of another company) loads the roster again.
 */
export function linkBrand(id: string, brand: string) {
  sendBrand(
    id,
    brand,
    () =>
      change(id, (p) => (p.brands.includes(brand) ? p : { ...p, brands: [...p.brands, brand] })),
    () => request('POST', `/roster/${id}/brands`, { brand }),
  )
}

/**
 * Takes a brand off a person (`influencer.brand_unlink`). The panel offers it only for a brand
 * no engagement or post keeps (`keptBrandsOf`); the core keeps those whatever this says, and the
 * roster loads again once the core has answered, so the screen shows what it keeps.
 */
export function unlinkBrand(id: string, brand: string) {
  sendBrand(
    id,
    brand,
    () => change(id, (p) => ({ ...p, brands: p.brands.filter((b) => b !== brand) })),
    async () => {
      await request('DELETE', `/roster/${id}/brands/${encodeURIComponent(brand)}`)
      void loadRoster()
    },
  )
}

/** Each person's tag changes on their way. */
const tagChanges = new Map<string, number>()

/**
 * Sends a tag change; its answer, the tags as the core keeps them in its order (the team's
 * first), shows once no later tag change of the person is on its way.
 */
function sendTags(id: string, make: () => Promise<unknown>) {
  tagChanges.set(id, (tagChanges.get(id) ?? 0) + 1)
  send(async () => {
    try {
      const tags = ((await make()) as { tags?: unknown } | null)?.tags
      const last = tagChanges.get(id) === 1
      if (last && Array.isArray(tags) && tags.every((t) => typeof t === 'string')) {
        people = people.map((p) => (p.id === id ? { ...p, tags } : p))
        emit()
      }
    } finally {
      const left = (tagChanges.get(id) ?? 1) - 1
      if (left > 0) tagChanges.set(id, left)
      else tagChanges.delete(id)
    }
  })
}

/** Back to the demo's roster, for the tests. */
export function resetRoster(list: RosterPerson[] = DEMO_ROSTER, named: HandleProfile[] = []) {
  people = list
  profiles = named
  hidden = remote ? new Set() : demoHidden()
  own = remote ? new Set() : demoHidden()
  engagementsOf = {}
  engagementChanges.clear()
  contacts = { ...DEMO_CONTACTS }
  loaded = true
  emit()
}

let orgOf: Record<string, string> = {}
if (remote) {
  onAccount((a) => {
    orgOf = Object.fromEntries(a.brands.map((b) => [b.id, b.orgId]))
    emit()
  })
}
const orgSnapshot = () => orgOf

/** Each brand's company, as the core lists the brands; the demo's brands are its one company's. */
export function useOrgOf(): (brandId: string) => string {
  const orgs = React.useSyncExternalStore(subscribe, orgSnapshot, orgSnapshot)
  return (brandId) => (remote ? (orgs[brandId] ?? '') : DEMO_ORG)
}

/**
 * A person's notes, which the list leaves out: read on their own on the core (after the changes
 * on their way, so a note just saved comes back), the demo's own otherwise. Null until known: the
 * panel then shows no field, so a field never saves over notes it has not read.
 */
export function useNotes(person: RosterPerson): {
  notes: string | null
  failed: boolean
  retry: () => void
} {
  const [read, setRead] = React.useState<{ id: string; notes: string } | null>(null)
  const [failedFor, setFailed] = React.useState<string | null>(null)
  const failed = failedFor === person.id
  const again = React.useSyncExternalStore(subscribe, notesReadsSnapshot, notesReadsSnapshot)
  const [tries, setTries] = React.useState(0)
  React.useEffect(() => {
    if (!remote) return
    let live = true
    void (async () => {
      await settled()
      try {
        const version = engagementVersion.get(person.id) ?? 0
        const one = await request<RosterPerson>('GET', `/roster/${person.id}`)
        if (live) setRead({ id: person.id, notes: one.notes ?? '' })
        // The brands a remove cannot take off, as the core counts them now (pack 1.34.0).
        const kept = one.keptBrands
        const had = people.find((p) => p.id === person.id)
        if (live && had && Array.isArray(kept) && (had.keptBrands ?? []).join() !== kept.join()) {
          // A change: a list read that started before this one reads again, not over it.
          changes++
          people = people.map((p) => (p === had ? { ...p, keptBrands: kept } : p))
          emit()
        }
        // The person's engagements come with the notes; a change made since the read began stays.
        if (
          !engagementChanges.get(person.id) &&
          (engagementVersion.get(person.id) ?? 0) === version
        ) {
          engagementsOf = { ...engagementsOf, [person.id]: one.engagements ?? [] }
          emit()
        }
      } catch (err) {
        console.error('roster notes', err)
        if (live) setFailed(person.id)
      }
    })()
    return () => {
      live = false
    }
  }, [person.id, tries, again])
  const retry = () => {
    setFailed(null)
    setTries((n) => n + 1)
  }
  if (!remote) return { notes: person.notes ?? '', failed: false, retry }
  return { notes: read?.id === person.id ? read.notes : null, failed, retry }
}

// ── Accounts that are no creators ──────────────────────────────────────────────────────────

const hiddenSnapshot = () => hidden

/** Every account that is no creator, as `hiddenKey` spells them. */
export function useHidden(): ReadonlySet<string> {
  return React.useSyncExternalStore(subscribe, hiddenSnapshot, hiddenSnapshot)
}

/**
 * Marks accounts "Not a creator" (hidden) or takes the mark away: the page hides them, and every
 * person who holds one, at once. The core keeps the company's own accounts marked whatever this
 * says. The import never adds a marked account again.
 */
export function markNotCreator(
  orgId: string,
  accounts: Array<Pick<RosterAccount, 'platform' | 'handle'>>,
  on: boolean,
) {
  changes++
  const next = new Set(hidden)
  for (const a of accounts) {
    const key = hiddenKey(orgId, a.platform, a.handle)
    if (on) next.add(key)
    else next.delete(key)
  }
  // The demo's own accounts stay marked, as the core's do.
  for (const key of own) next.add(key)
  hidden = next
  people = people.map((p) =>
    p.orgId === orgId
      ? { ...p, hidden: p.accounts.some((a) => next.has(hiddenKey(orgId, a.platform, a.handle))) }
      : p,
  )
  emit()
  for (const a of accounts) {
    send(() =>
      request('POST', '/roster/hidden', {
        org: orgId,
        platform: a.platform,
        handle: a.handle,
        hidden: on,
      }),
    )
  }
}

// ── Engagements ───────────────────────────────────────────────────────────────────────────

/** Each person's engagements, as read with the notes or as changed here; by person id. */
let engagementsOf: Record<string, Engagement[]> = {}
/**
 * Each person's engagement changes on their way: a read that answers meanwhile does not put back
 * what the screen moved past.
 */
const engagementChanges = new Map<string, number>()

/** Sends an engagement change; while it is on its way, a read of the person keeps the screen's. */
function sendEngagement(personId: string, make: () => Promise<unknown>, undo?: () => void) {
  engagementChanges.set(personId, (engagementChanges.get(personId) ?? 0) + 1)
  send(async () => {
    try {
      await make()
    } catch (err) {
      undo?.()
      // Refused: the person's engagements are read again, so the screen shows what is stored.
      notesReads++
      emit()
      throw err
    } finally {
      const left = (engagementChanges.get(personId) ?? 1) - 1
      if (left > 0) engagementChanges.set(personId, left)
      else engagementChanges.delete(personId)
    }
  })
}

/** Bumped by a refused engagement change: an open panel reads the person again. */
let notesReads = 0
const notesReadsSnapshot = () => notesReads
/** The core's id for an engagement made here, by the id the screen gave it. */
const realId = new Map<string, string>()
const engagementsSnapshot = () => engagementsOf

/** A person's engagements; null on the core until they are read (with the notes). */
export function useEngagements(person: RosterPerson): Engagement[] | null {
  const all = React.useSyncExternalStore(subscribe, engagementsSnapshot, engagementsSnapshot)
  return all[person.id] ?? (remote ? null : (person.engagements ?? []))
}

const listOf = (personId: string) =>
  engagementsOf[personId] ?? people.find((p) => p.id === personId)?.engagements ?? []

/** Each person's engagement changes made here, counted: a read older than one is not shown. */
const engagementVersion = new Map<string, number>()

function setEngagements(personId: string, list: Engagement[]) {
  changes++
  engagementVersion.set(personId, (engagementVersion.get(personId) ?? 0) + 1)
  engagementsOf = { ...engagementsOf, [personId]: list }
  // A brand of an engagement links the person to it, as the core does.
  const brands = list.flatMap((e) => (e.brand ? [e.brand] : []))
  people = people.map((p) =>
    p.id === personId ? { ...p, brands: [...new Set([...p.brands, ...brands])] } : p,
  )
  emit()
}

/** What the core's moves take: a body with the fields of an engagement, less its id. */
const bodyOf = (e: Partial<Engagement>) => {
  const { id: _id, ...rest } = e
  return rest
}

let made = 0
const isNew = (id: string) => id.startsWith('new-')

/** Adds an engagement to a person, newest first; answers its id on screen. */
export function addEngagement(personId: string, draft: Omit<Engagement, 'id'>): string {
  const id = `new-${Date.now().toString(36)}-${++made}`
  setEngagements(personId, [{ ...draft, id }, ...listOf(personId)])
  sendEngagement(
    personId,
    async () => {
      const saved = await request<Engagement>(
        'POST',
        `/roster/${personId}/engagements`,
        bodyOf(draft),
      )
      if (saved?.id) realId.set(id, saved.id)
    },
    // Refused: it goes from the screen, and the person's next read shows what the core keeps.
    () => {
      engagementsOf = { ...engagementsOf, [personId]: listOf(personId).filter((e) => e.id !== id) }
      emit()
    },
  )
  return id
}

export function editEngagement(personId: string, id: string, edit: Partial<Engagement>) {
  setEngagements(
    personId,
    listOf(personId).map((e) => (e.id === id ? { ...e, ...edit, id } : e)),
  )
  sendEngagement(personId, async () => {
    // One the core never made (its add was refused) has nothing to change there.
    if (isNew(id) && !realId.has(id)) return
    await request('PATCH', `/roster/engagements/${realId.get(id) ?? id}`, bodyOf(edit))
    // A brand an engagement no longer names may leave the person's brands: the core says.
    if ('brand' in edit) void loadRoster()
  })
}

export function dropEngagement(personId: string, id: string) {
  setEngagements(
    personId,
    listOf(personId).filter((e) => e.id !== id),
  )
  sendEngagement(personId, async () => {
    if (isNew(id) && !realId.has(id)) return
    await request('DELETE', `/roster/engagements/${realId.get(id) ?? id}`)
    void loadRoster()
  })
}

// ── Accounts ──────────────────────────────────────────────────────────────────────────────

/**
 * Adds an account to a person, or sets an account's followers and rate by hand (TikTok and
 * Xiaohongshu have no job that reads them). The stats count as set now.
 */
export function saveAccount(
  personId: string,
  account: Pick<RosterAccount, 'platform' | 'handle'> &
    Partial<Pick<RosterAccount, 'followers' | 'engagement'>>,
) {
  const handle = account.handle.replace(/^@+/, '').trim().toLowerCase()
  const stats = 'followers' in account || 'engagement' in account
  const at = new Date().toISOString()
  change(personId, (p) => {
    const had = p.accounts.find((a) => a.platform === account.platform && a.handle === handle)
    const next: RosterAccount = {
      platform: account.platform,
      handle,
      url: null,
      picture: null,
      ...had,
      followers: 'followers' in account ? (account.followers ?? null) : (had?.followers ?? null),
      engagement:
        'engagement' in account ? (account.engagement ?? null) : (had?.engagement ?? null),
      ...(stats && { statsAt: at, statsBy: 'manual' as const }),
    }
    return {
      ...p,
      accounts: had
        ? p.accounts.map((a) => (a === had ? next : a))
        : [...p.accounts, { statsAt: null, statsBy: null, ...next }],
    }
  })
  send(() => request('PUT', `/roster/${personId}/accounts`, { ...account, handle }))
  if (account.platform === 'instagram' && !stats) awaitPicture()
}

export function dropAccount(personId: string, platform: RosterAccount['platform'], handle: string) {
  change(personId, (p) => ({
    ...p,
    accounts: p.accounts.filter((a) => !(a.platform === platform && a.handle === handle)),
  }))
  send(() =>
    request('DELETE', `/roster/${personId}/accounts/${platform}/${encodeURIComponent(handle)}`),
  )
}

// ── Personal data ─────────────────────────────────────────────────────────────────────────

/** The demo's contacts, changed here until a reload. */
let contacts: Record<string, Contact> = { ...DEMO_CONTACTS }
const NO_CONTACT: Contact = { email: null, phone: null, address: null, dietary: null }

/**
 * A person's email, phone, address and dietary needs: read on their own, only when the panel
 * shows them, never with the list. Null until known, so no field saves over what it has not read.
 */
export function useContact(person: RosterPerson): {
  contact: Contact | null
  failed: boolean
  retry: () => void
  /** Changes when a refused save reads the contact again: fields show what is stored. */
  version: number
} {
  const [read, setRead] = React.useState<{ id: string; contact: Contact } | null>(null)
  const [failedFor, setFailed] = React.useState<string | null>(null)
  const failed = failedFor === person.id
  const again = React.useSyncExternalStore(subscribe, contactReadsSnapshot, contactReadsSnapshot)
  const [tries, setTries] = React.useState(0)
  React.useEffect(() => {
    if (!remote) return
    let live = true
    void (async () => {
      await settled()
      try {
        const one = await request<Contact>('GET', `/roster/${person.id}/contact`)
        if (live) {
          setRead({
            id: person.id,
            contact: {
              email: one.email ?? null,
              phone: one.phone ?? null,
              address: one.address ?? null,
              dietary: one.dietary ?? null,
            },
          })
        }
      } catch (err) {
        console.error('roster contact', err)
        if (live) setFailed(person.id)
      }
    })()
    return () => {
      live = false
    }
  }, [person.id, tries, again])
  const retry = () => {
    setFailed(null)
    setTries((n) => n + 1)
  }
  if (!remote)
    return { contact: contacts[person.id] ?? NO_CONTACT, failed: false, retry, version: again }
  return { contact: read?.id === person.id ? read.contact : null, failed, retry, version: again }
}

export function saveContact(personId: string, edit: Partial<Contact>) {
  contacts = { ...contacts, [personId]: { ...(contacts[personId] ?? NO_CONTACT), ...edit } }
  emit()
  send(async () => {
    try {
      await request('PATCH', `/roster/${personId}/contact`, edit)
    } catch (err) {
      // Refused: the panel reads the stored contact again.
      contactReads++
      emit()
      throw err
    }
  })
}

/** Bumped by a refused contact save: an open panel reads the contact again. */
let contactReads = 0
const contactReadsSnapshot = () => contactReads

// ── The sheet's import ────────────────────────────────────────────────────────────────────

/** One creator of the sheet as `influencer.sheet_row` takes it. */
export interface SheetRow {
  org: string
  name: string
  sheet_id?: string | null
  accounts: Array<{
    platform: RosterAccount['platform']
    handle: string
    followers?: number | null
    engagement?: number | null
  }>
  stats_at?: string | null
  categories?: RosterPerson['categories'] | null
  brands?: string[] | null
  paid_before?: boolean | null
  rate?: string | null
  performance?: RosterPerson['performance']
  country?: string | null
  notes?: string | null
  email?: string | null
  phone?: string | null
  address?: string | null
  dietary?: string | null
  engagements?: Array<Partial<Omit<Engagement, 'id' | 'notes'>> & { key: string }> | null
}

/**
 * Writes the sheet's rows, one after the other, then loads the roster again; answers how many
 * were written and the words of each refusal. The demo writes them into its own roster.
 */
export async function importRows(
  rows: SheetRow[],
  onProgress?: (done: number) => void,
): Promise<{ written: number; refused: string[] }> {
  const refused: string[] = []
  let written = 0
  if (!remote) {
    for (const row of rows) {
      demoWrite(row)
      written++
      onProgress?.(written)
    }
    return { written, refused }
  }
  await settled()
  for (const row of rows) {
    try {
      await request('POST', '/roster/import', row)
      written++
    } catch (err) {
      refused.push(`${row.name}: ${(err as Error).message}`)
    }
    onProgress?.(written + refused.length)
  }
  // The import wrote engagements: each person's are read again when their panel opens.
  for (const id of Object.keys(engagementsOf)) {
    if (!engagementChanges.get(id)) delete engagementsOf[id]
  }
  engagementsOf = { ...engagementsOf }
  await loadRoster()
  awaitPicture()
  return { written, refused }
}

/** The demo's own import: as the core's move, by the row's accounts, else its sheet ID. */
function demoWrite(row: SheetRow) {
  changes++
  const had =
    people.find((p) =>
      row.accounts.some((g) =>
        p.accounts.some((a) => a.platform === g.platform && a.handle === g.handle),
      ),
    ) ?? (row.sheet_id ? people.find((p) => p.sheetId === row.sheet_id) : undefined)
  const at = row.stats_at ? `${row.stats_at}T00:00:00.000Z` : new Date().toISOString()
  const base: RosterPerson = had ?? {
    id: `demo-import-${people.length + 1}`,
    orgId: DEMO_ORG,
    slug: row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    name: row.name,
    category: null,
    status: 'active',
    notes: '',
    accounts: [],
    brands: [],
    tags: [],
    categories: [],
    hidden: false,
    engagements: [],
  }
  const accounts = [...base.accounts]
  for (const g of row.accounts) {
    const i = accounts.findIndex((a) => a.platform === g.platform && a.handle === g.handle)
    const stats = g.followers != null || g.engagement != null
    const next: RosterAccount = {
      platform: g.platform,
      handle: g.handle,
      url: null,
      picture: null,
      statsAt: null,
      statsBy: null,
      ...(i === -1 ? {} : accounts[i]),
      followers: g.followers ?? accounts[i]?.followers ?? null,
      engagement: g.engagement ?? accounts[i]?.engagement ?? null,
      ...(stats && { statsAt: at, statsBy: 'sheet' as const }),
    }
    if (i === -1) accounts.push(next)
    else accounts[i] = next
  }
  const notes = row.notes?.trim() ?? ''
  const engagements = [...(engagementsOf[base.id] ?? base.engagements ?? [])]
  for (const e of row.engagements ?? []) {
    const id = `demo-sheet-${base.id}-${e.key}`
    const next: Engagement = {
      id,
      brand: e.brand ?? null,
      name: e.name ?? '',
      kinds: e.kinds ?? [],
      date: e.date ?? null,
      rsvp: e.rsvp ?? null,
      fee: e.fee ?? null,
      approved: e.approved ?? null,
      links: e.links ?? [],
      performance: e.performance ?? null,
      notes: '',
    }
    const i = engagements.findIndex((x) => x.id === id)
    if (i === -1) engagements.push(next)
    else engagements[i] = next
  }
  const person: RosterPerson = {
    ...base,
    accounts,
    categories: row.categories ?? base.categories,
    paidBefore: row.paid_before ?? base.paidBefore ?? null,
    rate: row.rate || base.rate || null,
    performance: row.performance ?? base.performance ?? null,
    country: row.country || base.country || null,
    sheetId: base.sheetId ?? row.sheet_id ?? null,
    notes:
      !notes || (base.notes ?? '').includes(notes)
        ? base.notes
        : base.notes
          ? `${base.notes}\n\n${notes}`
          : notes,
    brands: [
      ...new Set([
        ...base.brands,
        ...(row.brands ?? []),
        ...engagements.flatMap((e) => (e.brand ? [e.brand] : [])),
      ]),
    ],
    engagements,
  }
  engagementsOf = { ...engagementsOf, [person.id]: engagements }
  const contact = { email: row.email, phone: row.phone, address: row.address, dietary: row.dietary }
  if (Object.values(contact).some(Boolean)) {
    const old = contacts[person.id] ?? NO_CONTACT
    contacts = {
      ...contacts,
      [person.id]: {
        email: row.email || old.email,
        phone: row.phone || old.phone,
        address: row.address || old.address,
        dietary: row.dietary || old.dietary,
      },
    }
  }
  people = had
    ? people.map((p) => (p === had ? person : p))
    : [...people, person].sort((a, b) => a.name.localeCompare(b.name))
  emit()
}
