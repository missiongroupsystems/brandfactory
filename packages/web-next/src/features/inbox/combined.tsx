'use client'

import Link from 'next/link'
import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { CheckIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { usePhone } from '@/components/use-phone'
import type { Brand, BrandId } from '@/data/brands'
import { INBOX_BY_BRAND, type InboxMessage } from '@/data/inbox'
import type { Review } from '@/data/reviews'
import { useConnections } from '@/features/connections/connections-store'
import { NotAvailable } from '@/features/connections/not-available'
import { Pane } from '@/features/reviews/list-and-pane'
import {
  answered,
  filtered,
  ordered,
  statusOf,
  type Rating,
  type Show,
} from '@/features/reviews/model'
import { Clear, Face, FullScreen as ReviewScreen, Stars } from '@/features/reviews/parts'
import { ReviewsBody, useReviewsSource } from '@/features/reviews/reviews-page'
import { sendReply as postReview } from '@/features/reviews/reviews-store'
import { demoOf, loadedBrands, remote } from '@/lib/remote'

import { Avatar, ComplaintMark, FullScreen, MarkRead, Noise, Thread } from './inbox-page'
import {
  canHide,
  clearNoise,
  hideComment,
  inboxStateOf,
  messagesOf,
  peopleOf,
  replyNow,
  useInboxState,
} from './inbox-store'
import type { InboxView } from './inbox-view'
import { ago, queue } from './model'
import { PageHead } from './page-head'
import { calm, CONFIRM_MS, EASE, HeightTween, HOLD_MS, OUT_MS } from './motion'
import { useSeen, useSeenReady } from './seen-store'

/** One thing in the Inbox's list: a message to reply to, or a Google review. */
type Item =
  | { kind: 'message'; key: string; brand: Brand; m: InboxMessage; minutes: number }
  | { kind: 'review'; key: string; brand: Brand; r: Review; minutes: number }

/** What the list shows: the reviews, or the messages of every source or of one. */
type Filter = 'all' | 'ig' | 'tt' | 'fb' | 'reviews'

const SOURCES: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'ig', label: 'Instagram' },
  { value: 'tt', label: 'TikTok' },
  { value: 'fb', label: 'Facebook' },
]

const fits = (m: InboxMessage, f: Filter) => f === 'all' || m.platform === f

/** 0 for a complaint, 1 for the rest: a complaint leads the DMs. */
const complaint = (it: { m: InboxMessage }) => (it.m.tone === 'complaint' ? 0 : 1)

/** 25 → "25m", 130 → "2h", 3 days → "3d", then weeks, months and years. */
function short(minutes: number): string {
  const day = 24 * 60
  if (minutes < 7 * day) return ago(minutes)
  if (minutes < 30 * day) return `${Math.floor(minutes / (7 * day))}w`
  if (minutes < 365 * day) return `${Math.floor(minutes / (30 * day))}mo`
  return `${Math.floor(minutes / (365 * day))}y`
}

const peopleFor = (b: Brand) =>
  remote ? peopleOf(b.id) : (demoOf(INBOX_BY_BRAND, b.id)?.people ?? [])

/**
 * The Inbox's body (the owner's pick): the list on the left, under a picker between Reviews and
 * DMs (the comments, mentions and DMs), and the open item on the right: the review and its AI
 * draft, or the thread and a reply box. Under the picker, one row of filters for the chosen side:
 * To reply and Posted with a star menu, or a chip per source. A reply shows "Sent" or "Posted" a
 * moment, then its row folds away and the next one opens. On All brands every brand's items are
 * in the list, each marked with its brand.
 */
export function Combined({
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
  const phone = usePhone()
  const shown = React.useMemo(() => (all ? brands : [brand]), [all, brands, brand])
  const scope = shown.map((b) => b.id)
  useInboxState()
  const src = useReviewsSource(all, brand, brands)
  const { work } = src
  const marks = useSeen()
  const ready = useSeenReady()
  const [filter, setFilter] = React.useState<Filter>(view === 'reviews' ? 'reviews' : 'all')
  const [show, setShow] = React.useState<Show>('to-reply')
  const [rating, setRating] = React.useState<Rating>('all')
  // Reviews posted in this view: each stays where it was, ticked, until it leaves or the view
  // changes.
  const [keep, setKeep] = React.useState<ReadonlySet<string>>(new Set())
  const [leaving, setLeaving] = React.useState<ReadonlySet<string>>(new Set())
  const [selected, setSelected] = React.useState<string | null>(null)
  // A phone shows the list first; an item the person opened stays open.
  const [chosen, setChosen] = React.useState<string | null>(null)
  // The reply flow (./motion): `motion` is the phase on screen; `seq` holds the sequence's one
  // timer and the work still to do, so a click elsewhere ends it at once and the work lands.
  const [motion, setMotion] = React.useState<{
    key: string
    phase: 'confirm' | 'leave' | 'settle'
    /** Hide: the item leaves with nothing sent, so its card shows no "Sent". */
    hide?: boolean
  } | null>(null)
  const seq = React.useRef<{ key: string; timer?: number; act: () => void } | null>(null)
  const stop = React.useCallback(() => {
    const s = seq.current
    if (!s) return
    seq.current = null
    window.clearTimeout(s.timer)
    setMotion(null)
    setLeaving(new Set())
    s.act()
  }, [])
  // Leaving the page mid-sequence still sends the reply, as does a tab closed or put away.
  React.useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [stop])
  const pick = (key: string | null) => {
    if (seq.current && seq.current.key !== key) stop()
    setSelected(key)
    setChosen(null)
  }
  const [wasPhone, setWasPhone] = React.useState(phone)
  if (phone !== wasPhone) {
    setWasPhone(phone)
    if (phone && selected !== chosen) setSelected(null)
  }
  // The address names the view (the nav's Inbox, or a link from `/reviews`): follow it. A source
  // chip the person picked stays picked.
  const [lastView, setLastView] = React.useState(view)
  // A new view from the address ends a reply under way, as every other change of the list does.
  React.useEffect(() => stop(), [view, stop])
  if (view !== lastView) {
    setLastView(view)
    const next = view === 'reviews' ? 'reviews' : filter === 'reviews' ? 'all' : filter
    if (next !== filter) {
      setFilter(next)
      setKeep(new Set())
      setSelected(null)
    }
  }
  const choose = (f: Filter) => {
    setFilter(f)
    setKeep(new Set())
    pick(null)
    setView(f === 'reviews' ? 'reviews' : 'messages')
  }

  // Every brand's open messages, and the noise apart.
  const messages: Array<Item & { kind: 'message' }> = []
  const noise: Array<{ brand: Brand; m: InboxMessage }> = []
  for (const b of shown) {
    const q = queue(messagesOf(b.id), inboxStateOf(b.id).done)
    for (const m of q.open)
      messages.push({ kind: 'message', key: `${b.id}/m/${m.id}`, brand: b, m, minutes: m.minutes })
    for (const m of q.noise) noise.push({ brand: b, m })
  }
  const byId = new Map(brands.map((b) => [b.id, b]))
  const asItem = (r: Review): Item => ({
    kind: 'review',
    key: `r/${r.id}`,
    brand: byId.get(r.brandId) ?? brand,
    r,
    minutes: r.minutes,
  })
  const reviews = src.reviews
  const reviewsOpen = filtered(reviews, work, 'to-reply', 'all').length
  const onReviews = filter === 'reviews'
  /** What a source chip has to reply to. */
  const n = (f: Filter) => messages.filter((it) => fits(it.m, f)).length

  const list: Item[] = onReviews
    ? ordered(filtered(reviews, work, show, rating, keep), work, keep).map(asItem)
    : messages
        .filter((it) => fits(it.m, filter))
        // As each brand's own queue: the complaints first, then the newest, across the brands.
        .sort((a, b) => complaint(a) - complaint(b) || a.minutes - b.minutes)
  const staying = list.filter((it) => !leaving.has(it.key))
  // The list as it is now, for a step that runs later: the neighbour that opens is today's.
  const latest = React.useRef(staying)
  React.useLayoutEffect(() => {
    latest.current = staying
  })
  const current = staying.find((it) => it.key === selected) ?? (phone ? null : (staying[0] ?? null))
  // The item a desktop opens by itself stays open when a new one arrives above it.
  if (current && selected !== current.key) setSelected(current.key)

  // One brand with no account connected: nothing can arrive, so "caught up" would be untrue.
  const links = useConnections(brand.id)
  const unlinked = !all && !(['ig', 'tt', 'fb'] as const).some((k) => links[k] === 'connected')
  // An account that needs signing in again is linked, but nothing comes through it meanwhile.
  const lapsed = (['ig', 'tt', 'fb'] as const).some((k) => links[k] === 'attention')

  /** The next phase after `ms`: one timer at a time, so no two steps race. */
  function after(ms: number, then: () => void) {
    const s = seq.current
    if (!s) return
    window.clearTimeout(s.timer)
    s.timer = window.setTimeout(then, ms)
  }

  /** The sequence is over: its work lands (the reply sent, the item gone from the list). */
  function land() {
    const s = seq.current
    seq.current = null
    setLeaving(new Set())
    setMotion(null)
    s?.act()
  }

  /** The row folds away while the card cross-fades to the next item; then the work lands. */
  function out(key: string, from: Item[], hide = false) {
    const i = from.findIndex((it) => it.key === key)
    const next = from[i + 1] ?? from[i - 1] ?? null
    setLeaving(new Set([key]))
    setSelected(phone ? null : (next?.key ?? null))
    setChosen(null)
    setMotion({ key, phase: 'leave', hide })
    after(calm() ? 0 : OUT_MS, land)
  }

  /** Hide: the row leaves at once, with no confirmation. */
  function leave(key: string, act: () => void) {
    stop()
    seq.current = { key, act }
    out(key, staying, true)
  }

  /**
   * A reply went: the button confirms and holds, then the row leaves; or, where the item stays
   * in the list (`go` false), the box settles into the posted reply.
   */
  function finish(key: string, act: () => void, go = true) {
    if (seq.current?.key !== key) stop()
    seq.current = { key, act }
    setMotion({ key, phase: 'confirm' })
    after(CONFIRM_MS + HOLD_MS, () => {
      if (go) return out(key, latest.current)
      setMotion({ key, phase: 'settle' })
      after(OUT_MS, land)
    })
  }

  const pane = (it: Item) => {
    if (it.kind === 'review')
      return (
        <Pane
          r={it.r}
          brand={it.brand}
          w={work[it.r.id]}
          all={all}
          confirm={motion?.key === it.key}
          onPost={(text) => {
            const toReply = show === 'to-reply'
            const unkeep = () =>
              setKeep((k) => {
                const left = new Set(k)
                left.delete(it.r.id)
                return left
              })
            setKeep((k) => new Set(k).add(it.r.id))
            // The box holds its words while Google answers.
            stop()
            seq.current = { key: it.key, act: () => {} }
            setMotion({ key: it.key, phase: 'confirm' })
            void postReview(it.r, text).then((posted) => {
              // The person moved on meanwhile: a posted review still leaves To reply.
              if (seq.current?.key !== it.key) {
                if (posted && toReply) unkeep()
                return
              }
              if (!posted) {
                seq.current = null
                setMotion(null)
                return
              }
              // In To reply, a posted review leaves and the next one opens.
              finish(it.key, () => toReply && unkeep(), toReply)
            })
          }}
        />
      )
    const b = it.brand
    const m = it.m
    return (
      <Thread
        key={it.key}
        m={m}
        brand={b}
        data={{ people: peopleFor(b), messages: [] }}
        sentTo={inboxStateOf(b.id).sentTo[m.id]}
        named={all}
        sent={motion?.key === it.key && !motion.hide}
        onSend={(text) =>
          finish(
            it.key,
            // Refused while "Sent" shows: the motion ends and the message stays open.
            replyNow(b.id as BrandId, m.id, text, () => {
              if (seq.current?.key !== it.key) return
              window.clearTimeout(seq.current.timer)
              seq.current = null
              setMotion(null)
              setLeaving(new Set())
            }),
          )
        }
        onHide={
          canHide(b.id as BrandId, m)
            ? () => leave(it.key, () => hideComment(b.id as BrandId, m.id))
            : undefined
        }
      />
    )
  }

  // While a row leaves, its item fades out in the card over the next one rising in. Each layer
  // keeps its item's key, so the replied one is not drawn again as it goes.
  const outgoing =
    motion?.phase === 'leave' && !phone
      ? list.find((it) => it.key === motion.key && (current === null || it.kind === current.kind))
      : undefined
  const shown_ = current ?? outgoing ?? null
  const layers = (fill: boolean) =>
    [outgoing, current].map(
      (it) =>
        it && (
          <div
            key={it.key}
            inert={it === outgoing || undefined}
            aria-hidden={it === outgoing || undefined}
            className={
              it === outgoing
                ? `bb-pane-out pointer-events-none absolute ${fill ? 'inset-0 flex flex-col' : 'inset-x-0 top-0'}`
                : `${outgoing ? 'bb-pane-next' : 'bb-pane-in'} ${fill ? 'flex min-h-0 flex-1 flex-col' : ''}`
            }
          >
            {pane(it)}
          </div>
        ),
    )

  const rows = (
    <ol aria-label="Inbox" className="flex flex-col">
      {list.map((it) => (
        <li key={it.key}>
          <ItemRow
            it={it}
            all={all}
            w={it.kind === 'review' ? work[it.r.id] : undefined}
            current={current?.key === it.key}
            leaving={leaving.has(it.key)}
            sentTo={it.kind === 'message' ? inboxStateOf(it.brand.id).sentTo[it.m.id] : undefined}
            unread={
              ready &&
              !(
                marks[it.brand.id]?.has(
                  it.kind === 'message' ? `m:${it.m.id}` : `r:${it.r.googleId ?? it.r.id}`,
                ) ?? false
              ) &&
              !(it.kind === 'review' && (answered(it.r, work[it.r.id]) || it.r.readOnArrival))
            }
            onOpen={() => {
              if (seq.current && seq.current.key !== it.key) stop()
              setSelected(it.key)
              setChosen(it.key)
            }}
          />
        </li>
      ))}
    </ol>
  )

  const noiseFold = !onReviews && noise.length > 0 && (
    <Noise
      noise={noise.map((x) => x.m)}
      onClear={() => {
        for (const b of shown) {
          const ids = noise.filter((x) => x.brand.id === b.id).map((x) => x.m.id)
          if (ids.length > 0) clearNoise(b.id as BrandId, ids)
        }
      }}
    />
  )

  const withMessages = SOURCES.filter((o) => o.value !== 'all' && n(o.value) > 0)
  const head = (
    <div className="flex flex-col gap-3 pb-2 max-md:px-1">
      <Picker
        onReviews={onReviews}
        choose={choose}
        messages={messages.length}
        reviews={reviewsOpen}
      />
      {onReviews
        ? !src.loading &&
          !src.failed &&
          !src.unlinked &&
          reviews.length > 0 && (
            <ReviewTabs
              show={show}
              setShow={(s) => {
                stop()
                setShow(s)
                setKeep(new Set())
              }}
              rating={rating}
              setRating={(r) => {
                stop()
                setRating(r)
                setKeep(new Set())
              }}
              toReply={filtered(reviews, work, 'to-reply', rating).length}
            />
          )
        : (withMessages.length > 1 || filter !== 'all') && (
            <Chips
              options={SOURCES.filter(
                (o) => o.value === 'all' || o.value === filter || n(o.value) > 0,
              )}
              filter={filter}
              choose={choose}
              n={n}
            />
          )}
    </div>
  )
  const empty = onReviews ? (
    <Clear show={show} rating={rating} />
  ) : unlinked && messages.length === 0 && !all ? (
    remote ? (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-[14px] text-ink-3">No comments or DMs yet.</p>
        <NotAvailable
          reason="Comments and DMs arrive once accounts are connected."
          align="center"
        />
      </div>
    ) : (
      <p className="py-16 text-center text-[14px] text-ink-3">
        <Link
          href="/brand/connections"
          className="text-ink underline decoration-ink-5 underline-offset-4 hover:decoration-ink"
        >
          {lapsed ? 'Reconnect your accounts' : 'Connect your accounts'}
        </Link>{' '}
        to see comments and DMs.
      </p>
    )
  ) : (
    <Caught filter={filter} />
  )
  const body = (
    <>
      {list.length === 0 ? empty : rows}
      {noiseFold}
    </>
  )

  const content = onReviews ? (
    <ReviewsBody
      all={all}
      own={src.own}
      loading={src.loading}
      failed={src.failed}
      unlinked={src.unlinked}
      unpicked={src.unpicked}
      empty={reviews.length === 0}
    >
      {body}
    </ReviewsBody>
  ) : (
    body
  )
  // The list is empty and no item is open beside it: on a wide screen the state spans the page.
  // Only once settled: while the brands or their reviews load, the list keeps its column, so it
  // does not jump from the middle to the left when it comes in.
  const settledBrands = !remote || shown.every((b) => loadedBrands().includes(b.id))
  const alone = list.length === 0 && !shown_ && settledBrands && !(onReviews && src.loading)

  return (
    <main className="bb-swap mx-auto flex w-full max-w-[1180px] flex-col px-10 pb-24 max-md:px-4">
      <PageHead aside={<MarkRead scope={scope} />} />
      <div className="grid grid-cols-[380px_minmax(0,1fr)] gap-x-10 max-lg:grid-cols-[320px_minmax(0,1fr)] max-lg:gap-x-6 max-md:grid-cols-1">
        <div className="flex flex-col max-md:-mx-1">
          {head}
          {!alone && content}
        </div>
        {/* Nothing to list and nothing open: the tab's state stands in the middle of the page,
            under the head's switch, not in the list's column with a blank half beside it. */}
        {alone && (
          <div data-alone="" className="col-span-full mx-auto w-full max-w-[560px]">
            {content}
          </div>
        )}
        {phone
          ? current &&
            (current.kind === 'message' ? (
              <FullScreen onBack={() => pick(null)}>{pane(current)}</FullScreen>
            ) : (
              <ReviewScreen back="Inbox" onBack={() => pick(null)}>
                <div className="px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
                  {pane(current)}
                </div>
              </ReviewScreen>
            ))
          : shown_ &&
            (shown_.kind === 'message' ? (
              <div className="[contain:size] max-md:hidden">
                <div className="sticky top-[calc(var(--header)+24px)] flex h-full max-h-[max(440px,calc(100svh-280px))] min-h-[440px] flex-col rounded-[20px] border border-line bg-page">
                  <div className="relative flex min-h-0 flex-1 flex-col">{layers(true)}</div>
                </div>
              </div>
            ) : (
              <div className="[contain:size] max-md:hidden">
                <div className="sticky top-[calc(var(--header)+24px)] flex flex-col rounded-[20px] border border-line bg-page p-7 max-lg:p-5">
                  <HeightTween active={motion !== null}>
                    <div className="relative">{layers(false)}</div>
                  </HeightTween>
                </div>
              </div>
            ))}
      </div>
    </main>
  )
}

/**
 * The picker at the top of the list: Reviews or DMs (the comments, mentions and DMs), each with
 * what it has to reply to.
 */
function Picker({
  onReviews,
  choose,
  messages,
  reviews,
}: {
  onReviews: boolean
  choose: (f: Filter) => void
  messages: number
  reviews: number
}) {
  const items = [
    { on: onReviews, label: 'Reviews', n: reviews, to: 'reviews' as Filter },
    { on: !onReviews, label: 'DMs', n: messages, to: 'all' as Filter },
  ]
  return (
    <div
      role="tablist"
      aria-label="Inbox"
      className="grid grid-cols-2 rounded-full bg-surface p-[3px]"
    >
      {items.map((it) => (
        <button
          key={it.label}
          type="button"
          role="tab"
          aria-selected={it.on}
          onClick={() => !it.on && choose(it.to)}
          className={`flex h-9 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13.5px] transition-[background-color,color,box-shadow] ${it.on ? 'bg-page font-medium text-ink shadow-soft' : 'text-ink-2 hover:text-ink'}`}
        >
          {it.label}
          {it.n > 0 && (
            <span className="text-[11.5px] font-normal text-ink-3 tabular-nums">{it.n}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/**
 * The reviews' one row of filters: To reply (with what is left) and Posted, and a small filter
 * button whose menu holds the star filter.
 */
function ReviewTabs({
  show,
  setShow,
  rating,
  setRating,
  toReply,
}: {
  show: Show
  setShow: (s: Show) => void
  rating: Rating
  setRating: (r: Rating) => void
  toReply: number
}) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])
  const tab = (on: boolean) =>
    `flex h-8 items-center gap-1.5 rounded-full text-[13.5px] transition-colors ${on ? 'font-medium text-ink' : 'text-ink-3 hover:text-ink'}`
  const shownTab = show === 'posted' ? 'posted' : 'to-reply'
  return (
    <div className="flex items-center gap-5 px-3">
      <div role="group" aria-label="Show" className="flex gap-5">
        <button
          type="button"
          aria-pressed={shownTab === 'to-reply'}
          onClick={() => setShow('to-reply')}
          className={tab(shownTab === 'to-reply')}
        >
          To reply
          {toReply > 0 && (
            <span className="text-[12px] font-normal text-ink-3 tabular-nums">{toReply}</span>
          )}
        </button>
        <button
          type="button"
          aria-pressed={shownTab === 'posted'}
          onClick={() => setShow('posted')}
          className={tab(shownTab === 'posted')}
        >
          Posted
        </button>
      </div>
      <div ref={root} className="relative ml-auto">
        <button
          type="button"
          aria-label={rating === 'critical' ? 'Filter: 1–3 stars' : 'Filter'}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className={`relative flex size-8 items-center justify-center rounded-full transition-colors hover:bg-surface hover:text-ink ${open || rating === 'critical' ? 'bg-surface text-ink' : 'text-ink-2'}`}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none">
            <path
              d="M2 3.5h10M4 7h6M6 10.5h2"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          {rating === 'critical' && (
            <span
              aria-hidden="true"
              className="absolute top-1 right-1 size-1.5 rounded-full bg-ink"
            />
          )}
        </button>
        {open && (
          <div
            role="menu"
            aria-label="Stars"
            className="absolute top-10 right-0 z-30 flex w-44 flex-col rounded-[14px] border border-line bg-page p-1.5 shadow-lg"
          >
            {(
              [
                { value: 'all', label: 'All stars' },
                { value: 'critical', label: '1–3 stars' },
              ] as const
            ).map((o) => (
              <button
                key={o.value}
                type="button"
                role="menuitemradio"
                aria-checked={rating === o.value}
                onClick={() => {
                  setRating(o.value)
                  setOpen(false)
                }}
                className="flex h-9 items-center justify-between rounded-[10px] px-2.5 text-left text-[13.5px] text-ink hover:bg-surface"
              >
                {o.label}
                {rating === o.value && <CheckIcon size={12} strokeWidth={2} />}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** The DMs' filters: a chip per source, its logo and what it has to reply to. */
function Chips({
  options,
  filter,
  choose,
  n,
}: {
  options: ReadonlyArray<{ value: Filter; label: string }>
  filter: Filter
  choose: (f: Filter) => void
  n: (f: Filter) => number
}) {
  return (
    <div role="group" aria-label="Filter" className="flex shrink-0 gap-1.5">
      {options.map((o) => {
        const on = o.value === filter
        const count = n(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => choose(o.value)}
            className={`bb-press flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] transition-colors ${on ? 'bg-page text-ink shadow-[inset_0_0_0_1.5px_var(--ink)]' : 'bg-surface text-ink-2 hover:bg-tile hover:text-ink'}`}
          >
            {o.value === 'all' ? (
              'All'
            ) : (
              <>
                <PlatformLogo platform={o.value as 'ig' | 'tt' | 'fb'} size={12} />
                <span className="sr-only">{o.label}</span>
              </>
            )}
            {count > 0 && (
              <span className={`text-[11.5px] tabular-nums ${on ? 'text-ink-2' : 'text-ink-3'}`}>
                {count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/**
 * One item in the list: the face (a message's carries its source's mark), the name, a review's
 * stars, the brand on All brands, the age and a dot while unread, then one line of the words. A
 * replied item ticks, slides off and folds shut.
 */
function ItemRow({
  it,
  all,
  w,
  current,
  leaving,
  sentTo,
  unread = false,
  onOpen,
}: {
  it: Item
  all: boolean
  w?: Parameters<typeof statusOf>[1]
  current: boolean
  leaving: boolean
  sentTo?: string[]
  /** Not marked as read: a small dot, by the time. */
  unread?: boolean
  onOpen: () => void
}) {
  const name = it.kind === 'message' ? it.m.from.name : it.r.author
  const text = it.kind === 'message' ? it.m.text : it.r.text
  const status = it.kind === 'review' ? statusOf(it.r, w) : null
  return (
    <div
      className="bb-fold"
      style={{
        gridTemplateRows: leaving ? '0fr' : '1fr',
        opacity: leaving ? 0 : 1,
        transform: leaving ? 'translateX(8px)' : undefined,
        transition: ['grid-template-rows', 'opacity', 'transform']
          .map((x) => `${x} ${OUT_MS}ms ${EASE}`)
          .join(', '),
      }}
    >
      <div>
        <button
          type="button"
          onClick={onOpen}
          disabled={leaving}
          aria-current={current ? 'true' : undefined}
          className={`flex w-full gap-3 rounded-[14px] px-3 py-3 text-left transition-[background-color] duration-[350ms] ease-[cubic-bezier(0.2,0,0,1)] ${current ? 'bg-surface' : 'hover:bg-surface-2'}`}
        >
          {it.kind === 'message' ? (
            <Avatar m={it.m} />
          ) : (
            <Face name={it.r.author} photo={it.r.photo} size={36} />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="truncate text-[14px] font-medium">{name}</span>
              {it.kind === 'message' && it.m.tone === 'complaint' && (
                <ComplaintMark sentTo={sentTo} />
              )}
              {it.kind === 'review' && <Stars n={it.r.stars} size={10} />}
              {status === 'posted' && <span className="sr-only">Posted</span>}
              <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[12px] text-ink-4 tabular-nums">
                {all && (
                  <span title={it.brand.name} className="flex">
                    <BrandMark brandId={it.brand.id} size={16} />
                    <span className="sr-only">{it.brand.name}</span>
                  </span>
                )}
                {short(it.minutes)}
                {unread && (
                  <>
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-ink" />
                    <span className="sr-only">Unread</span>
                  </>
                )}
              </span>
            </span>
            <span className="truncate text-[13px] text-ink-3">
              {it.kind === 'review' && it.r.outlet && (
                <span className="text-ink-4">{it.r.outlet} · </span>
              )}
              {text || 'Rated with no review.'}
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}

/** Nothing left among the messages to reply to. */
function Caught({ filter }: { filter: Filter }) {
  const what: Partial<Record<Filter, string>> = {
    ig: 'Nothing on Instagram waits for a reply.',
    tt: 'Nothing on TikTok waits for a reply.',
    fb: 'Nothing on Facebook waits for a reply.',
  }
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
        {what[filter] ?? 'Every comment and DM has its reply.'}
      </p>
    </div>
  )
}
