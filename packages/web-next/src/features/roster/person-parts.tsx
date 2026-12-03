'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { ArrowUpRightIcon, ChevronIcon, CloseIcon, PencilIcon, PlusIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import type {
  Contact,
  CreatorCategory,
  Engagement,
  EngagementKind,
  Performance,
  RosterAccount,
  RosterPerson,
  Rsvp,
} from '@/data/roster'

import {
  byYear,
  CATEGORIES,
  CATEGORY_NAME,
  dayOf,
  followersOf,
  KIND_NAME,
  LOGO,
  PERFORMANCE_NAME,
  PLATFORM_NAME,
  profileUrl,
  rateOf,
  RSVP_NAME,
  statsDateOf,
} from './model'
import {
  addEngagement,
  dropAccount,
  dropEngagement,
  editEngagement,
  editPerson,
  saveAccount,
  saveContact,
  useContact,
  useEngagements,
} from './roster-store'

/**
 * The parts of a creator's panel (pack 1.28.0): their accounts with the stats, the sheet's fields,
 * their engagements and invitations by year, and their personal data. Each saves as it changes; a
 * text field saves when it is left. The panel (roster-page.tsx) places them.
 */

export const LABEL = 'text-[12px] font-medium text-ink-4'

/**
 * The panel's three looks (`?look=a|b|c`), for the owner to pick one. Each section's title takes
 * the look's one style.
 */
export type Look = 'a' | 'b' | 'c'
export const LookContext = React.createContext<Look>('a')

const TITLE: Record<Look, string> = {
  a: 'text-[13px] font-semibold text-ink',
  b: 'font-mono text-[10.5px] font-medium tracking-[0.08em] text-ink-4 uppercase',
  c: 'text-[13px] font-semibold text-ink',
}

/**
 * The one style of every "add" control in the panel: a quiet plus and a word, a soft fill on
 * hover and while what it opens is open.
 */
export const ADD =
  'inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-4 outline-none transition-colors hover:bg-surface-2 hover:text-ink focus-visible:bg-surface-2 focus-visible:text-ink aria-expanded:bg-surface-2 aria-expanded:text-ink'

export function AddButton({
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={`${ADD} ${className}`}>
      <PlusIcon size={10} />
      {children}
    </button>
  )
}

/**
 * A remove control that shows only on hover, or once the item holds the focus (a tap on a touch
 * screen focuses the item: give it `tabIndex={-1}`). It takes no room while hidden, and a tap
 * cannot reach it until it shows: the first tap on a phone only shows it.
 */
const REVEAL =
  'pointer-events-none opacity-0 transition-[opacity,color,background-color] group-focus-within:pointer-events-auto group-focus-within:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:opacity-100'
/** The remove control as a small badge on the item's corner: the item needs `relative group`. */
export const REMOVE_BADGE = `absolute -top-1.5 -right-1.5 z-10 flex size-[18px] items-center justify-center rounded-full bg-page text-ink-4 shadow-[0_0_0_1px_var(--line),0_1px_3px_rgba(18,18,18,0.1)] outline-none hover:text-ink ${REVEAL}`
/** The remove control at the end of a row: the row needs `group`. */
export const REMOVE_INLINE = `flex size-7 shrink-0 items-center justify-center rounded-full text-ink-4 outline-none hover:bg-page hover:text-ink ${REVEAL}`
const FIELD =
  'h-8 min-w-0 rounded-[8px] bg-transparent px-2 text-[14px] text-ink outline-none placeholder:text-ink-5 hover:bg-surface-2 focus:bg-surface-2'

export function Section({
  title,
  action,
  children,
}: {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h3 className={TITLE[React.useContext(LookContext)]}>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  )
}

/** A small round button for a section's action: add, edit. */
export function RoundButton({
  label,
  onClick,
  children,
  on = false,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
  on?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      title={label}
      onClick={onClick}
      className={`flex size-7 items-center justify-center rounded-full transition-colors ${on ? 'bg-ink text-page' : 'text-ink-4 hover:bg-surface-2 hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

/** Options as pills; pressing the chosen one again takes the choice away (null). */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T | null
  onChange: (value: T | null) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(on ? null : o.value)}
            className={`h-7 rounded-full px-3 text-[12.5px] font-medium transition-colors ${on ? 'bg-ink text-page' : 'bg-surface-2 text-ink-3 hover:text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Options as pills, any number on. */
function Many<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T[]
  onChange: (value: T[]) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value])}
            className={`h-7 rounded-full px-3 text-[12.5px] font-medium transition-colors ${on ? 'bg-ink text-page' : 'bg-surface-2 text-ink-3 hover:text-ink'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** A text field that saves when it is left with a value that changed. */
export function TextField({
  label,
  value,
  onSave,
  placeholder,
  maxLength,
  type = 'text',
  className = '',
}: {
  label: string
  value: string | null
  onSave: (value: string) => void
  placeholder?: string
  maxLength?: number
  type?: string
  className?: string
}) {
  const [text, setText] = React.useState(value ?? '')
  const was = React.useRef(value ?? '')
  React.useEffect(() => {
    // A change from elsewhere (an import, a reload) shows unless the field is being typed in.
    if ((value ?? '') !== was.current) {
      was.current = value ?? ''
      setText(value ?? '')
    }
  }, [value])
  return (
    <input
      type={type}
      value={text}
      aria-label={label}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const next = text.trim()
        if (next === was.current) return
        was.current = next
        onSave(next)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
      }}
      className={`${FIELD} ${className}`}
    />
  )
}

/**
 * One line of a list of fields: the label on the left, the value on the right. A value that wraps
 * (chips) keeps the label on its first line.
 */
export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_minmax(0,1fr)] items-start gap-3 py-0.5">
      <span className="flex min-h-8 items-center text-[13px] text-ink-4">{label}</span>
      <div className="flex min-h-8 min-w-0 items-center">{children}</div>
    </div>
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

// ── Categories ────────────────────────────────────────────────────────────────────────────────

/** The sheet's content categories: the chosen ones as chips, more from a "+" that lists the rest. */
export function Categories({ person }: { person: RosterPerson }) {
  const [adding, setAdding] = React.useState(false)
  const chosen = person.categories ?? []
  const set = (next: CreatorCategory[]) => editPerson(person.id, { categories: next })
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label="Categories" className="flex flex-wrap items-center gap-1.5">
        {chosen.map((c) => (
          <li
            key={c}
            tabIndex={-1}
            className="group relative flex h-7 items-center rounded-full bg-surface-2 px-3 text-[13px] font-medium text-ink-2 outline-none"
          >
            {CATEGORY_NAME[c]}
            <button
              type="button"
              aria-label={`Remove ${CATEGORY_NAME[c]}`}
              onClick={() => set(chosen.filter((x) => x !== c))}
              className={REMOVE_BADGE}
            >
              <CloseIcon size={7} />
            </button>
          </li>
        ))}
        {chosen.length < CATEGORIES.length && (
          <li className="flex">
            <AddButton
              aria-expanded={adding}
              aria-label="Add a category"
              onClick={() => setAdding((a) => !a)}
              className={chosen.length === 0 ? '-ml-2.5' : ''}
            >
              Category
            </AddButton>
          </li>
        )}
      </ul>
      {adding && (
        <div className="flex flex-wrap gap-1.5 rounded-[12px] bg-surface-2 p-2">
          {CATEGORIES.filter((c) => !chosen.includes(c)).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                set([...chosen, c])
                if (chosen.length + 1 === CATEGORIES.length) setAdding(false)
              }}
              className="h-7 rounded-full bg-page px-3 text-[12.5px] text-ink-2 transition-colors hover:text-ink"
            >
              {CATEGORY_NAME[c]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── The sheet's fields ────────────────────────────────────────────────────────────────────────

const PERFORMANCES = (['strong', 'average', 'weak'] as Performance[]).map((p) => ({
  value: p,
  label: PERFORMANCE_NAME[p],
}))
const YES_NO = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const

/**
 * The sheet's fields that hold a value; the empty ones wait behind one quiet "Add details",
 * which shows them all (and they stay while the panel shows this person).
 */
export function Details({ person }: { person: RosterPerson }) {
  const paid = person.paidBefore == null ? null : person.paidBefore ? 'yes' : 'no'
  const [all, setAll] = React.useState(false)
  const shown = {
    paid: all || paid !== null,
    rate: all || !!person.rate,
    performance: all || !!person.performance,
    country: all || !!person.country,
  }
  const hidden = Object.values(shown).some((v) => !v)
  return (
    <div className="flex flex-col gap-1">
      {shown.paid && (
        <Row label="Paid before">
          <Choice
            label="Paid collab before"
            options={YES_NO}
            value={paid}
            onChange={(v) => editPerson(person.id, { paidBefore: v === null ? null : v === 'yes' })}
          />
        </Row>
      )}
      {shown.rate && (
        <Row label="Fee or barter">
          <TextField
            label="Fee or barter value"
            value={person.rate ?? null}
            placeholder="$500, dinner for two…"
            maxLength={200}
            onSave={(v) => editPerson(person.id, { rate: v || null })}
            className="-mx-2 w-[calc(100%+16px)]"
          />
        </Row>
      )}
      {shown.performance && (
        <Row label="Performance">
          <Choice
            label="Performance"
            options={PERFORMANCES}
            value={person.performance ?? null}
            onChange={(v) => editPerson(person.id, { performance: v })}
          />
        </Row>
      )}
      {shown.country && (
        <Row label="Country">
          <TextField
            label="Country"
            value={person.country ?? null}
            placeholder="Singapore"
            maxLength={60}
            onSave={(v) => editPerson(person.id, { country: v || null })}
            className="-mx-2 w-[calc(100%+16px)]"
          />
        </Row>
      )}
      {hidden && (
        <AddButton onClick={() => setAll(true)} className="-ml-2.5 self-start">
          Add details
        </AddButton>
      )}
    </div>
  )
}

// ── Accounts ──────────────────────────────────────────────────────────────────────────────────

/** "41K followers · 2.4% ER": what is known of an account's stats. */
function statsLine(a: RosterAccount): string {
  return [
    a.followers != null && `${followersOf(a.followers)} followers`,
    a.engagement != null && `${rateOf(a.engagement)} ER`,
  ]
    .filter(Boolean)
    .join(' · ')
}

const ADDABLE: RosterAccount['platform'][] = ['instagram', 'tiktok', 'xiaohongshu', 'youtube']

/**
 * A creator's accounts, each a link with its followers and engagement rate, and when they were
 * last set. The pencil turns the list into fields: followers and rate by hand (TikTok and
 * Xiaohongshu have no job that reads them), a remove button, and a row that adds an account.
 */
export function Accounts({ person }: { person: RosterPerson }) {
  const [editing, setEditing] = React.useState(false)
  const updated = person.accounts
    .map((a) => a.statsAt ?? '')
    .filter(Boolean)
    .sort()
    .at(-1)
  return (
    <Section
      title="Accounts"
      action={
        <span className="flex items-center gap-2">
          {updated && !editing && (
            <span className="text-[12px] text-ink-4">Updated {statsDateOf(updated)}</span>
          )}
          <RoundButton
            label={editing ? 'Done' : 'Edit accounts'}
            on={editing}
            onClick={() => setEditing((e) => !e)}
          >
            <PencilIcon size={11} />
          </RoundButton>
        </span>
      }
    >
      {person.accounts.map((a) =>
        editing ? (
          <AccountFields key={`${a.platform}:${a.handle}`} person={person} account={a} />
        ) : (
          <a
            key={`${a.platform}:${a.handle}`}
            href={profileUrl(a)}
            target="_blank"
            rel="noreferrer"
            aria-label={`@${a.handle} on ${PLATFORM_NAME[a.platform]}`}
            className="group flex items-center gap-3 rounded-[14px] bg-surface-2 px-3 py-2.5 transition-[background-color,transform] duration-200 outline-none hover:bg-surface focus-visible:bg-surface active:scale-[0.985]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-page text-ink shadow-[0_0_0_1px_var(--line)]">
              <Logo platform={a.platform} size={16} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[14px] font-medium text-ink">@{a.handle}</span>
              <span className="truncate text-[12.5px] text-ink-4 tabular-nums">
                {statsLine(a) || PLATFORM_NAME[a.platform]}
              </span>
            </span>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-4 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ink">
              <ArrowUpRightIcon size={11} />
            </span>
          </a>
        ),
      )}
      {editing && <AddAccount person={person} />}
    </Section>
  )
}

/**
 * A number typed in a field: "12,500" or "12 500" for followers; "2.4", "2,4" or "2.4%" for a
 * rate. Null for an empty field, undefined for no number (the field then saves nothing).
 */
const numberIn = (s: string, rate = false) => {
  const t = s.trim().replace(/%$/, '').trim()
  if (t === '') return null
  const n = Number(rate ? t.replace(/\s/g, '').replace(',', '.') : t.replace(/[,\s]/g, ''))
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function AccountFields({ person, account }: { person: RosterPerson; account: RosterAccount }) {
  // What a field held when it got the focus: a field left unchanged saves nothing.
  const typed = React.useRef('')
  const followers = React.useRef<HTMLInputElement>(null)
  const rate = React.useRef<HTMLInputElement>(null)
  // New stats from the core show in a field no one is typing in.
  React.useEffect(() => {
    for (const [field, value] of [
      [followers.current, account.followers],
      [rate.current, account.engagement],
    ] as const) {
      if (field && document.activeElement !== field)
        field.value = value == null ? '' : String(value)
    }
  }, [account.followers, account.engagement])
  const save = (field: 'followers' | 'engagement', raw: string) => {
    const n = numberIn(raw, field === 'engagement')
    if (n === undefined) return
    const value = n === null ? null : field === 'followers' ? Math.round(n) : Math.min(n, 999)
    if (value === account[field]) return
    saveAccount(person.id, { platform: account.platform, handle: account.handle, [field]: value })
  }
  return (
    <div className="flex items-center gap-2 rounded-[14px] bg-surface-2 py-1.5 pr-1.5 pl-3">
      <span className="flex shrink-0 text-ink">
        <Logo platform={account.platform} size={14} />
      </span>
      <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">@{account.handle}</span>
      <label className="flex items-center gap-1 text-[12px] text-ink-4">
        <input
          ref={followers}
          inputMode="numeric"
          aria-label={`Followers of @${account.handle}`}
          defaultValue={account.followers ?? ''}
          placeholder="Followers"
          onFocus={(e) => (typed.current = e.target.value)}
          onBlur={(e) => e.target.value !== typed.current && save('followers', e.target.value)}
          className="h-7 w-[84px] rounded-[7px] bg-page px-2 text-right text-[13px] text-ink tabular-nums outline-none placeholder:text-ink-5"
        />
      </label>
      <label className="flex items-center gap-1 text-[12px] text-ink-4">
        <input
          ref={rate}
          inputMode="decimal"
          aria-label={`Engagement rate of @${account.handle}, in percent`}
          defaultValue={account.engagement ?? ''}
          placeholder="ER"
          onFocus={(e) => (typed.current = e.target.value)}
          onBlur={(e) => e.target.value !== typed.current && save('engagement', e.target.value)}
          className="h-7 w-[52px] rounded-[7px] bg-page px-2 text-right text-[13px] text-ink tabular-nums outline-none placeholder:text-ink-5"
        />
        %
      </label>
      {/* A creator keeps one account at least. */}
      {person.accounts.length > 1 ? (
        <button
          type="button"
          aria-label={`Remove @${account.handle}`}
          onClick={() => dropAccount(person.id, account.platform, account.handle)}
          className="flex size-7 shrink-0 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-page hover:text-ink"
        >
          <CloseIcon size={8} />
        </button>
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0" />
      )}
    </div>
  )
}

function AddAccount({ person }: { person: RosterPerson }) {
  const [platform, setPlatform] = React.useState<RosterAccount['platform']>('tiktok')
  const [handle, setHandle] = React.useState('')
  const clean = handle.trim().replace(/^@+/, '').toLowerCase()
  const valid = /^[^\s@/?#]{1,100}$/.test(clean)
  const held = person.accounts.some((a) => a.platform === platform && a.handle === clean)
  const add = () => {
    if (!valid || held) return
    saveAccount(person.id, { platform, handle: clean })
    setHandle('')
  }
  return (
    <div className="flex items-center gap-2 rounded-[14px] py-1.5 pr-1.5 pl-1.5 shadow-[inset_0_0_0_1px_var(--line)]">
      <select
        aria-label="Platform"
        value={platform}
        onChange={(e) => setPlatform(e.target.value as RosterAccount['platform'])}
        className="h-7 cursor-pointer rounded-[7px] bg-surface-2 px-2 text-[13px] text-ink-2 outline-none"
      >
        {ADDABLE.map((p) => (
          <option key={p} value={p}>
            {PLATFORM_NAME[p]}
          </option>
        ))}
      </select>
      <input
        value={handle}
        aria-label="Handle"
        placeholder="@handle"
        onChange={(e) => setHandle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        className="h-7 min-w-0 flex-1 rounded-[7px] bg-transparent px-2 text-[13.5px] outline-none placeholder:text-ink-5"
      />
      <button
        type="button"
        onClick={add}
        disabled={!valid || held}
        className="h-7 shrink-0 rounded-full bg-ink px-3 text-[12.5px] font-medium text-page transition-opacity disabled:opacity-30"
      >
        Add
      </button>
    </div>
  )
}

// ── Engagements ───────────────────────────────────────────────────────────────────────────────

const RSVP_STYLE: Record<Rsvp, string> = {
  invited: 'bg-surface-2 text-ink-3',
  accepted: 'bg-[color-mix(in_oklab,var(--ok,#2f9e5b)_14%,transparent)] text-ink-2',
  attended: 'bg-ink text-page',
  backup: 'bg-surface-2 text-ink-3',
  declined: 'bg-transparent text-ink-4 shadow-[inset_0_0_0_1px_var(--line)]',
}
const RSVPS = (Object.keys(RSVP_NAME) as Rsvp[]).map((r) => ({ value: r, label: RSVP_NAME[r] }))
const KINDS = (Object.keys(KIND_NAME) as EngagementKind[]).map((k) => ({
  value: k,
  label: KIND_NAME[k],
}))

/** Today, as YYYY-MM-DD in Singapore, for a new engagement. */
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Singapore' })

/**
 * A creator's engagements and invitations, by year, newest first: each one line (the day, the
 * event or campaign, the brand's coin, the answer), opened in place to edit. "Add" makes one for
 * today, invited, open to name it.
 */
export function Engagements({
  person,
  brands,
  defaultBrand,
}: {
  person: RosterPerson
  /** The brands of the person's company. */
  brands: Array<{ id: string; name: string }>
  defaultBrand: string | null
}) {
  const list = useEngagements(person)
  const [open, setOpen] = React.useState<string | null>(null)
  const add = () => {
    const id = addEngagement(person.id, {
      brand: defaultBrand,
      name: '',
      kinds: ['event'],
      date: today(),
      rsvp: 'invited',
      fee: null,
      approved: null,
      links: [],
      performance: null,
      notes: '',
    })
    setOpen(id)
  }
  return (
    <Section
      title="Engagements"
      action={
        <AddButton aria-label="Add an engagement" onClick={add} className="-mr-2.5">
          Add
        </AddButton>
      }
    >
      {list === null ? (
        <div aria-hidden="true" className="h-[52px] rounded-[12px] bg-surface-2" />
      ) : list.length === 0 ? (
        <p className="text-[13.5px] text-ink-4">No invitations, giftings or paid collabs yet</p>
      ) : (
        <div className="flex flex-col gap-3">
          {byYear(list).map((g) => (
            <div key={g.year ?? 'none'} className="flex flex-col">
              <span className="pb-1 text-[12px] text-ink-4 tabular-nums">
                {g.year ?? 'No date'}
              </span>
              <ul className="flex flex-col">
                {g.items.map((e) => (
                  <li key={e.id} className="border-t border-line first:border-t-0">
                    {open === e.id ? (
                      <EngagementForm
                        person={person}
                        engagement={e}
                        brands={brands}
                        onDone={() => setOpen(null)}
                      />
                    ) : (
                      <EngagementLine engagement={e} onOpen={() => setOpen(e.id)} />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

function EngagementLine({ engagement: e, onOpen }: { engagement: Engagement; onOpen: () => void }) {
  const what = e.name || e.kinds.map((k) => KIND_NAME[k]).join(', ') || 'Engagement'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="-mx-2 grid w-[calc(100%+16px)] grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-2 rounded-[10px] px-2 py-2 text-left transition-colors hover:bg-surface-2"
    >
      <span className="text-[13px] whitespace-nowrap text-ink-4 tabular-nums">{dayOf(e.date)}</span>
      <span className="flex min-w-0 items-center gap-2">
        {e.brand && (
          <span className="flex shrink-0">
            <BrandMark brandId={e.brand} size={16} />
          </span>
        )}
        <span className={`truncate text-[14px] ${e.name ? 'text-ink' : 'text-ink-3'}`}>{what}</span>
      </span>
      {e.rsvp && (
        <span
          className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ${RSVP_STYLE[e.rsvp]}`}
        >
          {RSVP_NAME[e.rsvp]}
        </span>
      )}
    </button>
  )
}

function EngagementForm({
  person,
  engagement: e,
  brands,
  onDone,
}: {
  person: RosterPerson
  engagement: Engagement
  brands: Array<{ id: string; name: string }>
  onDone: () => void
}) {
  const edit = (patch: Partial<Engagement>) => editEngagement(person.id, e.id, patch)
  const name = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (!e.name) name.current?.focus()
    // Only when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const approved = e.approved == null ? null : e.approved ? 'yes' : 'no'
  return (
    <div className="-mx-3 my-1 flex flex-col gap-3 rounded-[14px] bg-surface-2 p-3 [&_[aria-checked=false]]:bg-page [&_[aria-pressed=false]]:bg-page">
      <input
        ref={name}
        defaultValue={e.name}
        aria-label="Event or campaign"
        placeholder="Event or campaign"
        maxLength={200}
        onBlur={(x) => x.target.value.trim() !== e.name && edit({ name: x.target.value.trim() })}
        onKeyDown={(x) => x.key === 'Enter' && (x.target as HTMLInputElement).blur()}
        className="h-9 rounded-[9px] bg-page px-3 text-[15px] font-medium outline-none placeholder:font-normal placeholder:text-ink-5"
      />
      <div className="grid grid-cols-2 gap-2">
        <input
          type="date"
          aria-label="Date"
          defaultValue={e.date ?? ''}
          onBlur={(x) =>
            (x.target.value || null) !== e.date && edit({ date: x.target.value || null })
          }
          className="h-8 min-w-0 rounded-[8px] bg-page px-2 text-[13.5px] text-ink outline-none"
        />
        {/* The app's own chevron: the system's select looks different in each browser. */}
        <span className="relative flex min-w-0 items-center">
          <select
            aria-label="Brand"
            value={e.brand ?? ''}
            onChange={(x) => edit({ brand: x.target.value || null })}
            className="h-8 w-full min-w-0 cursor-pointer appearance-none truncate rounded-[8px] bg-page pr-7 pl-2 text-[13.5px] text-ink outline-none"
          >
            <option value="">No brand</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-2.5 text-ink-4">
            <ChevronIcon size={9} />
          </span>
        </span>
      </div>
      <Many label="Kind" options={KINDS} value={e.kinds} onChange={(kinds) => edit({ kinds })} />
      <div className="flex flex-col gap-1.5">
        <Choice label="RSVP" options={RSVPS} value={e.rsvp} onChange={(rsvp) => edit({ rsvp })} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <input
          defaultValue={e.fee ?? ''}
          aria-label="Fee or barter value"
          placeholder="Fee or barter value"
          maxLength={200}
          onBlur={(x) =>
            (x.target.value.trim() || null) !== e.fee &&
            edit({ fee: x.target.value.trim() || null })
          }
          className="h-8 min-w-0 rounded-[8px] bg-page px-2 text-[13.5px] outline-none placeholder:text-ink-5"
        />
        <span className="flex items-center gap-2">
          <span className="text-[12.5px] text-ink-4">Approved</span>
          <Choice
            label="Approved"
            options={YES_NO}
            value={approved}
            onChange={(v) => edit({ approved: v === null ? null : v === 'yes' })}
          />
        </span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className={LABEL}>Performance</span>
        <Choice
          label="Performance of the engagement"
          options={PERFORMANCES}
          value={e.performance}
          onChange={(performance) => edit({ performance })}
        />
      </div>
      <Links engagement={e} onSave={(links) => edit({ links })} />
      <textarea
        defaultValue={e.notes}
        aria-label="Notes on the engagement"
        placeholder="Notes"
        rows={2}
        maxLength={2000}
        onBlur={(x) => x.target.value !== e.notes && edit({ notes: x.target.value })}
        className="min-h-[56px] resize-none rounded-[8px] bg-page px-2 py-1.5 text-[13.5px] leading-[1.45] outline-none placeholder:text-ink-5"
      />
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => dropEngagement(person.id, e.id)}
          className="text-[12.5px] text-ink-4 transition-colors hover:text-fail-ink"
        >
          Remove
        </button>
        <button
          type="button"
          onClick={onDone}
          className="h-8 rounded-full bg-ink px-4 text-[13px] font-medium text-page"
        >
          Done
        </button>
      </div>
    </div>
  )
}

/** Links to the content, one a line; each kept only if it starts with https://. */
function Links({
  engagement: e,
  onSave,
}: {
  engagement: Engagement
  onSave: (l: string[]) => void
}) {
  return (
    <textarea
      defaultValue={e.links.join('\n')}
      aria-label="Content links, one a line"
      placeholder="Content links, one a line"
      rows={Math.max(1, e.links.length)}
      onBlur={(x) => {
        const links = x.target.value
          .split(/\s+/)
          .map((l) => l.trim())
          .filter((l) => /^https:\/\/\S+$/.test(l) && l.length <= 500)
          .slice(0, 10)
        if (links.join('\n') !== e.links.join('\n')) onSave(links)
        x.target.value = links.join('\n')
      }}
      className="min-h-8 resize-none rounded-[8px] bg-page px-2 py-1.5 text-[13px] leading-[1.45] text-ink-2 outline-none placeholder:text-ink-5"
    />
  )
}

// ── Personal data ─────────────────────────────────────────────────────────────────────────────

/**
 * A creator's email, phone, address and dietary needs: read only when the panel shows them, for
 * the company's people only (PDPA). The lock says so on hover.
 */
export function ContactFields({ person }: { person: RosterPerson }) {
  const { contact, failed, retry, version } = useContact(person)
  const [all, setAll] = React.useState(false)
  const save = (field: keyof Contact) => (v: string) =>
    saveContact(person.id, { [field]: v || null })
  return (
    <Section
      title="Contact"
      action={
        <span
          title="Only your company’s people see this. It never goes to an AI."
          className="flex size-7 items-center justify-center text-ink-4"
        >
          <LockGlyph />
          <span className="sr-only">Private to your company</span>
        </span>
      }
    >
      {failed ? (
        <p className="text-[13.5px] text-ink-4">
          Couldn’t load the contact.{' '}
          <button type="button" onClick={retry} className="text-ink underline underline-offset-2">
            Try again
          </button>
        </p>
      ) : contact === null ? (
        <div aria-hidden="true" className="h-[120px] rounded-[12px] bg-surface-2" />
      ) : (
        // A refused save reads the contact again; fresh fields show what is stored.
        <div key={version} className="flex flex-col gap-1">
          {(all || !!contact.email) && (
            <Row label="Email">
              <TextField
                label="Email"
                type="email"
                value={contact.email}
                maxLength={200}
                placeholder="name@example.com"
                onSave={save('email')}
                className="-mx-2 w-[calc(100%+16px)]"
              />
            </Row>
          )}
          {(all || !!contact.phone) && (
            <Row label="Phone">
              <TextField
                label="Phone"
                type="tel"
                value={contact.phone}
                maxLength={60}
                placeholder="+65"
                onSave={save('phone')}
                className="-mx-2 w-[calc(100%+16px)]"
              />
            </Row>
          )}
          {(all || !!contact.address) && (
            <Row label="Address">
              <TextField
                label="Address"
                value={contact.address}
                maxLength={500}
                placeholder="Street, postcode"
                onSave={save('address')}
                className="-mx-2 w-[calc(100%+16px)]"
              />
            </Row>
          )}
          {(all || !!contact.dietary) && (
            <Row label="Dietary">
              <TextField
                label="Dietary restrictions"
                value={contact.dietary}
                maxLength={500}
                placeholder="None"
                onSave={save('dietary')}
                className="-mx-2 w-[calc(100%+16px)]"
              />
            </Row>
          )}
          {!all && Object.values(contact).some((v) => !v) && (
            <AddButton onClick={() => setAll(true)} className="-ml-2.5 self-start">
              {Object.values(contact).some(Boolean) ? 'Add contact details' : 'Add contact'}
            </AddButton>
          )}
        </div>
      )}
    </Section>
  )
}

function LockGlyph() {
  return (
    <svg aria-hidden="true" width="11" height="12" viewBox="0 0 11 12" fill="none">
      <rect x="1" y="5" width="9" height="6.25" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3.2 5V3.6a2.3 2.3 0 0 1 4.6 0V5" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  )
}
