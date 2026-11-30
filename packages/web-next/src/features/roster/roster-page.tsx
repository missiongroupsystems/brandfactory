'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { AppHeader } from '@/components/app-header'
import { BrandMark } from '@/components/brand-mark'
import { ArrowUpRightIcon, ChevronIcon, CloseIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { ProfilePicture } from '@/components/profile-picture'
import type { RosterAccount, RosterPerson, RosterStatus } from '@/data/roster'
import { useSavedIg } from '@/features/publish/collaborators-store'
import { useBrand } from '@/features/schedule/posts-store'
import { remote } from '@/lib/remote'

import { ImportSheet } from './import-sheet'
import {
  CATEGORY_NAME,
  filterHandles,
  filterRoster,
  followersOf,
  LOGO,
  mainOf,
  matchedTag,
  nichesOf,
  PLATFORM_NAME,
  pictureOf,
  rateOf,
  reachOf,
  savedHandles,
  type SavedHandle,
  SIZES,
  type SizeFilter,
  STATUS_NAME,
  shownStatus,
  type StatusFilter,
  tagOf,
} from './model'
import { initialsOf } from './people'
import {
  Accounts,
  Categories,
  ContactFields,
  Details,
  Engagements,
  LABEL,
  Section,
} from './person-parts'
import {
  addTag,
  dropTag,
  editPerson,
  markNotCreator,
  nameHandle,
  useHidden,
  useOrgOf,
  useProfiles,
  useRoster,
  useNotes,
  useRosterLoaded,
} from './roster-store'

/**
 * Creators: the company's influencer roster, every brand's people in one list. At a glance each
 * person's picture, name, main handle and platforms, their reach (the followers of their largest
 * account) and the brands they work with; a search and quiet filters (brand, niche, followers,
 * status) and a sort (name, followers, engagement rate); a person opens in a side panel with
 * their tags and categories, their accounts and stats, their engagements and invitations by year,
 * the sheet's fields, their contact details and the team's notes. An import brings the team's
 * KOL sheet in (import-sheet.tsx).
 *
 * Beside the people, the Instagram accounts the brands saved as collaborators that no one on the
 * roster holds: each named in place (a press on it opens a field; Enter saves, Escape leaves), the
 * name the post page then shows for it.
 *
 * An account marked "Not a creator", or one of the company's own, is left out; the status filter's
 * last choice lists them, to take the mark away.
 *
 * `look` (the page's `?look=`) places the filters and the panel's parts: `a` one column of
 * sections, `b` the filters in one menu and the panel in tabs, `c` a wide panel in two columns.
 */

export type Look = 'a' | 'b' | 'c'

type Entry = { kind: 'person'; p: RosterPerson } | { kind: 'handle'; h: SavedHandle }
const entryName = (e: Entry) => (e.kind === 'person' ? e.p.name : (e.h.name ?? e.h.handle))
/** The followers and rate a row shows and sorts by: the person's largest account's. */
const entryReach = (e: Entry) =>
  e.kind === 'person' ? reachOf(e.p) : { followers: e.h.followers, engagement: null }
const handleKey = (h: SavedHandle) => `${h.orgId}:${h.handle}`
const entryKey = (e: Entry) => (e.kind === 'person' ? e.p.id : handleKey(e.h))

/** The statuses to filter by and to set: a prospect counts as active (`shownStatus`). */
const STATUSES: RosterStatus[] = ['active', 'past']

type Sort = 'name' | 'followers' | 'engagement'

/** How long the panel takes to slide out (bb-sheet-out). */
const PANEL_OUT_MS = 240

/** A change the team can take back for a few seconds: "Not a creator". */
type Undo = { text: string; run: () => void }

export function RosterPage({ look = 'a' }: { look?: Look }) {
  const people = useRoster()
  const loaded = useRosterLoaded()
  const { brands, brand: current } = useBrand()
  const [query, setQuery] = React.useState('')
  const [brand, setBrand] = React.useState<string>('all')
  const [niche, setNiche] = React.useState('all')
  const [size, setSize] = React.useState<SizeFilter>('all')
  // Active creators first: the team looks for who to work with now.
  const [status, setStatus] = React.useState<StatusFilter>('active')
  const [sort, setSort] = React.useState<Sort>('name')
  const [open, setOpen] = React.useState<string | null>(null)
  const [importing, setImporting] = React.useState(false)
  const [undo, setUndo] = React.useState<Undo | null>(null)
  // The panel slides out before it goes: closing marks it leaving, then takes it away.
  const [leaving, setLeaving] = React.useState(false)
  const leave = React.useRef<number | undefined>(undefined)
  const openPerson = (id: string) => {
    window.clearTimeout(leave.current)
    setLeaving(false)
    setOpen(id)
  }
  const closePerson = () => {
    // A second close while the panel leaves starts no second timer.
    window.clearTimeout(leave.current)
    setLeaving(true)
    leave.current = window.setTimeout(() => {
      setOpen(null)
      setLeaving(false)
    }, PANEL_OUT_MS)
  }
  React.useEffect(() => () => window.clearTimeout(leave.current), [])
  React.useEffect(() => {
    if (!undo) return
    const t = window.setTimeout(() => setUndo(null), 7000)
    return () => window.clearTimeout(t)
  }, [undo])
  const orgOf = useOrgOf()
  const profiles = useProfiles()
  const hidden = useHidden()
  const saved = useSavedIg(brands.map((b) => b.id))
  const handles = savedHandles(saved, orgOf, people, profiles, hidden)
  const filters = { query, brand, status, niche, size }
  const shown: Entry[] = [
    ...filterRoster(people, filters).map((p) => ({ kind: 'person' as const, p })),
    ...filterHandles(handles, filters).map((h) => ({ kind: 'handle' as const, h })),
  ].sort((a, b) => {
    // By followers or by rate, most first (none known goes last); by name otherwise, and between
    // equals.
    const by = sort === 'name' ? 0 : (entryReach(b)[sort] ?? -1) - (entryReach(a)[sort] ?? -1)
    return by || entryName(a).localeCompare(entryName(b))
  })
  // The entry the panel shows, from everyone (a filter that hides it leaves the panel open).
  const person = people.find((p) => p.id === open)
  const handle = handles.find((h) => handleKey(h) === open)
  const entry: Entry | null = person
    ? { kind: 'person', p: person }
    : handle
      ? { kind: 'handle', h: handle }
      : null
  const filtered =
    query.trim() !== '' || brand !== 'all' || status !== 'all' || niche !== 'all' || size !== 'all'
  const count = people.filter((p) => !p.hidden).length + handles.filter((h) => !h.hidden).length

  /** Marks the entry's accounts "Not a creator" (or takes the mark away), with an Undo. */
  const mark = (e: Entry, on: boolean) => {
    const orgId = e.kind === 'person' ? e.p.orgId : e.h.orgId
    const accounts =
      e.kind === 'person' ? e.p.accounts : [{ platform: 'instagram' as const, handle: e.h.handle }]
    markNotCreator(orgId, accounts, on)
    closePerson()
    setUndo({
      text: on ? `${entryName(e)} is hidden` : `${entryName(e)} is back`,
      run: () => markNotCreator(orgId, accounts, !on),
    })
  }

  const { categories, tags } = nichesOf(people.filter((p) => !p.hidden))
  const options = {
    brand: [
      { value: 'all', label: 'All brands' },
      ...brands.map((b) => ({ value: b.id, label: b.name })),
    ],
    niche: [
      { value: 'all', label: 'Any niche' },
      ...categories.map((c) => ({ value: `cat:${c}`, label: CATEGORY_NAME[c] })),
      ...tags.map((t) => ({ value: `tag:${t}`, label: `#${t}`, group: 'Tags' })),
    ],
    size: [
      { value: 'all', label: 'Any followers' },
      ...SIZES.map((s) => ({ value: s.value, label: s.label })),
    ],
    status: [
      { value: 'all', label: 'Any status' },
      ...STATUSES.map((s) => ({ value: s, label: STATUS_NAME[s] })),
      { value: 'hidden', label: 'Not creators' },
    ],
    sort: [
      { value: 'name', label: 'By name' },
      { value: 'followers', label: 'By followers' },
      { value: 'engagement', label: 'By engagement' },
    ],
  }
  const set = {
    brand: setBrand,
    niche: setNiche,
    size: (v: string) => setSize(v as SizeFilter),
    status: (v: string) => setStatus(v as StatusFilter),
    sort: (v: string) => setSort(v as Sort),
  }
  const values = { brand, niche, size, status, sort }
  const company = remote ? orgOf(current.id) : 'demo'

  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-[1120px] flex-col px-10 pb-24 max-md:px-4">
        <div className="flex flex-col gap-6 pt-8 pb-7 max-md:gap-5 max-md:pt-4">
          <div className="flex items-end justify-between gap-6">
            <h1 className="font-display text-[40px] leading-none tracking-[-0.035em] max-md:text-[30px]">
              Creators
              <span className="ml-3 align-middle font-sans text-[15px] tracking-normal text-ink-4 tabular-nums">
                {loaded ? count : ''}
              </span>
            </h1>
            {company && (
              <button
                type="button"
                onClick={() => {
                  // A panel opened after the import reads the person again.
                  if (open) closePerson()
                  setImporting(true)
                }}
                className="h-9 shrink-0 rounded-full px-4 text-[13.5px] whitespace-nowrap text-ink-2 shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Import sheet
              </button>
            )}
          </div>
          {/* On a phone: the search on its own line, the lists side by side under it. */}
          <div className="flex flex-wrap items-center gap-2 max-md:grid max-md:grid-cols-2">
            <label className="relative max-md:col-span-2">
              <span className="sr-only">Search creators</span>
              <SearchGlyph />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="h-9 w-[200px] rounded-full bg-surface-2 pr-8 pl-9 text-[13.5px] outline-none placeholder:text-ink-5 focus:bg-surface max-md:w-full [&::-webkit-search-cancel-button]:hidden"
              />
              {query !== '' && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  className="bb-pop absolute top-1/2 right-2 flex size-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <CloseIcon size={8} />
                </button>
              )}
            </label>
            {look === 'b' ? (
              <FilterMenu options={options} values={values} set={set} />
            ) : (
              <>
                <Select label="Brand" value={brand} onChange={setBrand} options={options.brand} />
                <Select label="Niche" value={niche} onChange={setNiche} options={options.niche} />
                <Select label="Followers" value={size} onChange={set.size} options={options.size} />
                <Select
                  label="Status"
                  value={status}
                  onChange={set.status}
                  options={options.status}
                />
                <Select label="Sort" value={sort} onChange={set.sort} options={options.sort} />
              </>
            )}
          </div>
        </div>

        {!loaded ? (
          <p className="py-16 text-center text-[14px] text-ink-4">Loading…</p>
        ) : shown.length === 0 ? (
          <p className="py-16 text-center text-[14px] text-ink-4">
            {status === 'hidden'
              ? 'No accounts are hidden.'
              : filtered
                ? 'No one matches.'
                : 'No creators yet.'}
          </p>
        ) : (
          <Rows entries={shown} query={query} sort={sort} onOpen={openPerson} />
        )}
      </main>
      {entry && (
        <Panel
          entry={entry}
          look={look}
          leaving={leaving}
          onClose={closePerson}
          onMark={(on) => mark(entry, on)}
        />
      )}
      {importing && <ImportSheet org={company} onClose={() => setImporting(false)} />}
      {undo && (
        <div
          role="status"
          className="bb-pop fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 rounded-full bg-ink py-2 pr-2 pl-5 text-[13.5px] text-page shadow-sheet"
        >
          {undo.text}
          <button
            type="button"
            onClick={() => {
              undo.run()
              setUndo(null)
            }}
            className="h-8 rounded-full bg-page/15 px-4 font-medium transition-colors hover:bg-page/25"
          >
            Undo
          </button>
        </div>
      )}
    </div>
  )
}

// ── Parts ───────────────────────────────────────────────────────────────────────────────────

type Option = { value: string; label: string; group?: string }

/**
 * Look b: every filter and the sort behind one button, which counts the filters on. Each list is
 * a row of pills; a long one (the niches) scrolls in its own box.
 */
function FilterMenu({
  options,
  values,
  set,
}: {
  options: Record<'brand' | 'niche' | 'size' | 'status' | 'sort', Option[]>
  values: Record<'brand' | 'niche' | 'size' | 'status' | 'sort', string>
  set: Record<'brand' | 'niche' | 'size' | 'status' | 'sort', (v: string) => void>
}) {
  const [open, setOpen] = React.useState(false)
  const box = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', away)
    window.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', away)
      window.removeEventListener('keydown', key)
    }
  }, [open])
  const on = (['brand', 'niche', 'size'] as const).filter((k) => values[k] !== 'all').length
  const names = {
    brand: 'Brand',
    niche: 'Niche',
    size: 'Followers',
    status: 'Status',
    sort: 'Sort',
  }
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors ${on ? 'bg-ink text-page' : 'bg-surface-2 text-ink-2 hover:bg-surface'}`}
      >
        Filters
        {on > 0 && <span className="tabular-nums">{on}</span>}
        <ChevronIcon open={open} size={9} />
      </button>
      {open && (
        <div className="bb-pop absolute top-11 right-0 z-30 flex w-[380px] flex-col gap-4 rounded-[18px] bg-page p-4 shadow-sheet max-md:left-0 max-md:w-[calc(100vw-32px)]">
          {(['brand', 'niche', 'size', 'status', 'sort'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className={LABEL}>{names[k]}</span>
              <div
                className={`flex flex-wrap gap-1.5 ${k === 'niche' ? 'max-h-[132px] overflow-y-auto' : ''}`}
              >
                {options[k].map((o) => {
                  const chosen = values[k] === o.value
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => set[k](o.value)}
                      className={`h-7 rounded-full px-3 text-[12.5px] transition-colors ${chosen ? 'bg-ink text-page' : 'bg-surface-2 text-ink-3 hover:text-ink'}`}
                    >
                      {o.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function SearchGlyph() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 16 16"
      className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-4"
    >
      <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="m10.5 10.5 3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Option[]
}) {
  const plain = options.filter((o) => !o.group)
  const groups = [...new Set(options.flatMap((o) => (o.group ? [o.group] : [])))]
  return (
    <label className="relative flex min-w-0 items-center">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 max-w-[176px] min-w-0 cursor-pointer appearance-none truncate rounded-full bg-surface-2 pr-8 pl-3.5 text-[13.5px] text-ink-2 outline-none hover:bg-surface focus:bg-surface max-md:w-full max-md:pr-6 max-md:pl-3"
      >
        {plain.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {options
              .filter((o) => o.group === g)
              .map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3 text-ink-4 max-md:right-2.5">
        <ChevronIcon open={false} size={9} />
      </span>
    </label>
  )
}

/** A person's picture, or their initials on the app's avatar colour. */
function Avatar({ person, size }: { person: RosterPerson; size: number }) {
  const picture = pictureOf(person)
  return (
    <ProfilePicture
      src={picture ?? undefined}
      size={size}
      className="rounded-full shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.36),
          background: 'var(--avatar)',
          color: 'var(--avatar-ink)',
        }}
      >
        {initialsOf(person.name)}
      </span>
    </ProfilePicture>
  )
}

/** A saved handle's picture, or the initials of its name (else of its handle). */
function HandleAvatar({ h, size }: { h: SavedHandle; size: number }) {
  return (
    <ProfilePicture
      src={h.picture ?? undefined}
      size={size}
      className="rounded-full shadow-[inset_0_0_0_1px_var(--line)]"
    >
      <span
        aria-hidden="true"
        className="flex shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          width: size,
          height: size,
          fontSize: Math.round(size * 0.36),
          background: 'var(--avatar)',
          color: 'var(--avatar-ink)',
        }}
      >
        {initialsOf(h.name ?? h.handle)}
      </span>
    </ProfilePicture>
  )
}

/** Line two of a saved handle: its platform and handle, or the platform alone until it is named. */
function HandleLine({ h }: { h: SavedHandle }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-4">
      <span className="truncate">{h.name ? `@${h.handle}` : 'Instagram'}</span>
      <PlatformLogo platform="ig" size={11} />
    </span>
  )
}

function Logo({ platform, size = 12 }: { platform: RosterAccount['platform']; size?: number }) {
  const key = LOGO[platform]
  return key ? (
    <PlatformLogo platform={key} size={size} />
  ) : (
    <span className="font-mono text-[9.5px] leading-none font-medium tracking-tight">XHS</span>
  )
}

/** The main handle, with the logo of each platform the person is on. */
function Handle({ person }: { person: RosterPerson }) {
  const main = mainOf(person)
  if (!main) return null
  const platforms = [...new Set(person.accounts.map((a) => a.platform))]
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-4">
      <span className="truncate">@{main.handle}</span>
      <span className="flex shrink-0 items-center gap-1">
        {platforms.map((p) => (
          <span key={p} title={PLATFORM_NAME[p]} className="flex">
            <Logo platform={p} size={11} />
          </span>
        ))}
      </span>
    </span>
  )
}

/** How many brand coins show before the row scrolls sideways. */
const BRANDS_SHOWN = 4
const BRAND_GAP = 4

/** The width the brand coins take: the same on every row, so the columns line up. */
const brandsWidth = (size: number) => BRANDS_SHOWN * size + (BRANDS_SHOWN - 1) * BRAND_GAP

/**
 * The brands a person works with, as coins side by side. Past four, the row scrolls sideways
 * (a thin, quiet bar) and fades at the edge where more wait. `end` puts a short row at the right.
 */
function Brands({ ids, size = 18, end = false }: { ids: string[]; size?: number; end?: boolean }) {
  const { brands } = useBrand()
  // In the switcher's order, so the same brand sits in the same place on every row.
  const named = brands.filter((b) => ids.includes(b.id))
  const row = React.useRef<HTMLSpanElement>(null)
  const [fade, setFade] = React.useState({ left: false, right: false })
  const measure = React.useCallback(() => {
    const el = row.current
    if (!el) return
    const left = el.scrollLeft > 1
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
    setFade((f) => (f.left === left && f.right === right ? f : { left, right }))
  }, [])
  React.useLayoutEffect(measure, [measure, named.length])
  const mask =
    fade.left || fade.right
      ? `linear-gradient(to right, ${fade.left ? 'transparent, black 14px' : 'black'}, ${fade.right ? 'black calc(100% - 14px), transparent' : 'black'})`
      : undefined
  return (
    <span
      ref={row}
      onScroll={measure}
      role={named.length > 0 ? 'img' : undefined}
      aria-label={named.map((b) => b.name).join(', ') || undefined}
      className="flex shrink-0 items-center overflow-x-auto overscroll-x-contain [scrollbar-color:var(--line-strong)_transparent] [scrollbar-width:thin]"
      style={{ width: brandsWidth(size), gap: BRAND_GAP, maskImage: mask, WebkitMaskImage: mask }}
    >
      {named.map((b, i) => (
        <span
          key={b.id}
          className={`flex shrink-0 ${end && i === 0 ? 'ms-auto' : ''}`}
          title={b.name}
        >
          <BrandMark brandId={b.id} size={size} />
        </span>
      ))}
    </span>
  )
}

// ── The list ────────────────────────────────────────────────────────────────────────────────

/**
 * A row: picture, name and handle, then followers and brands, in columns on a wide screen and
 * stacked at the end on a phone.
 */
const ROW =
  'grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-x-3 rounded-[12px] px-2 py-3 text-left outline-none transition-[background-color,transform] duration-200 hover:bg-surface-2 focus-visible:bg-surface-2 active:scale-[0.99] active:bg-surface-2 md:grid-cols-[44px_minmax(0,1fr)_88px_92px] md:gap-x-4 md:px-3'

function RowEnd({ e, sort, ids }: { e: Entry; sort: Sort; ids: string[] }) {
  const reach = entryReach(e)
  const text = sort === 'engagement' ? rateOf(reach.engagement) : followersOf(reach.followers)
  return (
    <span className="flex flex-col items-end gap-1 md:contents">
      <span className="text-[14px] text-ink-2 tabular-nums md:text-right">
        {text === '' ? <span className="text-ink-5">–</span> : text}
      </span>
      <Brands ids={ids} size={20} end />
    </span>
  )
}

function Rows({
  entries,
  query,
  sort,
  onOpen,
}: {
  entries: Entry[]
  query: string
  sort: Sort
  onOpen: (id: string) => void
}) {
  return (
    <ul className="-mx-2 flex flex-col">
      {entries.map((e, i) => (
        <li
          key={entryKey(e)}
          className="bb-card-in border-t border-line first:border-t-0"
          style={{ animationDelay: `${Math.min(i, 12) * 24}ms` }}
        >
          {e.kind === 'handle' ? (
            <RowHandle h={e.h} sort={sort} onOpen={onOpen} />
          ) : (
            <RowPerson p={e.p} query={query} sort={sort} onOpen={onOpen} />
          )}
        </li>
      ))}
    </ul>
  )
}

function RowPerson({
  p,
  query,
  sort,
  onOpen,
}: {
  p: RosterPerson
  query: string
  sort: Sort
  onOpen: (id: string) => void
}) {
  // A search that finds the person by a tag shows that tag, so the row says why it is there.
  const tag = matchedTag(p, query)
  return (
    <button type="button" onClick={() => onOpen(p.id)} className={ROW}>
      <Avatar person={p} size={40} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[15px] font-medium">{p.name}</span>
        <span className="flex min-w-0 items-center gap-2">
          <Handle person={p} />
          {tag && (
            <span className="shrink-0 rounded-full bg-surface-2 px-2 py-px text-[12px] text-ink-3">
              {tag}
            </span>
          )}
        </span>
      </span>
      <RowEnd e={{ kind: 'person', p }} sort={sort} ids={p.brands} />
    </button>
  )
}

function RowHandle({
  h,
  sort,
  onOpen,
}: {
  h: SavedHandle
  sort: Sort
  onOpen: (key: string) => void
}) {
  return (
    <button type="button" onClick={() => onOpen(handleKey(h))} className={ROW}>
      <HandleAvatar h={h} size={40} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={`truncate text-[15px] font-medium ${h.name ? '' : 'text-ink-2'}`}>
          {h.name ?? h.handle}
        </span>
        <HandleLine h={h} />
      </span>
      <RowEnd e={{ kind: 'handle', h }} sort={sort} ids={h.brands} />
    </button>
  )
}

// ── The person ──────────────────────────────────────────────────────────────────────────────

function Panel({
  entry,
  look,
  leaving,
  onClose,
  onMark,
}: {
  entry: Entry
  look: Look
  leaving: boolean
  onClose: () => void
  /** Marks the entry "Not a creator" (true), or takes the mark away. */
  onMark: (on: boolean) => void
}) {
  const close = React.useEffectEvent(onClose)
  const panel = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // A field being typed in saves on blur: it blurs before the panel goes.
      const field = document.activeElement
      if (field instanceof HTMLElement && panel.current?.contains(field)) field.blur()
      close()
    }
    window.addEventListener('keydown', onKey)
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [])
  const wide = look === 'c' && entry.kind === 'person'

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className={`${leaving ? 'bb-fade-out' : 'bb-fade'} absolute inset-0 bg-ink/10`}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={entryName(entry)}
        tabIndex={-1}
        className={`${leaving ? 'bb-sheet-out max-md:bb-push-out' : 'bb-sheet max-md:bb-push'} relative flex h-full ${wide ? 'w-[840px]' : 'w-[460px]'} max-w-full flex-col overflow-y-auto bg-page shadow-sheet outline-none`}
      >
        <div className="flex justify-end px-4 pt-4">
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon size={10} />
          </button>
        </div>
        {entry.kind === 'person' ? (
          <PersonBody key={entry.p.id} person={entry.p} look={look} onMark={onMark} />
        ) : (
          <HandleBody key={handleKey(entry.h)} h={entry.h} onMark={onMark} />
        )}
      </div>
    </div>,
    document.body,
  )
}

/** The panel's last line: "Not a creator", or for one that is hidden, the way back. */
function MarkButton({ hidden, onMark }: { hidden: boolean; onMark: (on: boolean) => void }) {
  return (
    <div className="border-t border-line pt-5">
      <button
        type="button"
        onClick={() => onMark(!hidden)}
        className="text-[13px] text-ink-4 transition-colors hover:text-ink"
      >
        {hidden ? 'Show as a creator again' : 'Not a creator'}
      </button>
    </div>
  )
}

function PersonBody({
  person,
  look,
  onMark,
}: {
  person: RosterPerson
  look: Look
  onMark: (on: boolean) => void
}) {
  const { brands, brand: current } = useBrand()
  const orgOf = useOrgOf()
  // Only the person's own company's brands can be linked.
  const theirs = brands.filter((b) => !remote || orgOf(b.id) === person.orgId)
  const [tab, setTab] = React.useState<'profile' | 'engagements' | 'contact'>('profile')

  const head = (
    <div className="flex flex-col items-start gap-4">
      <Avatar person={person} size={72} />
      <div className="flex w-full flex-col gap-3">
        <NameField person={person} />
        <Tags person={person} />
      </div>
    </div>
  )
  const status = (
    <div role="radiogroup" aria-label="Status" className="flex gap-1.5">
      {STATUSES.map((s) => {
        const on = shownStatus(person.status) === s
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && editPerson(person.id, { status: s })}
            className={`h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors ${on ? 'bg-ink text-page' : 'bg-surface-2 text-ink-3 hover:text-ink'}`}
          >
            {STATUS_NAME[s]}
          </button>
        )
      })}
    </div>
  )
  const linked = theirs.filter((b) => person.brands.includes(b.id))
  const brandsPart = (
    <Section title="Brands">
      {linked.length === 0 ? (
        <span className="text-[13.5px] text-ink-4">
          Linked by an engagement, or a post that tags them.
        </span>
      ) : (
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {linked.map((b) => (
            <span key={b.id} className="flex items-center gap-2">
              <BrandMark brandId={b.id} size={20} />
              <span className="text-[14px] text-ink">{b.name}</span>
            </span>
          ))}
        </div>
      )}
    </Section>
  )
  const profile = (
    <Section title="Profile">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">{status}</div>
        <Categories person={person} />
        <Details person={person} />
      </div>
    </Section>
  )
  const engagements = (
    <Engagements
      person={person}
      brands={theirs}
      defaultBrand={theirs.some((b) => b.id === current.id) ? current.id : null}
      titled={look !== 'b'}
    />
  )
  const notes = (
    <Section title="Notes">
      <NotesField person={person} />
    </Section>
  )
  const contact = <ContactFields person={person} />
  const mark = <MarkButton hidden={person.hidden === true} onMark={onMark} />

  if (look === 'b') {
    const tabs = [
      ['profile', 'Profile'],
      ['engagements', 'Engagements'],
      ['contact', 'Contact'],
    ] as const
    return (
      <div className="flex flex-col gap-6 px-8 pb-10">
        {head}
        <div role="tablist" aria-label="Creator" className="flex gap-5 border-b border-line">
          {tabs.map(([id, name]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 pb-2.5 text-[14px] transition-colors ${tab === id ? 'border-ink font-medium text-ink' : 'border-transparent text-ink-4 hover:text-ink'}`}
            >
              {name}
            </button>
          ))}
        </div>
        {tab === 'profile' && (
          <>
            {profile}
            <Accounts person={person} />
            {brandsPart}
          </>
        )}
        {tab === 'engagements' && engagements}
        {tab === 'contact' && (
          <>
            {contact}
            {notes}
          </>
        )}
        {mark}
      </div>
    )
  }
  if (look === 'c') {
    return (
      <div className="flex flex-col gap-8 px-8 pb-10">
        {head}
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-10 max-md:grid-cols-1">
          <div className="flex flex-col gap-8">
            {profile}
            <Accounts person={person} />
            {contact}
          </div>
          <div className="flex flex-col gap-8">
            {engagements}
            {brandsPart}
            {notes}
          </div>
        </div>
        {mark}
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-8 px-8 pb-10">
      {head}
      {profile}
      <Accounts person={person} />
      {engagements}
      {brandsPart}
      {contact}
      {notes}
      {mark}
    </div>
  )
}

/**
 * The creator's tags as chips under the name, each with a quiet ×, and a field at the end that
 * adds one on Enter or when it is left. Escape empties the field and leaves the panel open.
 */
function Tags({ person }: { person: RosterPerson }) {
  const [draft, setDraft] = React.useState('')
  // Escape leaves the field by a blur, which would add what it held: it adds nothing.
  const cancelled = React.useRef(false)
  const tags = person.tags ?? []
  const add = () => {
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    const tag = tagOf(draft)
    if (tag) addTag(person.id, tag)
    if (tag || draft.trim() === '') type('')
  }
  // What the field holds, for a panel that goes while it holds a tag: it keeps it, as a blur would.
  const pending = React.useRef('')
  const type = (text: string) => {
    pending.current = text
    setDraft(text)
  }
  React.useEffect(
    () => () => {
      const tag = tagOf(pending.current)
      if (tag) addTag(person.id, tag)
    },
    [person.id],
  )
  const invalid = draft.trim() !== '' && tagOf(draft) === null
  return (
    <ul aria-label="Tags" className="flex flex-wrap items-center gap-1.5">
      {tags.map((t) => (
        <li
          key={t}
          className="bb-pop flex h-7 items-center gap-0.5 rounded-full bg-surface-2 pr-1 pl-3 text-[13px] text-ink-2"
        >
          {t}
          <button
            type="button"
            aria-label={`Remove ${t}`}
            onClick={() => dropTag(person.id, t)}
            className="flex size-5 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon size={7} />
          </button>
        </li>
      ))}
      <li className="flex">
        <input
          value={draft}
          onChange={(e) => type(e.target.value)}
          onBlur={add}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            } else if (e.key === 'Escape') {
              // Only the field: the panel stays.
              e.stopPropagation()
              cancelled.current = true
              type('')
              ;(e.target as HTMLInputElement).blur()
            }
          }}
          aria-label="Add a tag"
          aria-invalid={invalid}
          aria-describedby={invalid ? `tag-hint-${person.id}` : undefined}
          placeholder="Add tag"
          maxLength={40}
          className="h-7 w-[84px] rounded-full bg-transparent px-3 text-[13px] text-ink outline-none shadow-[inset_0_0_0_1px_var(--line)] transition-[width,background-color] duration-200 placeholder:text-ink-4 focus:w-[160px] focus:bg-surface-2 focus:shadow-none aria-invalid:text-fail-ink"
        />
        {invalid && (
          <span id={`tag-hint-${person.id}`} className="sr-only">
            Up to 30 letters or digits, with spaces, &amp;, &apos; or - between them
          </span>
        )}
      </li>
    </ul>
  )
}

/**
 * One of a creator's accounts, as a link to it on its platform: the platform's mark, the handle,
 * the platform and followers under it, and an arrow that leans out on hover.
 */
function AccountLink({
  platform,
  handle,
  followers,
  href,
}: {
  platform: RosterAccount['platform']
  handle: string
  followers: number | null
  href: string
}) {
  const where = PLATFORM_NAME[platform]
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`@${handle} on ${where}`}
      className="group flex items-center gap-3 rounded-[14px] bg-surface-2 px-3 py-2.5 transition-[background-color,transform] duration-200 outline-none hover:bg-surface focus-visible:bg-surface active:scale-[0.985]"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page text-ink shadow-[0_0_0_1px_var(--line)]">
        <Logo platform={platform} size={16} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14px] font-medium text-ink">@{handle}</span>
        <span className="text-[12.5px] text-ink-4 tabular-nums">
          {where}
          {followers != null && ` · ${followersOf(followers)} followers`}
        </span>
      </span>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-4 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink">
        <ArrowUpRightIcon size={11} />
      </span>
    </a>
  )
}

/** A saved collaborator no one on the roster holds: its name for the company, its account. */
function HandleBody({ h, onMark }: { h: SavedHandle; onMark: (on: boolean) => void }) {
  const { brands } = useBrand()
  const named = brands.filter((b) => h.brands.includes(b.id))
  return (
    <div className="flex flex-col gap-8 px-8 pb-10">
      <div className="flex flex-col items-start gap-1.5">
        <HandleAvatar h={h} size={72} />
        <span className="h-2.5" />
        <HandleNameField h={h} />
        <span className="text-[13.5px] text-ink-4">Not on the roster</span>
      </div>

      <section className="flex flex-col gap-2">
        <span className={LABEL}>Accounts</span>
        <AccountLink
          platform="instagram"
          handle={h.handle}
          followers={h.followers}
          href={`https://www.instagram.com/${encodeURIComponent(h.handle)}/`}
        />
      </section>

      <section className="flex flex-col gap-1">
        <span className={`${LABEL} pb-1.5`}>Brands</span>
        {named.map((b) => (
          <div key={b.id} className="flex items-center gap-3 py-1.5">
            <BrandMark brandId={b.id} size={22} />
            <span className="flex-1 text-[14px] text-ink">{b.name}</span>
          </div>
        ))}
      </section>
      <MarkButton hidden={h.hidden === true} onMark={onMark} />
    </div>
  )
}

/**
 * A saved handle's name for the company, edited in place; saved when the field is left. An empty
 * field takes the name away, and the handle shows instead.
 */
function HandleNameField({ h }: { h: SavedHandle }) {
  const [name, setName] = React.useState(h.name ?? '')
  const save = () => {
    const next = name.trim()
    if (next !== (h.name ?? '')) nameHandle(h.orgId, h.handle, next || null)
    setName(next)
  }
  return (
    <input
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      aria-label="Name"
      placeholder={h.handle}
      maxLength={200}
      className="-mx-1 w-full rounded-[8px] bg-transparent px-1 font-display text-[28px] leading-tight tracking-[-0.03em] outline-none placeholder:text-ink-4 hover:bg-surface-2 focus:bg-surface-2"
    />
  )
}

/** The name, edited in place; saved when the field is left with a name that changed. */
function NameField({ person }: { person: RosterPerson }) {
  const [name, setName] = React.useState(person.name)
  const save = () => {
    const next = name.trim()
    if (next && next !== person.name) editPerson(person.id, { name: next })
    else setName(person.name)
  }
  return (
    <input
      value={name}
      onChange={(e) => setName(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      aria-label="Name"
      maxLength={120}
      className="-mx-1 w-full rounded-[8px] bg-transparent px-1 font-display text-[28px] leading-tight tracking-[-0.03em] outline-none hover:bg-surface-2 focus:bg-surface-2"
    />
  )
}

/** The team's notes on the person, never published; saved when the field is left. */
function NotesField({ person }: { person: RosterPerson }) {
  const { notes, failed, retry } = useNotes(person)
  if (failed)
    return (
      <p className="text-[13.5px] text-ink-4">
        Couldn’t load the notes.{' '}
        <button type="button" onClick={retry} className="text-ink underline underline-offset-2">
          Try again
        </button>
      </p>
    )
  if (notes === null)
    return <div aria-hidden="true" className="h-[88px] rounded-[12px] bg-surface-2" />
  return <NotesInput person={person} saved={notes} />
}

function NotesInput({ person, saved }: { person: RosterPerson; saved: string }) {
  const [notes, setNotes] = React.useState(saved)
  const was = React.useRef(saved)
  const field = React.useRef<HTMLTextAreaElement>(null)
  // The field grows with what it holds.
  React.useLayoutEffect(() => {
    const el = field.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [notes])
  return (
    <textarea
      ref={field}
      value={notes}
      onChange={(e) => setNotes(e.target.value)}
      onBlur={() => {
        if (notes === was.current) return
        was.current = notes
        editPerson(person.id, { notes })
      }}
      aria-label="Notes"
      placeholder="Rates, replies, who to ask…"
      rows={3}
      maxLength={20000}
      className="min-h-[88px] resize-none rounded-[12px] bg-surface-2 px-3.5 py-3 text-[14px] leading-[1.5] whitespace-pre-wrap outline-none placeholder:text-ink-5 focus:bg-surface"
    />
  )
}
