'use client'

import Link from 'next/link'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { Fold } from '@/components/controls'
import { CheckIcon, CloseIcon, PlusIcon } from '@/components/icons'
import { Media } from '@/components/media'
import { Sheet } from '@/components/sheet'
import { Combobox } from '@/components/suggest'
import { usePhone } from '@/components/use-phone'
import type { Day } from '@/data/demo'
import { coverOf, type IdeaCard } from '@/data/ideas'
import { type CrewMember, OUTLETS, ROLES, type Reply, type Shoot } from '@/data/shoots'
import { PAST_CREW, PAST_PLACES } from '@/data/suggestions'
import { dayLabel } from '@/features/ideate/calendar-slot'
import { DayPicker, type DayInfo } from '@/features/ideate/day-picker'
import { EYEBROW, FormatIcon } from '@/features/ideate/idea-parts'
import { editIdea, useIdeas } from '@/features/ideate/ideas-store'
import { useBrand } from '@/features/schedule/posts-store'
import { Comments } from '@/features/share/comments'
import { demoOf } from '@/lib/remote'
import { ShareButton } from '@/features/share/share-button'

import { RemoveLast, ShootMenu } from './delete-shoot'
import { problemLine } from './problem-words'
import { moveStart, pastCrew, pastPlaces, replySummary, setEnd, SHOOT_TIMES } from './model'
import {
  crewIdAt,
  crewPlace,
  hasMeeting,
  toldOf,
  addCrew,
  addIdeaToShoot,
  editShoot,
  removeIdeaFromShoot,
  removeCrew,
  sendInvites,
  dismissProblem,
  setCrewEmail,
  setIdeaOrder,
  shootOfIdea,
  useLaunchpadLinked,
  useShootProblem,
  useReplies,
  useShoots,
} from './shoots-store'
import { shotCount, ShotList } from './shot-list'

/**
 * A shoot's own page (`/shoot/<id>`): the call sheet, one column in the order someone on the day
 * asks for it. The head says when and where; Who comes lists the crew and sends the invites,
 * which Launchpad sends to each person's email from its calendar; the storyboard says what to shoot, built from each idea's shots, and what the
 * crew said on the share link sits beside it. Share gives the crew a link to the same sheet
 * without a login.
 *
 * The page belongs to the brand in the header. A shoot of another brand, or one a reload lost,
 * is not shown.
 */
export function ShootPage({ id }: { id: string }) {
  const { brand } = useBrand()
  const shoot = useShoots(brand.id).find((s) => s.id === id)
  // Deleted here on purpose: the page goes back to the calendar, not to "not here".
  const [deleted, setDeleted] = React.useState(false)
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="mx-auto w-full max-w-[1440px] px-10 pb-24 max-md:px-4 max-md:pt-2 max-md:pb-[calc(96px+env(safe-area-inset-bottom))]">
        {deleted ? null : shoot ? (
          <CallSheet key={id} shoot={shoot} onDeleted={() => setDeleted(true)} />
        ) : (
          <>
            <BackLink />
            <p className="pt-6 text-[15px] text-ink-3">
              This shoot is not here: it belongs to another brand, or a reload started the demo
              over.
            </p>
          </>
        )}
      </main>
    </div>
  )
}

function BackLink() {
  return (
    <Link
      href="/"
      className="inline-flex items-center gap-1.5 font-mono text-[10.5px] tracking-[0.08em] text-ink-4 uppercase transition-colors hover:text-ink"
    >
      <svg width="10" height="10" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path
          d="M9.5 6h-7M5.5 3l-3 3 3 3"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Calendar
    </Link>
  )
}

const initials = (name: string) =>
  name
    .replace(/^Chef /, '')
    .split(' ')
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase()

/** The sheet's one column; the feedback beside the shot list sits in the margin to its right. */
const COLUMN = 'max-w-[680px]'

function CallSheet({ shoot, onDeleted }: { shoot: Shoot; onDeleted: () => void }) {
  const { brand } = useBrand()
  const { ideas } = useIdeas(brand.id)
  // A shoot just planned from Ideate opens with its details out: it still needs a name and a day.
  const [editing, setEditing] = React.useState(shoot.title === 'New shoot')
  const cards = shoot.ideaIds.flatMap((id) => ideas.find((i) => i.id === id) ?? [])
  const shots = shotCount(cards)
  const edit = (fields: Parameters<typeof editShoot>[2]) => editShoot(brand.id, shoot.id, fields)
  // Launchpad sends the invites: until a Launchpad calendar reads this brand they have nowhere to
  // go, and the line under the facts says how to link it.
  const linked = useLaunchpadLinked(brand.id)
  // What Launchpad could not do for it, told back after its last read: said in place of "On
  // Launchpad's calendar", the one line that is about Launchpad.
  const problem = useShootProblem(brand.id, shoot.id)
  // A new order of an idea's shots, from a drag or the keyboard, kept on the idea itself.
  const reorder = (ideaId: string, ids: string[]) =>
    editIdea(brand.id, ideaId, (c) => ({
      shots: ids.flatMap((id) => c.shots.filter((s) => s.id === id)),
    }))

  return (
    <article className="flex flex-col gap-12 max-md:gap-7">
      <div className="flex items-center justify-between gap-3">
        <BackLink />
        <span className="flex items-center gap-1">
          <ShareButton kind="shoot" id={shoot.id} />
          <ShootMenu brandId={brand.id} shoot={shoot} onDeleted={onDeleted} />
        </span>
      </div>

      <header className={`${COLUMN} flex flex-col gap-4 max-md:gap-3`}>
        <span className={EYEBROW}>Shoot · {dayLabel(shoot.date)}</span>
        <h1 className="font-display text-[44px] leading-[1.05] tracking-[-0.035em] max-md:text-[32px]">
          {shoot.title}
        </h1>
        <p className="text-[16px] leading-[1.5] text-ink-2">
          <span className="tabular-nums">
            {shoot.start}–{shoot.end}
          </span>
          {/* A shoot with no place yet says only its hours. */}
          {shoot.place && ` · ${shoot.place}`}
        </p>
        {/* One quiet line under the facts: edit them, and where the Launchpad calendar stands. */}
        <div className="flex items-center gap-4 pt-1 text-[13px]">
          <button
            type="button"
            aria-expanded={editing}
            onClick={() => setEditing((e) => !e)}
            className="shrink-0 whitespace-nowrap font-medium text-ink-3 transition-colors hover:text-ink pointer-coarse:-my-3.5 pointer-coarse:py-3.5"
          >
            {editing ? 'Done' : 'Edit details'}
          </button>
          {linked && problem ? (
            <span className="group flex min-w-0 items-center gap-1.5 text-[12px] text-ink-2">
              <span className="bb-beacon size-1.5 shrink-0 rounded-full bg-fail" />
              <span className="min-w-0">{problemLine(problem)}</span>
              <button
                type="button"
                aria-label="Put away"
                title="Put away"
                onClick={() => dismissProblem(brand.id, shoot.id)}
                className="relative grid size-5 shrink-0 place-items-center rounded-full text-ink-4 opacity-0 after:absolute after:-inset-3 after:content-[''] transition-[opacity,background-color,color] duration-[180ms] group-hover:opacity-100 hover:bg-tile hover:text-ink-2 focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
              >
                <CloseIcon size={9} />
              </button>
            </span>
          ) : linked ? (
            <span className="flex items-center gap-1.5 text-[12px] text-ink-4">
              <span className="size-1.5 rounded-full bg-(--live)" />
              On Launchpad&rsquo;s calendar
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[12px] text-ink-3">
              <span className="size-1.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_var(--ink-4)]" />
              Invites open once this brand is on Launchpad&rsquo;s calendar
            </span>
          )}
        </div>
        <Fold open={editing}>
          <Details shoot={shoot} edit={edit} />
        </Fold>
      </header>

      {/* Who comes, with what the crew said on the link as a note in the margin beside it. */}
      <div className="grid max-w-[1044px] grid-cols-[minmax(0,680px)_300px] items-start gap-x-16 max-lg:grid-cols-1 max-lg:gap-y-10 max-md:gap-y-7">
        <Crew shoot={shoot} linked={linked} invite={() => sendInvites(brand.id, shoot.id)} />
        <aside>
          <Comments
            kind="shoot"
            id={shoot.id}
            replyAs={brand.name}
            change={{ href: '#shots', label: 'Storyboard' }}
          />
        </aside>
      </div>

      {/* The heart of the sheet takes the whole width: each idea's shots as a filmstrip. */}
      <section id="shots" aria-label="Storyboard" className="flex scroll-mt-6 flex-col gap-8">
        <div className="flex items-center justify-between gap-3">
          <span className={EYEBROW}>
            Storyboard · {shots} {shots === 1 ? 'shot' : 'shots'}
          </span>
          <AddIdea shoot={shoot} ideas={ideas} />
        </div>
        {cards.length === 0 ? (
          <p className="text-[14px] text-ink-4">No ideas on this shoot yet.</p>
        ) : (
          <ShotList
            brandId={brand.id}
            ideas={cards}
            ideaHref={(i) => `/ideate/${i}`}
            onReorder={reorder}
            onReorderIdeas={(ids) => setIdeaOrder(brand.id, shoot.id, ids)}
            onRemoveIdea={(ideaId) => removeIdeaFromShoot(brand.id, shoot.id, ideaId)}
          />
        )}
      </section>
    </article>
  )
}

const SELECT =
  'h-8 cursor-pointer appearance-none rounded-full bg-surface px-3 text-[12.5px] font-medium tabular-nums outline-none transition-colors hover:bg-paper focus-visible:shadow-[0_0_0_2px_var(--ink)]'
const INPUT =
  'h-8 w-full rounded-full bg-surface px-3.5 text-[13px] outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--ink)]'

/**
 * The details the team changes: the day, the hours, the name and the address. A shoot added on
 * the calendar asks for the same (`new-shoot.tsx`).
 */
export function Details({
  shoot,
  edit,
}: {
  shoot: Shoot
  edit: (fields: Parameters<typeof editShoot>[2]) => void
}) {
  const { brand } = useBrand()
  const shoots = useShoots(brand.id)
  const others = shoots.filter((s) => s.id !== shoot.id)
  const places = pastPlaces(
    demoOf(OUTLETS, brand.id) ?? [],
    shoots,
    demoOf(PAST_PLACES, brand.id) ?? [],
  ).map((p) => ({
    value: p.place,
    // An outlet's row leads with where it is, without the brand's name that most of them start with.
    ...(p.outlet &&
      p.place.startsWith(`${brand.name}, `) && { name: p.place.slice(brand.name.length + 2) }),
    meta: p.outlet ? 'Outlet' : p.shoots ? shootsMeta(p.shoots) : 'Past shoot',
  }))
  const infoOf = React.useCallback(
    (d: Day): DayInfo => {
      const here = others.filter((s) => s.date === d.date)
      return {
        disabled: !!d.past,
        dot: here.length > 0,
        note: here.map((s) => `Shoot · ${s.title}`).join(', '),
      }
    },
    [others],
  )
  return (
    <div className="grid max-w-[620px] grid-cols-[72px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 pt-3 text-[13px]">
      <span className="text-ink-4">Day</span>
      <span className="flex">
        <DayPicker
          label="Shoot day"
          value={shoot.date}
          onChange={(date) => edit({ date })}
          infoOf={infoOf}
        />
      </span>
      <span className="text-ink-4">Hours</span>
      <span className="flex items-center gap-2">
        <select
          aria-label="Start"
          value={shoot.start}
          onChange={(e) => edit(moveStart(shoot, e.target.value))}
          className={SELECT}
        >
          {SHOOT_TIMES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <span className="text-ink-4">to</span>
        <select
          aria-label="End"
          value={shoot.end}
          onChange={(e) => edit(setEnd(shoot, e.target.value))}
          className={SELECT}
        >
          {[...new Set([...SHOOT_TIMES, shoot.end])].sort().map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </span>
      <span className="text-ink-4">Name</span>
      <input
        value={shoot.title}
        onChange={(e) => edit({ title: e.target.value })}
        aria-label="Name"
        placeholder="Pasta day"
        className={INPUT}
      />
      <span className="text-ink-4">Address</span>
      <Combobox
        value={shoot.place}
        onChange={(place) => edit({ place })}
        options={places}
        onPick={(place) => edit({ place })}
        aria-label="Address"
        className={INPUT}
      />
    </div>
  )
}

const shootsMeta = (n: number) => `${n} ${n === 1 ? 'shoot' : 'shoots'}`

/**
 * What a person's line says, from the invite and their answer to it. Before any invite goes out
 * the line says nothing: the button above says the invites are still to send.
 */
const STATUS: Record<Reply | 'waiting' | 'none', { text: string; className: string }> = {
  going: { text: 'Going', className: 'text-(--live)' },
  cant: { text: "Can't make it", className: 'text-fail-ink' },
  waiting: { text: 'No reply yet', className: 'text-ink-4' },
  none: { text: '', className: '' },
}

/** The role select's last choice: the team types the role. */
const OTHER = 'other'

/**
 * Who comes: each person with their role, their email and their answer to the invite, the
 * answers counted in the header beside the invite button, then one more person, in a listed role
 * or one the team types, with their email if the team has it. Launchpad invites by email: a
 * person with none is named on the meeting and not invited, and their line says so.
 */
function Crew({ shoot, invite, linked }: { shoot: Shoot; invite: () => void; linked: boolean }) {
  const { brand } = useBrand()
  const replies = useReplies(shoot.id)
  const asked = shoot.crew.filter((c) => c.invited).map((c) => c.name)
  const waiting = shoot.crew.length - asked.length
  // The last person invited: taking them off calls the meeting off, so it asks first. Held by id on
  // the core, where a reload may change who is at a place.
  const [removing, setRemoving] = React.useState<{ index: number; id?: string } | null>(null)
  const at = !removing ? -1 : removing.id ? crewPlace(shoot.id, removing.id) : removing.index
  const last = shoot.crew[at]
  const [name, setName] = React.useState('')
  const [role, setRole] = React.useState<string>(ROLES[0])
  const [typed, setTyped] = React.useState('')
  const [email, setEmail] = React.useState('')
  const emailOk = email.trim() === '' || EMAIL.test(email.trim())
  const [editingCrew, setEditingCrew] = React.useState(false)
  const typedField = React.useRef<HTMLInputElement>(null)
  const chosen = role === OTHER ? typed.trim() : role
  React.useEffect(() => {
    if (role === OTHER) typedField.current?.focus()
  }, [role])
  // Someone from an earlier shoot comes back in the role they had there.
  const known = pastCrew(useShoots(brand.id), demoOf(PAST_CREW, brand.id) ?? []).filter(
    (c) => !shoot.crew.some((on) => on.name === c.name),
  )
  const options = known.map((c) => ({
    value: c.name,
    name: c.name,
    detail: c.role,
    meta: c.shoots ? shootsMeta(c.shoots) : 'Past shoot',
    initials: initials(c.name),
  }))
  function add(person: CrewMember = { name: name.trim(), role: chosen }) {
    if (!person.name || !person.role || !emailOk) return
    const typedEmail = email.trim().toLowerCase()
    addCrew(brand.id, shoot.id, {
      ...person,
      email: typedEmail || (person.email ?? null),
    })
    setName('')
    setEmail('')
  }
  return (
    <section aria-label="Who comes" className={`${COLUMN} flex flex-col gap-4`}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className={EYEBROW}>Who comes · {shoot.crew.length}</span>
          {/* A finger has no hover: Edit shows the remove marks, Done hides them again. */}
          <button
            type="button"
            aria-pressed={editingCrew}
            onClick={() => setEditingCrew((e) => !e)}
            className="text-[12px] font-medium text-ink-3 transition-colors hover:text-ink [@media(hover:hover)]:hidden"
          >
            {editingCrew ? 'Done' : 'Edit'}
          </button>
          {asked.length > 0 && (
            <span className="text-[12px] text-ink-3 tabular-nums">
              {replySummary(asked, replies)}
            </span>
          )}
        </span>
        {/* Nobody on the sheet: nobody to invite, and no "Invites sent" either. */}
        {shoot.crew.length > 0 && (
          <button
            type="button"
            disabled={waiting === 0 || !linked}
            title={linked ? undefined : 'Open once this brand is on Launchpad’s calendar'}
            onClick={invite}
            className="bb-press flex h-9 shrink-0 items-center gap-1.5 rounded-full pointer-coarse:h-11 bg-ink px-4 text-[13px] font-medium text-page transition-opacity hover:opacity-85 disabled:bg-surface disabled:text-ink-3 disabled:hover:opacity-100"
          >
            {waiting === 0 && <CheckIcon size={10} strokeWidth={2.2} />}
            {waiting === 0
              ? 'Invites sent'
              : asked.length > 0
                ? `Invite ${waiting} more`
                : 'Send invites'}
          </button>
        )}
      </div>
      <ul className="flex flex-col">
        {shoot.crew.map((c, i) => {
          const status = STATUS[c.invited ? (replies[c.name] ?? 'waiting') : 'none']
          return (
            <li
              key={`${c.name}-${i}`}
              className="group/crew grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-(--cal-line) py-2.5"
            >
              <span
                aria-hidden="true"
                className="flex size-8 items-center justify-center rounded-full text-[11px] font-semibold"
                style={{ background: 'var(--avatar)', color: 'var(--avatar-ink)' }}
              >
                {initials(c.name)}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="flex min-w-0 items-baseline gap-2">
                  <span className="truncate text-[14px] font-medium">{c.name}</span>
                  <span className="truncate text-[12.5px] text-ink-4">{c.role}</span>
                </span>
                <CrewEmail
                  email={c.email ?? null}
                  name={c.name}
                  invited={c.invited ?? false}
                  onSave={(next) => setCrewEmail(brand.id, shoot.id, i, next)}
                />
              </span>
              <span className="flex items-center gap-2">
                {status.text && (
                  <span className={`text-[12px] ${status.className}`}>{status.text}</span>
                )}
                <button
                  type="button"
                  aria-label={`Remove ${c.name}`}
                  onClick={() =>
                    c.invited && asked.length === 1 && hasMeeting(brand.id, shoot)
                      ? setRemoving({ index: i, id: crewIdAt(shoot.id, i) })
                      : removeCrew(brand.id, shoot.id, i)
                  }
                  className={`flex size-6 items-center justify-center rounded-full text-ink-4 transition-opacity hover:text-ink ${editingCrew ? 'opacity-100' : 'pointer-events-none opacity-0 group-hover/crew:pointer-events-auto group-hover/crew:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100'}`}
                >
                  <CloseIcon />
                </button>
              </span>
            </li>
          )
        })}
      </ul>
      {last && (
        <RemoveLast
          name={last.name}
          told={toldOf(shoot).includes(last)}
          onCancel={() => setRemoving(null)}
          onRemove={() => {
            removeCrew(brand.id, shoot.id, at)
            setRemoving(null)
          }}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
        /* One line: the name, the role, the button. On a phone a typed role takes a line of its own. */
        className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 md:flex"
      >
        <Combobox
          value={name}
          onChange={setName}
          options={options}
          create={(typed) => typed.trim()}
          onPick={(picked) => {
            const before = known.find((c) => c.name === picked)
            add({ name: picked, role: before?.role ?? chosen, email: before?.email ?? null })
          }}
          aria-label="Name of the person"
          placeholder="Add someone"
          className={`${INPUT} min-w-0 md:min-w-[200px] md:flex-1`}
        />
        <select
          aria-label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className={`${SELECT} max-md:max-w-[128px] max-md:truncate max-md:font-normal max-md:text-ink-2`}
        >
          {ROLES.map((r) => (
            <option key={r}>{r}</option>
          ))}
          <option value={OTHER}>Other…</option>
        </select>
        {role === OTHER && (
          <input
            ref={typedField}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            aria-label="Their role"
            placeholder="Food stylist"
            className="h-8 rounded-full bg-surface px-3.5 text-[13px] outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:order-last max-md:col-span-3 md:w-[136px]"
          />
        )}
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-label="Their email"
          aria-invalid={!emailOk}
          placeholder="Email, for the invite"
          className={`h-8 rounded-full bg-surface px-3.5 text-[13px] outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:order-last max-md:col-span-3 md:w-[184px] ${emailOk ? '' : 'shadow-[0_0_0_1px_var(--fail-ink)]'}`}
        />
        <button
          type="submit"
          aria-label="Add"
          disabled={!name.trim() || !chosen || !emailOk}
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ink text-page transition-opacity hover:opacity-85 disabled:opacity-25"
        >
          <PlusIcon size={11} />
        </button>
      </form>
    </section>
  )
}

/** One address, as the pack's `crew_email` check takes it. */
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}$/

/**
 * A crew member's email under their name: the address, or "No email: not invited" when there
 * is none, and a press on it opens a field to change it. An empty field takes it away.
 */
function CrewEmail({
  email,
  name,
  invited,
  onSave,
}: {
  email: string | null
  name: string
  /** Whether Send invites has covered them: then a missing email is worth saying. */
  invited: boolean
  onSave: (email: string | null) => void
}) {
  const [editing, setEditing] = React.useState(false)
  const [value, setValue] = React.useState(email ?? '')
  const field = React.useRef<HTMLInputElement>(null)
  const opener = React.useRef<HTMLButtonElement>(null)
  // The focus goes to the field when the press opens it, and back to the line when it closes.
  const opened = React.useRef(false)
  React.useEffect(() => {
    if (editing) field.current?.focus()
    else if (opened.current) opener.current?.focus()
    opened.current = editing
  }, [editing])
  const ok = value.trim() === '' || EMAIL.test(value.trim())
  if (!editing) {
    // Before the invites, a row with no email offers one quietly: on a pointer it shows with the
    // row's hover or a keyboard focus, as the remove mark does; on a touch screen it always shows.
    // After them, a person left out says so.
    const quiet = !email && !invited
    return (
      <button
        ref={opener}
        type="button"
        onClick={() => {
          setValue(email ?? '')
          setEditing(true)
        }}
        // On a touch screen the line grows to a 44px target without moving the rows: 17px of text
        // was a target a thumb missed (phone check, 2026-12-18).
        className={`w-fit truncate text-left text-[12px] underline-offset-2 transition-[color,opacity] hover:text-ink hover:underline pointer-coarse:-my-3.5 pointer-coarse:py-3.5 pointer-coarse:pr-3 ${
          quiet
            ? 'text-ink-5 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/crew:opacity-100 focus-visible:opacity-100'
            : 'text-ink-4'
        }`}
      >
        {email ?? (invited ? 'Not invited: no email' : 'Add email')}
        {email || invited ? (
          <span className="sr-only">
            {email ? `, change ${name}'s email` : `, add ${name}'s email`}
          </span>
        ) : (
          <>
            {' '}
            <span className="sr-only">for {name}</span>
          </>
        )}
      </button>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!ok) return
        onSave(value.trim() || null)
        setEditing(false)
      }}
      className="flex items-center gap-2 pt-1"
    >
      <input
        ref={field}
        type="email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
        // An empty field for someone with no email closes when it is left, so a second one opened
        // does not leave the first standing open and empty (phone check, 2026-12-18).
        onBlur={() => !email && value.trim() === '' && setEditing(false)}
        aria-label={`${name}'s email`}
        aria-invalid={!ok}
        placeholder="name@example.com"
        className={`h-7 w-[220px] rounded-full bg-surface px-3 text-[12.5px] outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--ink)] ${ok ? '' : 'shadow-[0_0_0_1px_var(--fail-ink)]'}`}
      />
      <button
        type="submit"
        disabled={!ok}
        className="text-[12px] font-medium text-ink-3 transition-colors hover:text-ink disabled:opacity-40"
      >
        Save
      </button>
    </form>
  )
}

const FORMAT_LABEL = { reel: 'Reel', carousel: 'Carousel', story: 'Story' } as const

/**
 * Add an idea: the brand's ideas not on this shoot, in a popover (a sheet on a phone). Picking
 * one puts it on this shoot, and its day and hours become the idea's. An idea already on another
 * shoot asks first.
 */
function AddIdea({ shoot, ideas }: { shoot: Shoot; ideas: IdeaCard[] }) {
  const { brand } = useBrand()
  const shoots = useShoots(brand.id)
  const phone = usePhone()
  const [open, setOpen] = React.useState(false)
  const [moving, setMoving] = React.useState<IdeaCard | null>(null)
  const field = React.useRef<HTMLButtonElement>(null)
  const pop = React.useRef<HTMLDivElement>(null)
  const choices = ideas.filter((i) => i.status !== 'suggested' && !shoot.ideaIds.includes(i.id))
  const elsewhere = (id: string) => {
    const other = shootOfIdea(shoots, id)
    return other && other.id !== shoot.id ? other : undefined
  }

  React.useEffect(() => {
    if (!open || phone) return
    const away = (e: PointerEvent) => {
      const t = e.target as Node
      if (!pop.current?.contains(t) && !field.current?.contains(t)) close()
    }
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
    }
  }, [open, phone])

  function close() {
    setOpen(false)
    setMoving(null)
  }
  function take(card: IdeaCard) {
    addIdeaToShoot(brand.id, shoot.id, card.id)
    close()
  }
  const pick = (card: IdeaCard) => (elsewhere(card.id) ? setMoving(card) : take(card))

  const body = moving ? (
    <div className="flex flex-col gap-4 p-1">
      <p className="flex flex-col gap-1 text-[14px] leading-[1.5]">
        <span className="font-medium">{moving.hook}</span>
        <span className="text-ink-3">
          On {elsewhere(moving.id)!.title}, {dayLabel(elsewhere(moving.id)!.date)}. Move it to this
          shoot?
        </span>
      </p>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setMoving(null)}
          className="bb-press flex h-9 items-center rounded-full bg-surface px-4 text-[13px] font-medium text-ink-2 hover:text-ink"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => take(moving)}
          className="bb-press flex h-9 items-center rounded-full bg-ink px-4 text-[13px] font-medium text-page hover:opacity-85"
        >
          Move
        </button>
      </div>
    </div>
  ) : choices.length === 0 ? (
    <p className="p-3 text-[13px] text-ink-4">Every idea is on a shoot.</p>
  ) : (
    <ul className="flex flex-col">
      {choices.map((card) => {
        const other = elsewhere(card.id)
        const src = coverOf(brand.id, card)
        return (
          <li key={card.id}>
            <button
              type="button"
              onClick={() => pick(card)}
              className="grid w-full grid-cols-[40px_minmax(0,1fr)] items-center gap-x-3 rounded-[12px] px-2 py-2 text-left transition-colors hover:bg-surface"
            >
              <span className="relative h-[50px] w-10 overflow-hidden rounded-[7px] bg-tile">
                {src && <Media src={src} sizes="40px" />}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-[14px]">{card.hook}</span>
                <span className="flex items-center gap-1.5 text-[12px] text-ink-4">
                  <FormatIcon format={card.format} size={10} />
                  {FORMAT_LABEL[card.format]}
                  {other && (
                    <span className="truncate">
                      · On {other.title}, {dayLabel(other.date)}
                    </span>
                  )}
                </span>
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )

  return (
    <span className="relative flex">
      <button
        ref={field}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex items-center gap-1.5 text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
      >
        <PlusIcon size={10} />
        Add an idea
      </button>
      {open &&
        (phone ? (
          <Sheet title="Add an idea" onClose={close}>
            {body}
          </Sheet>
        ) : (
          <div
            ref={pop}
            role="dialog"
            aria-label="Add an idea"
            className="bb-menu absolute top-full right-0 z-30 mt-2 w-[360px] rounded-[18px] bg-page p-2 shadow-sheet"
          >
            {body}
          </div>
        ))}
    </span>
  )
}
