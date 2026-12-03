'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { CheckIcon, CloseIcon, PlusIcon } from '@/components/icons'
import { ProfilePicture } from '@/components/profile-picture'
import { useMenu } from '@/components/use-menu'
import type { RosterPerson } from '@/data/roster'
import { useBrand } from '@/features/schedule/posts-store'
import { remote } from '@/lib/remote'

import {
  followersOf,
  keptBrandsOf,
  pictureOf,
  rateOf,
  reachAccountOf,
  reachOf,
  STATUS_NAME,
  shownStatus,
  tagOf,
} from './model'
import { initialsOf } from './people'
import {
  Accounts,
  ADD,
  Categories,
  ContactFields,
  Details,
  Engagements,
  type Look,
  LookContext,
  REMOVE_BADGE,
  REMOVE_INLINE,
  Row,
  Section,
} from './person-parts'
import {
  addTag,
  dropTag,
  editPerson,
  linkBrand,
  unlinkBrand,
  useEngagements,
  useNotes,
  useOrgOf,
} from './roster-store'

/**
 * A creator's side panel, in three looks for the owner to pick one (`?look=a|b|c`; none is a).
 * Each keeps one order: who they are (picture, name, the key numbers), the brands they work with
 * (added from a menu of the company's brands, removed on hover or in the menu), then the details.
 * Status, categories and tags read as three kinds: a switch, filled chips, and plain `#` words.
 *
 * - a: a compact head, the brands as a line of logos and names, the profile as labelled rows.
 * - b: a centred head with three numbers, the brands as logo tiles, the profile stacked.
 * - c: cards: the head with its numbers, the brands as a list, the profile as labelled rows.
 */

export const LOOKS: Look[] = ['a', 'b', 'c']

/** The look a page address asks for; a, when it asks for none or for one that is not there. */
export function lookOf(search: string): Look {
  const v = new URLSearchParams(search).get('look')
  return v === 'b' || v === 'c' ? v : 'a'
}

/** The statuses to set: a prospect counts as active (`shownStatus`). */
const STATUSES = ['active', 'past'] as const

/** A person's picture, or their initials on the app's avatar colour. */
export function Avatar({ person, size }: { person: RosterPerson; size: number }) {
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

/** The panel's last line: "Not a creator", or for one that is hidden, the way back. */
export function MarkButton({ hidden, onMark }: { hidden: boolean; onMark: (on: boolean) => void }) {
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

export function PersonBody({
  person,
  onMark,
}: {
  person: RosterPerson
  onMark: (on: boolean) => void
}) {
  // The panel opens on a press, so the address is there; it stays the same while it is open.
  const [look] = React.useState(() =>
    typeof window === 'undefined' ? 'a' : lookOf(window.location.search),
  )
  const { brands, brand: current } = useBrand()
  const orgOf = useOrgOf()
  // Only the person's own company's brands can be linked.
  const theirs = brands.filter((b) => !remote || orgOf(b.id) === person.orgId)

  const engagements = (
    <Engagements
      person={person}
      brands={theirs}
      defaultBrand={theirs.some((b) => b.id === current.id) ? current.id : null}
    />
  )
  const rest = (
    <>
      <Accounts person={person} />
      {engagements}
      <ContactFields person={person} />
      <Section title="Notes">
        <NotesField person={person} />
      </Section>
      <MarkButton hidden={person.hidden === true} onMark={onMark} />
    </>
  )

  return (
    <LookContext.Provider value={look}>
      <div data-look={look} className="flex flex-col gap-8 px-8 pb-10 max-md:px-5">
        {look === 'a' && (
          <>
            <div className="flex flex-col gap-5">
              <HeadA person={person} />
              <BrandsLine person={person} brands={theirs} />
            </div>
            <Section title="Profile">
              <div className="flex flex-col gap-1">
                <Row label="Status">
                  <StatusSwitch person={person} />
                </Row>
                <Row label="Categories">
                  <Categories person={person} />
                </Row>
                <Row label="Tags">
                  <Tags person={person} />
                </Row>
                <Details person={person} />
              </div>
            </Section>
            {rest}
          </>
        )}
        {look === 'b' && (
          <>
            <HeadB person={person} />
            <BrandsTiles person={person} brands={theirs} />
            <Section title="About">
              <div className="flex flex-col gap-3">
                <StatusSwitch person={person} />
                <Categories person={person} />
                <Tags person={person} />
                <Details person={person} />
              </div>
            </Section>
            {rest}
          </>
        )}
        {look === 'c' && (
          <>
            <HeadC person={person} />
            <BrandsCard person={person} brands={theirs} />
            <div className="flex flex-col gap-2 rounded-[18px] p-4 pt-3 shadow-[inset_0_0_0_1px_var(--line)]">
              <Section title="About">
                <div className="flex flex-col gap-1">
                  <Row label="Status">
                    <StatusSwitch person={person} />
                  </Row>
                  <Row label="Categories">
                    <Categories person={person} />
                  </Row>
                  <Row label="Tags">
                    <Tags person={person} />
                  </Row>
                  <Details person={person} />
                </div>
              </Section>
            </div>
            {rest}
          </>
        )}
      </div>
    </LookContext.Provider>
  )
}

// ── The head ──────────────────────────────────────────────────────────────────────────────────

/** The key numbers: the largest account's followers and rate, and the engagements on record. */
function useNumbers(person: RosterPerson) {
  const reach = reachOf(person)
  const list = useEngagements(person)
  return {
    // The account the numbers are of, so a handle never takes another account's numbers.
    handle: reachAccountOf(person)?.handle ?? null,
    followers: followersOf(reach.followers),
    rate: rateOf(reach.engagement),
    engagements: list === null ? '' : String(list.length),
  }
}

/** "@winewithclara · 22K followers · 1.2% ER": what is known, in one quiet line. */
function MetaLine({ person, center = false }: { person: RosterPerson; center?: boolean }) {
  const n = useNumbers(person)
  const parts = [
    n.handle && `@${n.handle}`,
    n.followers && `${n.followers} followers`,
    n.rate && `${n.rate} ER`,
  ].filter(Boolean)
  if (parts.length === 0) return null
  return (
    <p className={`truncate text-[13.5px] text-ink-4 tabular-nums ${center ? 'text-center' : ''}`}>
      {parts.join(' · ')}
    </p>
  )
}

/** The handle of the account the numbers are of, under the name. */
function Handle({ person }: { person: RosterPerson }) {
  const { handle } = useNumbers(person)
  return handle ? <p className="truncate text-[13.5px] text-ink-4">@{handle}</p> : null
}

/** Three numbers side by side, each over its word; a dash for one not known. */
function Numbers({ person }: { person: RosterPerson }) {
  const n = useNumbers(person)
  const cells = [
    { label: 'Followers', value: n.followers },
    { label: 'ER', value: n.rate },
    { label: 'Engagements', value: n.engagements },
  ]
  return (
    <dl className="grid grid-cols-3 divide-x divide-line">
      {cells.map((c) => (
        <div key={c.label} className="flex flex-col items-center gap-0.5 px-2">
          <dt className="text-[11.5px] text-ink-4 max-md:text-[11px]">{c.label}</dt>
          <dd className="text-[17px] font-semibold text-ink tabular-nums">
            {c.value || <span className="text-ink-5">–</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function HeadA({ person }: { person: RosterPerson }) {
  return (
    <div className="flex items-center gap-4">
      <Avatar person={person} size={64} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <NameField person={person} />
        <MetaLine person={person} />
      </div>
    </div>
  )
}

function HeadB({ person }: { person: RosterPerson }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Avatar person={person} size={88} />
      <div className="flex w-full flex-col items-center gap-0.5">
        <NameField person={person} center />
        <Handle person={person} />
      </div>
      <div className="w-full pt-2">
        <Numbers person={person} />
      </div>
    </div>
  )
}

function HeadC({ person }: { person: RosterPerson }) {
  return (
    <div className="flex flex-col gap-4 rounded-[18px] bg-surface-2 p-4">
      <div className="flex items-center gap-3.5">
        <Avatar person={person} size={56} />
        <div className="flex min-w-0 flex-1 flex-col">
          <NameField person={person} />
          <Handle person={person} />
        </div>
      </div>
      <div className="rounded-[12px] bg-page py-3">
        <Numbers person={person} />
      </div>
    </div>
  )
}

// ── Brands ────────────────────────────────────────────────────────────────────────────────────

type Brand = { id: string; name: string }

/** What every look of the brands needs: the linked brands in the switcher's order, the kept ones. */
function useLinked(person: RosterPerson, brands: Brand[]) {
  const list = useEngagements(person)
  const kept = new Set(keptBrandsOf(person, list))
  return { linked: brands.filter((b) => person.brands.includes(b.id)), kept }
}

const KEPT_HINT = 'An engagement or a post links this brand'

/**
 * The add control and its menu: every brand of the company, with its logo, ticked when linked.
 * A press on an unticked brand adds it, on a ticked one removes it; a brand an engagement or a
 * post keeps is ticked and cannot be pressed. The menu stays open for more; Escape or a press
 * outside closes it, and Escape leaves the panel open.
 */
function BrandAdd({
  person,
  brands,
  kept,
  align = 'left',
  label = 'Add brand',
  className = '',
  anchored = true,
}: {
  person: RosterPerson
  brands: Brand[]
  kept: Set<string>
  align?: 'left' | 'right'
  label?: string
  className?: string
  /** False: the menu opens under the nearest box with a position, not under the button. */
  anchored?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const menu = React.useRef<HTMLDivElement>(null)
  const close = React.useCallback(() => setOpen(false), [])
  useMenu(open, close, root)
  // A menu with no rows takes the focus itself, so its Escape closes only the menu.
  React.useEffect(() => {
    if (open && brands.length === 0) menu.current?.focus()
  }, [open, brands.length])
  return (
    <div ref={root} className={`${anchored ? 'relative' : ''} ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label === 'Add brand' ? undefined : 'Add brand'}
        onClick={() => setOpen((o) => !o)}
        className={`${ADD} ${align === 'left' ? '-ml-2.5' : '-mr-2.5'}`}
      >
        <PlusIcon size={10} />
        {label}
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          aria-label="Brands"
          tabIndex={-1}
          onKeyDown={(e) => {
            // Tab leaves the menu, as in the brand switcher: it closes.
            if (e.key === 'Tab') return close()
            if (e.key !== 'Escape') return
            // Only the menu: the panel stays.
            e.stopPropagation()
            close()
          }}
          className={`bb-menu absolute top-full z-30 mt-1.5 flex w-[264px] max-w-[calc(100vw-40px)] flex-col rounded-[12px] bg-page p-1.5 shadow-pop ${align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right'}`}
        >
          <span className="px-2.5 pt-2 pb-1.5 font-mono text-[10.5px] tracking-[0.06em] text-ink-4">
            BRANDS
          </span>
          {brands.length === 0 && (
            <span className="px-2.5 pb-2 text-[13px] text-ink-4">Your company has no brands</span>
          )}
          {brands.map((b) => {
            const on = person.brands.includes(b.id)
            const locked = on && kept.has(b.id)
            return (
              <button
                key={b.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                aria-disabled={locked || undefined}
                tabIndex={-1}
                title={locked ? KEPT_HINT : undefined}
                onClick={() => {
                  if (locked) return
                  if (on) unlinkBrand(person.id, b.id)
                  else linkBrand(person.id, b.id)
                }}
                className="flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-left text-[14px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface aria-disabled:cursor-default aria-disabled:hover:bg-transparent"
              >
                <BrandMark brandId={b.id} size={24} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{b.name}</span>
                  {locked && (
                    <span className="truncate text-[11.5px] text-ink-4">
                      From an engagement or a post
                    </span>
                  )}
                </span>
                <span
                  className={`transition-opacity ${on ? 'opacity-100' : 'opacity-0'} ${locked ? 'text-ink-4' : 'text-ink'}`}
                >
                  <CheckIcon size={13} />
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** A remove control for a linked brand; none for a kept one. */
function RemoveBrand({
  person,
  brand,
  className,
}: {
  person: RosterPerson
  brand: Brand
  className: string
}) {
  return (
    <button
      type="button"
      aria-label={`Remove ${brand.name}`}
      onClick={() => unlinkBrand(person.id, brand.id)}
      className={className}
    >
      <CloseIcon size={7} />
    </button>
  )
}

/** Look a: logos and names in a line under the head, the add control at its end. */
function BrandsLine({ person, brands }: { person: RosterPerson; brands: Brand[] }) {
  const { linked, kept } = useLinked(person, brands)
  return (
    <ul aria-label="Brands" className="relative flex flex-wrap items-center gap-x-1 gap-y-1.5">
      {linked.map((b) => (
        <li
          key={b.id}
          tabIndex={-1}
          title={kept.has(b.id) ? KEPT_HINT : undefined}
          className="group flex h-8 items-center gap-2 rounded-full py-1 pr-3 pl-1 outline-none"
        >
          <span className="relative flex">
            <BrandMark brandId={b.id} size={24} />
            {!kept.has(b.id) && <RemoveBrand person={person} brand={b} className={REMOVE_BADGE} />}
          </span>
          <span className="text-[14px] font-medium text-ink">{b.name}</span>
          {kept.has(b.id) && <span className="sr-only">. {KEPT_HINT}</span>}
        </li>
      ))}
      <li className="flex">
        <BrandAdd
          person={person}
          brands={brands}
          kept={kept}
          anchored={false}
          className={linked.length > 0 ? 'ml-2.5' : ''}
        />
      </li>
    </ul>
  )
}

/** Look b: a titled section of logo tiles, each with its name under it. */
function BrandsTiles({ person, brands }: { person: RosterPerson; brands: Brand[] }) {
  const { linked, kept } = useLinked(person, brands)
  return (
    <Section
      title="Brands"
      action={<BrandAdd person={person} brands={brands} kept={kept} align="right" label="Add" />}
    >
      {linked.length === 0 ? (
        <p className="text-[13.5px] text-ink-4">No brands yet</p>
      ) : (
        <ul aria-label="Brands" className="flex flex-wrap gap-x-2 gap-y-3">
          {linked.map((b) => (
            <li
              key={b.id}
              title={kept.has(b.id) ? KEPT_HINT : undefined}
              tabIndex={-1}
              className="group flex w-[76px] flex-col items-center gap-1.5 outline-none"
            >
              <span className="relative flex">
                <BrandMark brandId={b.id} size={44} />
                {!kept.has(b.id) && (
                  <RemoveBrand person={person} brand={b} className={REMOVE_BADGE} />
                )}
              </span>
              <span className="w-full truncate text-center text-[12.5px] text-ink-2">{b.name}</span>
              {kept.has(b.id) && <span className="sr-only">. {KEPT_HINT}</span>}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/** Look c: a card that lists the brands, one a line, and adds one at its foot. */
function BrandsCard({ person, brands }: { person: RosterPerson; brands: Brand[] }) {
  const { linked, kept } = useLinked(person, brands)
  return (
    <div className="flex flex-col rounded-[18px] p-4 pt-3 shadow-[inset_0_0_0_1px_var(--line)]">
      <Section title="Brands">
        {linked.length === 0 ? (
          <p className="text-[13.5px] text-ink-4">No brands yet</p>
        ) : (
          <ul aria-label="Brands" className="-mx-2 flex flex-col">
            {linked.map((b) => (
              <li
                key={b.id}
                tabIndex={-1}
                className="group flex h-11 items-center gap-3 rounded-[10px] px-2 outline-none transition-colors hover:bg-surface-2 focus-within:bg-surface-2"
              >
                <BrandMark brandId={b.id} size={28} />
                <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-ink">
                  {b.name}
                </span>
                {kept.has(b.id) ? (
                  <span className="text-[12px] text-ink-4 opacity-0 transition-opacity group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100">
                    From an engagement or a post
                  </span>
                ) : (
                  <RemoveBrand person={person} brand={b} className={REMOVE_INLINE} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <div className="pt-1.5">
        <BrandAdd person={person} brands={brands} kept={kept} />
      </div>
    </div>
  )
}

// ── Status and tags ───────────────────────────────────────────────────────────────────────────

/** The status as a two-way switch: it reads as a setting, not as a chip. */
function StatusSwitch({ person }: { person: RosterPerson }) {
  return (
    <div
      role="radiogroup"
      aria-label="Status"
      className="inline-flex self-start rounded-full bg-surface-2 p-0.5"
    >
      {STATUSES.map((s) => {
        const on = shownStatus(person.status) === s
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && editPerson(person.id, { status: s })}
            className={`h-7 rounded-full px-3.5 text-[13px] font-medium transition-[background-color,color,box-shadow] ${on ? 'bg-page text-ink shadow-[0_1px_2px_rgba(18,18,18,0.12)]' : 'text-ink-4 hover:text-ink'}`}
          >
            {STATUS_NAME[s]}
          </button>
        )
      })}
    </div>
  )
}

/**
 * The creator's tags as plain `#` words, each with a remove control on hover, and a field at the
 * end, in the add style, that adds one on Enter or when it is left. Escape empties the field and
 * leaves the panel open.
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
    <ul aria-label="Tags" className="-ml-2 flex flex-wrap items-center gap-x-0.5 gap-y-1">
      {tags.map((t) => (
        <li
          key={t}
          tabIndex={-1}
          className="bb-pop group relative flex h-7 items-center rounded-full px-2 text-[13.5px] text-ink-2 outline-none transition-colors before:pr-px before:text-ink-5 before:content-['#'] hover:bg-surface-2 focus-within:bg-surface-2"
        >
          {t}
          <button
            type="button"
            aria-label={`Remove ${t}`}
            onClick={() => dropTag(person.id, t)}
            className={REMOVE_BADGE}
          >
            <CloseIcon size={7} />
          </button>
        </li>
      ))}
      <li className="relative flex">
        <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ink-4">
          <PlusIcon size={10} />
        </span>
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
          placeholder="Tag"
          maxLength={40}
          className="h-7 w-[66px] rounded-full bg-transparent pr-2.5 pl-[26px] text-[13px] text-ink outline-none transition-[width,background-color] duration-200 placeholder:text-ink-4 hover:bg-surface-2 focus:w-[160px] focus:bg-surface-2 aria-invalid:text-fail-ink"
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

// ── Name and notes ────────────────────────────────────────────────────────────────────────────

/** The name, edited in place; saved when the field is left with a name that changed. */
function NameField({ person, center = false }: { person: RosterPerson; center?: boolean }) {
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
      className={`-mx-1 w-full min-w-0 rounded-[8px] bg-transparent px-1 font-display text-[26px] leading-tight tracking-[-0.03em] outline-none hover:bg-surface-2 focus:bg-surface-2 ${center ? 'text-center' : ''}`}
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
