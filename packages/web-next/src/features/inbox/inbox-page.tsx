'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import * as React from 'react'
import { createPortal } from 'react-dom'

import { AppHeader } from '@/components/app-header'
import { Fold } from '@/components/controls'
import { CheckIcon, ChevronIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { Sheet } from '@/components/sheet'
import { usePhone } from '@/components/use-phone'
import type { Brand } from '@/data/brands'
import { INBOX_BY_BRAND, type BrandInbox, type InboxEarlier, type InboxMessage } from '@/data/inbox'
import { useBrandKit } from '@/features/brand/brand-store'
import { useConnections } from '@/features/connections/connections-store'
import { NotAvailable } from '@/features/connections/not-available'
import { counts } from '@/features/reviews/model'
import { setReviewsAll, useReviewsAll } from '@/features/reviews/reviews-all'
import { Reviews } from '@/features/reviews/reviews-page'
import { allReviews, useWork } from '@/features/reviews/reviews-store'
import { useBrand } from '@/features/schedule/posts-store'
import { demoOf, remote } from '@/lib/remote'

import { Combined } from './combined'

import {
  canHide,
  clearNoise,
  hideComment,
  messagesOf,
  peopleOf,
  sendReply,
  sendTo,
  useInbox,
  useWaiting,
} from './inbox-store'
import {
  inboxUrl,
  lookOf,
  rememberLook,
  useLook,
  viewOf,
  type InboxView,
  type Look,
} from './inbox-view'
import {
  ago,
  conversation,
  firstName,
  firstNames,
  nextAfter,
  PLATFORM,
  queue,
  stamps,
  whereFrom,
  type InboxFilter,
} from './model'

import { PageHead } from './page-head'
import { markAllRead, useUnread } from './seen-store'

/** How long a replied row takes to tick, slide and fold away before it leaves the store. */
export const LEAVE_MS = 620
/** How long a picked direction takes to write its reply. */
const WRITE_MS = 750

const FILTERS: ReadonlyArray<{ value: InboxFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'comments', label: 'Comments' },
  { value: 'dms', label: 'DMs' },
]

/** A brand made on the core: no platform inbox is read yet, so there is nothing here. */
export const NO_MESSAGES: BrandInbox = { people: [], messages: [] }

/**
 * The Inbox: every comment, mention and DM on the brand's Instagram, TikTok and Facebook that
 * needs a reply, and every Google review, in one place with one count. Reviews were a page of
 * their own until the owner asked for one Inbox; `/reviews` now leads to `?view=reviews`.
 *
 * Three looks are on trial behind `?look=` until the owner picks one: A, a quiet switch between
 * the messages and the reviews, each in its own layout; B, one list of both, newest first, with
 * a filter per source; C, one list of both, most urgent first, with a filter per kind.
 *
 * On All brands (in the switcher) the Inbox shows every brand's messages and reviews.
 */
export function InboxPage({
  view: initial = 'messages',
  look: named,
}: { view?: InboxView; look?: Look } = {}) {
  const { brand, brands } = useBrand()
  const look = useLook(named)
  React.useEffect(() => {
    if (named) rememberLook(named)
  }, [named])
  const [view, setShown] = React.useState<InboxView>(initial)
  // A link to this page from this page (the nav's Inbox) changes only the address: follow it.
  const address = useSearchParams()?.toString() ?? ''
  const [seen, setSeen] = React.useState(address)
  if (address !== seen) {
    setSeen(address)
    setShown(viewOf(new URLSearchParams(address).get('view')))
  }
  const setView = (next: InboxView) => {
    setShown(next)
    const kept = lookOf(new URLSearchParams(window.location.search).get('look'))
    window.history.replaceState(null, '', inboxUrl(next, kept))
  }
  const all = useReviewsAll() && brands.length > 1
  // Leaving the Inbox clears All brands; the URL has changed once the timer runs.
  React.useEffect(
    () => () => {
      window.setTimeout(() => {
        if (window.location.pathname !== '/inbox') setReviewsAll(false)
      })
    },
    [],
  )
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <ToReply scope={all ? brands.map((b) => b.id) : [brand.id]} />
      {look === 'a' ? (
        <LookA view={view} setView={setView} all={all} brand={brand} brands={brands} />
      ) : (
        // A switch of brand or look starts the page over: its own items, nothing selected.
        <Combined
          key={`${look}-${all ? 'all' : brand.id}`}
          order={look === 'c' ? 'urgent' : 'newest'}
          filters={look === 'd' ? 'split' : look === 'b' ? 'source' : 'kind'}
          view={view}
          setView={setView}
          all={all}
          brand={brand}
          brands={brands}
        />
      )}
    </div>
  )
}

/** What is left to reply to, said to a screen reader as it changes. */
function ToReply({ scope }: { scope: string[] }) {
  const n = useWaiting(scope) + counts(allReviews(scope), useWork()).toReply
  return (
    <p className="sr-only" aria-live="polite">
      {n === 0 ? 'Nothing to reply to' : `${n} to reply to`}
    </p>
  )
}

/**
 * Look A: a quiet switch at the top, Messages and Reviews, each with what it has to reply to.
 * Each view keeps its own layout. On All brands the messages are every brand's, in one list.
 */
function LookA({
  view,
  setView,
  all,
  brand,
  brands,
}: {
  view: InboxView
  setView: (v: InboxView) => void
  all: boolean
  brand: Brand
  brands: Brand[]
}) {
  const scope = all ? brands.map((b) => b.id) : [brand.id]
  const messages = useWaiting(scope)
  const reviews = counts(allReviews(scope), useWork()).toReply
  const bar = (
    <div className="flex items-center gap-4">
      <Segments view={view} setView={setView} messages={messages} reviews={reviews} />
      <MarkRead scope={scope} />
    </div>
  )
  const key = all ? 'all' : brand.id
  if (view === 'reviews')
    return <Reviews key={key} all={all} brand={brand} brands={brands} below={bar} />
  if (all)
    return (
      <Combined
        key={key}
        only="messages"
        order="urgent"
        filters="kind"
        view={view}
        setView={setView}
        all
        brand={brand}
        brands={brands}
        below={bar}
      />
    )
  // A brand switch starts the page over: its own messages, nothing selected.
  return (
    <Inbox
      key={key}
      brand={brand}
      data={demoOf(INBOX_BY_BRAND, brand.id) ?? NO_MESSAGES}
      below={bar}
    />
  )
}

/** Messages · Reviews: two quiet segments, each with its count of what waits for a reply. */
function Segments({
  view,
  setView,
  messages,
  reviews,
}: {
  view: InboxView
  setView: (v: InboxView) => void
  messages: number
  reviews: number
}) {
  const items: Array<{ value: InboxView; label: string; n: number }> = [
    { value: 'messages', label: 'Messages', n: messages },
    { value: 'reviews', label: 'Reviews', n: reviews },
  ]
  return (
    <div role="tablist" aria-label="Inbox" className="flex rounded-full bg-surface p-[3px]">
      {items.map((it) => {
        const on = view === it.value
        return (
          <button
            key={it.value}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => setView(it.value)}
            className={`flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] transition-[background-color,color,box-shadow] ${on ? 'bg-page font-medium text-ink shadow-soft' : 'text-ink-3 hover:text-ink'}`}
          >
            {it.label}
            {it.n > 0 && (
              <span className="text-[11.5px] font-normal text-ink-4 tabular-nums">{it.n}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * Mark all as read: the red badge on Inbox clears for the brands on screen. Nothing is posted,
 * hidden or cleared; a review stays in To reply until its reply posts. Shown only while
 * something is unread.
 */
export function MarkRead({ scope, className = '' }: { scope: string[]; className?: string }) {
  const unread = useUnread(scope)
  const work = useWork()
  return (
    <button
      type="button"
      disabled={unread === 0}
      onClick={() => markAllRead(scope, work)}
      className={`bb-press ml-auto flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[13px] whitespace-nowrap text-ink-2 transition-colors hover:border-ink hover:text-ink disabled:border-line disabled:text-ink-5 disabled:hover:border-line ${className}`}
    >
      <CheckIcon size={11} strokeWidth={2} />
      Mark all as read
    </button>
  )
}

function Inbox({
  brand,
  data: demo,
  below,
}: {
  brand: Brand
  data: BrandInbox
  below?: React.ReactNode
}) {
  const phone = usePhone()
  const { done, sentTo: routed } = useInbox(brand.id)
  // On the core the people a complaint can go to are the server's, read under `useInbox`.
  const people = remote ? peopleOf(brand.id) : demo.people
  const data = React.useMemo(() => ({ ...demo, people }), [demo, people])
  const messages = messagesOf(brand.id)
  const [filter, setFilter] = React.useState<InboxFilter>('all')
  const [selected, setSelected] = React.useState<string | null>(null)
  // The first paint is the desktop's (`usePhone`), which opens a message by itself: once the
  // screen turns out to be a phone, that message closes, so the list comes first. A message the
  // person opened stays open (a tablet turned, a window made narrow).
  const [chosen, setChosen] = React.useState<string | null>(null)
  /** A message the page opens or closes itself (Back, a filter, a reply sent): not chosen. */
  const pick = (id: string | null) => {
    setSelected(id)
    setChosen(null)
  }
  const [wasPhone, setWasPhone] = React.useState(phone)
  if (phone !== wasPhone) {
    setWasPhone(phone)
    if (phone && selected !== chosen) setSelected(null)
  }
  const [leaving, setLeaving] = React.useState<ReadonlySet<string>>(new Set())
  const { open, noise } = queue(messages, done, filter)
  const staying = open.filter((m) => !leaving.has(m.id))
  // A desktop always shows a message beside the list; a phone shows one only when it is tapped.
  const current = staying.find((m) => m.id === selected) ?? (phone ? null : (staying[0] ?? null))
  // The message a desktop opens by itself stays open when a new one arrives above it, so a reply
  // being written is not lost.
  if (current && selected !== current.id) setSelected(current.id)
  const complaints = open.filter((m) => m.tone === 'complaint')
  const rest = open.filter((m) => m.tone !== 'complaint')
  const waiting = queue(messages, done).open.filter((m) => !leaving.has(m.id))
  const caughtUp = staying.length === 0
  // No account connected: nothing can arrive, so "caught up" would say something untrue.
  const links = useConnections(brand.id)
  const unlinked = !(['ig', 'tt', 'fb'] as const).some((k) => links[k] === 'connected')
  // An account that needs signing in again is linked, but nothing comes through it meanwhile.
  const lapsed = (['ig', 'tt', 'fb'] as const).some((k) => links[k] === 'attention')

  /** The message leaves the list, then `act` sends its reply or hides it. */
  function leave(id: string, act: () => void) {
    setLeaving((s) => new Set(s).add(id))
    // On a phone the list comes back, so the reply is seen to leave it.
    pick(phone ? null : nextAfter(staying, id))
    window.setTimeout(() => {
      act()
      setLeaving((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      })
    }, LEAVE_MS)
  }
  const send = (id: string, text: string) => leave(id, () => sendReply(brand.id, id, text))
  /** Hides a comment that came through Meta; none for anything else. */
  const hide = (m: InboxMessage) =>
    canHide(brand.id, m) ? () => leave(m.id, () => hideComment(brand.id, m.id)) : undefined

  const row = (m: InboxMessage) => (
    <Row
      key={m.id}
      m={m}
      current={current?.id === m.id}
      leaving={leaving.has(m.id)}
      sentTo={routed[m.id]}
      onOpen={() => {
        setSelected(m.id)
        setChosen(m.id)
      }}
    />
  )

  // Small text tabs at the top of the list: a way to see only the DMs, not a control of its own.
  const tabs = (
    <div role="group" aria-label="Show" className="flex gap-4 px-3 pb-3">
      {FILTERS.map((f) => {
        const on = f.value === filter
        return (
          <button
            key={f.value}
            type="button"
            aria-pressed={on}
            onClick={() => {
              setFilter(f.value)
              pick(null)
            }}
            className={`h-7 text-[12.5px] transition-colors ${on ? 'font-medium text-ink' : 'text-ink-4 hover:text-ink'}`}
          >
            {f.label}
          </button>
        )
      })}
    </div>
  )

  return (
    <main className="bb-swap mx-auto flex w-full max-w-[1180px] flex-col px-10 pb-24 max-md:px-4">
      <PageHead eyebrow={brand.name} below={below} />

      {caughtUp ? (
        <div className="flex flex-col">
          {/* Only once something is left to see another way: the end of the inbox needs no tabs. */}
          {(waiting.length > 0 || filter !== 'all') && tabs}
          <div className="flex flex-col items-center">
            {unlinked && waiting.length === 0 && remote ? (
              // On the core no account can connect yet: no link to a connect that cannot work.
              <div className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-[14px] text-ink-3">No comments or DMs yet.</p>
                <NotAvailable
                  reason="Comments and DMs arrive once accounts are connected."
                  align="center"
                />
              </div>
            ) : unlinked && waiting.length === 0 ? (
              <p className="py-16 text-center text-[14px] text-ink-3">
                <Link
                  href="/brand/connections"
                  className="text-ink underline decoration-ink-5 underline-offset-4 hover:decoration-ink"
                >
                  {lapsed ? 'Reconnect your accounts' : 'Connect your accounts'}
                </Link>{' '}
                to see comments and DMs.
              </p>
            ) : (
              <CaughtUp filter={filter} />
            )}
            {noise.length > 0 && (
              <div className="w-full max-w-[420px]">
                <Noise
                  noise={noise}
                  onClear={() =>
                    clearNoise(
                      brand.id,
                      noise.map((m) => m.id),
                    )
                  }
                />
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[380px_minmax(0,1fr)] gap-10 max-lg:grid-cols-[320px_minmax(0,1fr)] max-lg:gap-6 max-md:grid-cols-1">
          <div className="flex flex-col">
            {tabs}
            {/* Complaints first, marked by a dot: no headings to read. */}
            {complaints.map(row)}
            {rest.map(row)}
            {noise.length > 0 && (
              <Noise
                noise={noise}
                onClear={() =>
                  clearNoise(
                    brand.id,
                    noise.map((m) => m.id),
                  )
                }
              />
            )}
          </div>
          {/* The open message: beside the list on a desktop, over it on a phone. */}
          {current &&
            (phone ? (
              <FullScreen onBack={() => pick(null)}>
                <Thread
                  key={current.id}
                  m={current}
                  brand={brand}
                  data={data}
                  sentTo={routed[current.id]}
                  onSend={(text) => send(current.id, text)}
                  onHide={hide(current)}
                />
              </FullScreen>
            ) : (
              // As tall as the list beside it, never taller than the screen: the two columns end
              // together on any size, and a long thread scrolls inside the panel. The column takes
              // its height from the list only (`contain: size`), so a long thread cannot stretch it.
              <div className="[contain:size]">
                <div className="sticky top-[calc(var(--header)+24px)] flex h-full max-h-[max(440px,calc(100svh-280px))] min-h-[440px] flex-col rounded-[20px] border border-line bg-page">
                  <Thread
                    key={current.id}
                    m={current}
                    brand={brand}
                    data={data}
                    sentTo={routed[current.id]}
                    onSend={(text) => send(current.id, text)}
                    onHide={hide(current)}
                  />
                </div>
              </div>
            ))}
        </div>
      )}
    </main>
  )
}

/**
 * A phone's open message, over the whole screen and the tab bar. Under the body, as the sheet is:
 * the page's own entrance motion would otherwise hold it inside the page.
 */
export function FullScreen({
  onBack,
  children,
}: {
  onBack: () => void
  children: React.ReactNode
}) {
  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])
  return createPortal(
    <div className="bb-sheet fixed inset-0 z-40 flex flex-col bg-page pt-[env(safe-area-inset-top)]">
      <button
        type="button"
        onClick={onBack}
        className="mx-3 flex h-11 shrink-0 items-center gap-1.5 self-start text-[15px] text-ink-2"
      >
        <span className="rotate-90">
          <ChevronIcon size={12} />
        </span>
        Inbox
      </button>
      {children}
    </div>,
    document.body,
  )
}

// ── The list ─────────────────────────────────────────────────────────────────────────────────

export function Avatar({ m, size = 36 }: { m: InboxMessage; size?: number }) {
  const initials = m.from.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <span
        aria-hidden="true"
        className="flex size-full items-center justify-center rounded-full bg-tile text-[12px] font-semibold text-ink-2"
      >
        {initials}
      </span>
      <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-page text-ink shadow-soft">
        <PlatformLogo platform={m.platform} size={9} />
      </span>
    </span>
  )
}

/**
 * One message in the list. A replied one ticks, slides off and folds shut, so the list closes up
 * under the user's eye instead of jumping.
 */
export function Row({
  m,
  current,
  leaving,
  sentTo,
  onOpen,
}: {
  m: InboxMessage
  current: boolean
  leaving: boolean
  sentTo?: string[]
  onOpen: () => void
}) {
  return (
    <div
      className="bb-fold"
      style={{
        gridTemplateRows: leaving ? '0fr' : '1fr',
        opacity: leaving ? 0 : 1,
        transitionDelay: leaving ? '220ms' : undefined,
      }}
    >
      <div>
        <button
          type="button"
          onClick={onOpen}
          disabled={leaving}
          aria-current={current ? 'true' : undefined}
          className={`flex w-full gap-3 rounded-[14px] px-3 py-3 text-left transition-[background-color,transform] duration-[360ms] ease-[cubic-bezier(.2,.8,.2,1)] ${current ? 'bg-surface' : 'hover:bg-surface-2'}`}
          style={{ transform: leaving ? 'translateX(14px)' : undefined }}
        >
          {leaving ? (
            <span className="bb-pop flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-page">
              <CheckIcon size={13} strokeWidth={2} />
            </span>
          ) : (
            <Avatar m={m} />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="truncate text-[14px] font-medium">{m.from.name}</span>
              {m.tone === 'complaint' && <ComplaintMark sentTo={sentTo} />}
              <span className="ml-auto shrink-0 text-[12px] text-ink-4 tabular-nums">
                {ago(m.minutes)}
              </span>
            </span>
            <span className="truncate text-[13px] text-ink-3">{m.text}</span>
          </span>
        </button>
      </div>
    </div>
  )
}

/** A complaint is a small dot by the name; once it has gone to someone, a quiet tick. */
export function ComplaintMark({ sentTo }: { sentTo?: string[] }) {
  return sentTo ? (
    <span
      title={`Sent to ${sentTo.join(', ')}`}
      aria-label={`Complaint, sent to ${firstNames(sentTo)}`}
      className="flex shrink-0 text-ink-4"
    >
      <CheckIcon size={10} />
    </span>
  ) : (
    <span
      title="Complaint"
      aria-label="Complaint"
      className="size-1.5 shrink-0 rounded-full bg-fail"
    />
  )
}

/**
 * What needs no reply (emoji, spam, a tagged friend), folded shut at the end of the list: their
 * faces, faded and stacked, and one word. Open it to check, and clear it from inside.
 */
export function Noise({ noise, onClear }: { noise: InboxMessage[]; onClear: () => void }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="mt-6 border-t border-(--cal-line) pt-3">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Muted, ${noise.length} need no reply`}
        onClick={() => setOpen((o) => !o)}
        className="group flex h-9 w-full items-center gap-2.5 px-3 text-left text-[13px] text-ink-3 transition-colors hover:text-ink"
      >
        <span
          aria-hidden="true"
          className="flex opacity-60 grayscale transition-opacity group-hover:opacity-100"
        >
          {noise.slice(0, 5).map((m, i) => (
            <span
              key={m.id}
              className={`flex size-5 items-center justify-center rounded-full bg-tile text-[8.5px] font-semibold text-ink-3 shadow-[0_0_0_1.5px_var(--page)] ${i > 0 ? '-ml-1.5' : ''}`}
            >
              {m.from.name.charAt(0).toUpperCase()}
            </span>
          ))}
        </span>
        Muted
        <ChevronIcon open={open} />
      </button>
      <Fold open={open}>
        <ul className="flex flex-col pt-1">
          {noise.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-3 py-2 text-[13px] text-ink-3">
              <Avatar m={m} size={28} />
              <span className="shrink-0 text-ink-2">{m.from.handle}</span>
              <span className="truncate">{m.text}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onClear}
          className="mt-1 flex h-9 items-center px-3 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink"
        >
          Clear
        </button>
      </Fold>
    </div>
  )
}

export function CaughtUp({ filter }: { filter: InboxFilter }) {
  const what = filter === 'dms' ? 'DMs' : filter === 'comments' ? 'comments' : 'messages'
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="bb-ring flex size-16 items-center justify-center rounded-full bg-surface">
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
          <path
            className="bb-draw"
            d="M6 13.5L11 18.5L20 8"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <h2 className="font-display text-[28px] leading-none tracking-[-0.03em]">All caught up</h2>
      <p className="max-w-[320px] text-[14px] text-ink-3">
        {filter === 'all'
          ? 'Every comment, tag and DM has its reply.'
          : `No ${what} waiting for a reply.`}
      </p>
    </div>
  )
}

// ── The open message ─────────────────────────────────────────────────────────────────────────

export function Thread({
  m,
  brand,
  data,
  sentTo: routedTo,
  onSend,
  onHide,
  named = false,
}: {
  m: InboxMessage
  brand: Brand
  data: BrandInbox
  /** All brands: the head names the brand the message is for. */
  named?: boolean
  sentTo?: string[]
  onSend: (text: string) => void
  /** Hides a comment on the platform, for one that came through Meta. */
  onHide?: () => void
}) {
  const { summary: voice } = useBrandKit(brand.id).voice
  const [picked, setPicked] = React.useState<number | null>(null)
  const [text, setText] = React.useState(m.failedReply ?? '')
  // A refused reply that comes back while the thread is open fills an empty box too.
  const [failed, setFailed] = React.useState(m.failedReply)
  if (m.failedReply !== failed) {
    setFailed(m.failedReply)
    if (m.failedReply && !text.trim()) setText(m.failedReply)
  }
  const [writing, setWriting] = React.useState(false)
  // Which pick is being written: a second pick while the first writes makes the first stand down.
  const job = React.useRef(0)
  const scroller = React.useRef<HTMLDivElement>(null)
  const items = conversation(m)
  const marks = stamps(items)

  // A long thread opens at its latest message, the one the reply answers.
  React.useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  /** A direction is picked: the AI writes its reply (simulated) into the box, over any edit. */
  function pick(i: number) {
    const id = ++job.current
    setPicked(i)
    setWriting(true)
    window.setTimeout(() => {
      if (job.current !== id) return
      setText(m.replies[i]!.text)
      setWriting(false)
    }, WRITE_MS)
  }

  // Messages from the same side with no time between them sit together as one group.
  const together = (a: number, b: number) =>
    items[a] !== undefined && items[b] !== undefined && items[a].from === items[b].from && !marks[b]

  return (
    <article
      aria-label={`${m.from.name}, ${whereFrom(m)}`}
      className="bb-swap flex min-h-0 flex-auto flex-col"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-line px-6 py-3.5 max-md:px-4 max-md:pt-1 max-md:pb-3">
        <Avatar m={m} size={36} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] font-medium">{m.from.name}</span>
          <span className="truncate text-[12.5px] text-ink-4">
            {whereFrom(m)}
            {named && ` · ${brand.name}`}
          </span>
        </div>
        {/* The post it is about, as a thumbnail at the edge, the way Instagram shows it. */}
        {m.post && <PostPeek m={m} post={m.post} />}
        {onHide && (
          <button
            type="button"
            onClick={onHide}
            className="bb-press h-8 shrink-0 rounded-full bg-surface px-3 text-[13px] text-ink-2 hover:bg-tile hover:text-ink"
          >
            Hide
          </button>
        )}
        {m.tone === 'complaint' && data.people.length > 0 && (
          <SendTo brandId={brand.id} m={m} people={data.people} sentTo={routedTo} />
        )}
      </header>

      <div
        ref={scroller}
        className="flex min-h-0 flex-auto flex-col overflow-y-auto overscroll-contain"
      >
        <ol
          aria-label="Conversation"
          className="mx-auto mt-auto flex w-full max-w-[600px] flex-col px-6 pt-6 pb-4 max-md:px-4"
        >
          {items.map((e, i) => (
            <li
              key={i}
              className={`flex flex-col ${i === 0 ? '' : together(i - 1, i) ? 'mt-1' : 'mt-3'}`}
            >
              {marks[i] && (
                <time
                  className={`self-center pb-3 text-[11.5px] text-ink-4 ${i === 0 ? '' : 'pt-4'}`}
                >
                  {marks[i]}
                </time>
              )}
              <Bubble item={e} tail={!together(i, i + 1)} />
            </li>
          ))}
        </ol>
      </div>

      <div className="shrink-0 px-6 pt-1 pb-5 max-md:px-4 max-md:pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-[552px] flex-col gap-2.5">
          {m.failedReply !== undefined && (
            <p role="status" className="text-[13px] text-fail-ink">
              Your reply did not send. Send it again, or answer in the{' '}
              {m.platform === 'fb' ? 'Facebook' : 'Instagram'} app.
            </p>
          )}
          {/* Three ways to reply, as a dialogue gives them. The pick writes the reply below. */}
          <div role="group" aria-label="Reply" className="flex flex-wrap gap-1.5">
            {m.replies.map((r, i) => {
              const on = picked === i
              return (
                <button
                  key={r.direction}
                  type="button"
                  aria-pressed={on}
                  title={`Written in ${brand.name}’s voice: ${voice}`}
                  onClick={() => pick(i)}
                  className={`bb-press h-8 rounded-full px-3 text-[13px] transition-colors ${on ? 'bg-page text-ink shadow-[inset_0_0_0_1.5px_var(--ink)]' : 'bg-surface text-ink-2 hover:bg-tile hover:text-ink'}`}
                >
                  {r.direction}
                </button>
              )
            })}
          </div>
          <div className="flex flex-col rounded-[18px] border border-line bg-page transition-colors focus-within:border-line-strong">
            <label htmlFor={`reply-${m.id}`} className="sr-only">
              Reply to {m.from.name}
            </label>
            {writing ? (
              <span
                role="status"
                aria-label="Writing"
                className="flex min-h-[64px] items-center gap-1 px-4 pt-3.5 pb-1"
              >
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="bb-pulse size-1.5 rounded-full bg-ink-4"
                    style={{ animationDelay: `${i * 160}ms` }}
                  />
                ))}
              </span>
            ) : (
              <textarea
                key={picked ?? 'own'}
                id={`reply-${m.id}`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={m.replies.length > 0 ? 'Or write your own' : 'Write a reply'}
                rows={2}
                className={`field-sizing-content max-h-[214px] min-h-[64px] resize-none bg-transparent px-4 pt-3.5 pb-1 text-[14.5px] leading-[1.5] outline-none placeholder:text-ink-5 max-md:max-h-[162px] ${picked === null ? '' : 'bb-rise'}`}
              />
            )}
            <div className="flex justify-end py-2 pr-2">
              <button
                type="button"
                onClick={() => onSend(text)}
                disabled={writing || !text.trim()}
                className="bb-press h-8 shrink-0 rounded-full bg-ink px-3.5 text-[13px] font-medium text-page disabled:opacity-40"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}

/**
 * One message in the thread. The guest's sit left and the brand's right; the last of a group
 * keeps a tail corner. A teammate's note sits apart, dashed, and says the guest never sees it.
 */
function Bubble({ item, tail }: { item: InboxEarlier; tail: boolean }) {
  if (item.from === 'note') {
    return (
      <div className="flex max-w-[82%] flex-col gap-0.5 self-center rounded-[14px] border border-dashed border-line-strong px-3.5 py-2.5 text-center">
        <span className="text-[11.5px] text-ink-4">
          {firstName(item.by ?? '')} · only the team sees this
        </span>
        <p className="text-[13.5px] leading-[1.45] text-ink-2">{item.text}</p>
      </div>
    )
  }
  const ours = item.from === 'us'
  const side = ours
    ? `self-end bg-ink text-page ${tail ? 'rounded-br-[6px]' : ''}`
    : `self-start bg-surface ${tail ? 'rounded-bl-[6px]' : ''}`
  return (
    <p className={`max-w-[80%] rounded-[18px] px-3.5 py-2 text-[14.5px] leading-[1.45] ${side}`}>
      {item.text}
    </p>
  )
}

/**
 * A complaint can go to the person who can fix it, from the thread's menu: an edge case beside
 * the reply, so it stays behind three dots. The menu starts from the suggested person and can
 * pick more (the chef and the venue manager). Each gets an alert (simulated), and the message
 * says who has it.
 */
function SendTo({
  brandId,
  m,
  people,
  sentTo: routedTo,
}: {
  brandId: Brand['id']
  m: InboxMessage
  people: BrandInbox['people']
  sentTo?: string[]
}) {
  const first = people.find((p) => p.name === m.sendTo) ?? people[0]!
  const [menu, setMenu] = React.useState(false)
  const [picked, setPicked] = React.useState<string[]>([first.name])
  const root = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!menu) return
    const onPointer = (e: PointerEvent) =>
      root.current?.contains(e.target as Node) || setMenu(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  if (routedTo) {
    const who = routedTo.map((n) => {
      const person = people.find((p) => p.name === n)
      return person ? `${n}, ${person.role}` : n
    })
    return (
      <span
        title={`${who.join('; ')}: got an alert`}
        className="bb-rise flex h-8 shrink-0 items-center gap-1.5 text-[13px] text-ink-3"
      >
        <span className="bb-pop flex">
          <CheckIcon size={11} strokeWidth={2} />
        </span>
        Sent to {firstNames(routedTo)}
      </span>
    )
  }

  const toggle = (name: string) =>
    setPicked((p) => (p.includes(name) ? p.filter((n) => n !== name) : [...p, name]))
  // In the brand's order, so "Giulia and Marco" reads the same whichever was ticked first.
  const chosen = people.map((p) => p.name).filter((n) => picked.includes(n))

  return (
    <div ref={root} className="relative -mr-1.5 shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menu}
        aria-label="More"
        onClick={() => setMenu((o) => !o)}
        className={`flex size-9 items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-surface hover:text-ink ${menu ? 'bg-surface text-ink' : ''}`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
          <circle cx="2.5" cy="7" r="1.3" />
          <circle cx="7" cy="7" r="1.3" />
          <circle cx="11.5" cy="7" r="1.3" />
        </svg>
      </button>
      {menu && (
        <div
          role="group"
          aria-label="Send to"
          className="bb-menu absolute top-10 right-0 z-20 flex w-[268px] origin-top-right flex-col rounded-[14px] bg-page p-1.5 shadow-pop"
        >
          <span className="px-3 pt-1.5 pb-2 text-[12px] text-ink-4">Send this complaint to</span>
          {people.map((p) => {
            const on = picked.includes(p.name)
            return (
              <button
                key={p.name}
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(p.name)}
                className="flex items-center gap-3 rounded-[10px] px-3 py-2 text-left transition-colors hover:bg-surface"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] font-medium">{p.name}</span>
                  <span className="text-[12px] text-ink-4">{p.role}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={`flex size-[18px] shrink-0 items-center justify-center rounded-full transition-colors ${on ? 'bg-ink text-page' : 'shadow-[inset_0_0_0_1.5px_var(--line-strong)]'}`}
                >
                  {on && <CheckIcon size={9} strokeWidth={2.4} />}
                </span>
              </button>
            )
          })}
          <button
            type="button"
            disabled={chosen.length === 0}
            onClick={() => {
              setMenu(false)
              sendTo(brandId, m.id, chosen)
            }}
            className="bb-press mt-1 h-9 rounded-[10px] bg-ink text-[13px] font-medium text-page transition-opacity disabled:opacity-30"
          >
            {chosen.length === 1 ? `Send to ${firstName(chosen[0]!)}` : `Send to ${chosen.length}`}
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * The post a message is about: a thumbnail that lifts under the pointer, and opens to the post
 * itself, the picture and its caption. A card under the thumbnail on a computer, a sheet on a phone.
 */
function PostPeek({ m, post }: { m: InboxMessage; post: NonNullable<InboxMessage['post']> }) {
  const phone = usePhone()
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const whose = m.kind === 'mention' ? 'Their post' : 'Your post'

  React.useEffect(() => {
    if (!open || phone) return
    const onPointer = (e: PointerEvent) =>
      root.current?.contains(e.target as Node) || setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, phone])

  const body = (
    <div className="flex flex-col gap-3">
      <span className="relative aspect-[4/5] max-h-[52svh] w-full overflow-hidden rounded-[12px] bg-tile">
        <Image src={post.image} alt="" fill sizes="320px" className="object-cover" />
      </span>
      <span className="flex items-center gap-1.5 text-[12px] text-ink-4">
        <PlatformLogo platform={m.platform} size={10} />
        {whose} on {PLATFORM[m.platform]}
      </span>
      <p className="text-[13.5px] leading-[1.5] text-ink-2">{post.caption}</p>
    </div>
  )

  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${whose}: ${post.caption}`}
        onClick={() => setOpen((o) => !o)}
        className={`relative block h-10 w-8 overflow-hidden rounded-[7px] bg-tile transition-[transform,box-shadow] duration-200 ease-out hover:-rotate-3 hover:scale-[1.08] hover:shadow-soft focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_3.5px_var(--ink)] focus-visible:outline-none motion-reduce:transition-none motion-reduce:hover:transform-none ${open ? 'scale-[1.08] shadow-soft' : ''}`}
      >
        <Image src={post.image} alt="" fill sizes="64px" className="object-cover" />
      </button>
      {open &&
        (phone ? (
          <Sheet title={whose} onClose={() => setOpen(false)}>
            {body}
          </Sheet>
        ) : (
          <div
            role="dialog"
            aria-label={whose}
            className="bb-menu absolute top-12 right-0 z-20 w-[300px] origin-top-right rounded-[16px] bg-page p-3 shadow-pop"
          >
            {body}
          </div>
        ))}
    </div>
  )
}
