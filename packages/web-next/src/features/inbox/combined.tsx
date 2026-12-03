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
import { filtered, ordered, statusOf, type Rating, type Show } from '@/features/reviews/model'
import {
  Clear,
  Filters,
  FullScreen as ReviewScreen,
  Initials,
  RatingBlock,
  Stars,
} from '@/features/reviews/parts'
import { ReviewsBody, useReviewsSource } from '@/features/reviews/reviews-page'
import { sendReply as postReview } from '@/features/reviews/reviews-store'
import { average } from '@/features/reviews/model'
import { demoOf, remote } from '@/lib/remote'

import { Avatar, ComplaintMark, FullScreen, LEAVE_MS, MarkRead, Noise, Thread } from './inbox-page'
import { useSeen } from './seen-store'
import {
  canHide,
  clearNoise,
  hideComment,
  inboxStateOf,
  messagesOf,
  peopleOf,
  sendReply,
  useInboxState,
} from './inbox-store'
import type { InboxView } from './inbox-view'
import { ago, queue } from './model'
import { PageHead } from './page-head'

/** One thing in the Inbox's list: a message to reply to, or a Google review. */
type Item =
  | { kind: 'message'; key: string; brand: Brand; m: InboxMessage; minutes: number }
  | { kind: 'review'; key: string; brand: Brand; r: Review; minutes: number }

/** What the list shows: everything, one source (B), or one kind (C). */
type Filter = 'all' | 'ig' | 'tt' | 'fb' | 'comments' | 'dms' | 'reviews'

const SOURCES: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'ig', label: 'Instagram' },
  { value: 'tt', label: 'TikTok' },
  { value: 'fb', label: 'Facebook' },
  { value: 'reviews', label: 'Google reviews' },
]
const KINDS: ReadonlyArray<{ value: Filter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'comments', label: 'Comments' },
  { value: 'dms', label: 'DMs' },
  { value: 'reviews', label: 'Reviews' },
]

function fits(it: Item, f: Filter): boolean {
  if (f === 'all') return true
  if (it.kind === 'review') return f === 'reviews'
  if (f === 'comments') return it.m.kind !== 'dm'
  if (f === 'dms') return it.m.kind === 'dm'
  return it.m.platform === f
}

/** A complaint or a review of two stars or fewer: the guest the venue can still win back. */
const urgent = (it: Item) => (it.kind === 'message' ? it.m.tone === 'complaint' : it.r.stars <= 2)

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
 * Looks B and C: the messages and the Google reviews in one list, with the open one beside it.
 * B puts the newest first and filters by source (Instagram, TikTok, Facebook, Google); C puts the
 * most urgent first (a complaint, a review of two stars or fewer) and filters by kind. The pane
 * fits the item: the thread and a reply box for a message, the review and its AI draft for a
 * review. On All brands every brand's items are in the one list, each marked with its brand.
 *
 * With `only="messages"` it is look A's messages on All brands: the same list, messages only.
 */
export function Combined({
  only,
  order,
  filters,
  view,
  setView,
  all,
  brand,
  brands,
  below,
}: {
  only?: 'messages'
  order: 'newest' | 'urgent'
  filters: 'source' | 'kind' | 'split'
  view: InboxView
  setView: (v: InboxView) => void
  all: boolean
  brand: Brand
  brands: Brand[]
  below?: React.ReactNode
}) {
  const phone = usePhone()
  const shown = React.useMemo(() => (all ? brands : [brand]), [all, brands, brand])
  const scope = shown.map((b) => b.id)
  useInboxState()
  const src = useReviewsSource(all, brand, brands)
  const { work } = src
  const marks = useSeen()
  const status = (it: Item) => (it.kind === 'review' ? statusOf(it.r, work[it.r.id]) : null)
  const [filter, setFilter] = React.useState<Filter>(
    view === 'reviews' && !only ? 'reviews' : 'all',
  )
  const [show, setShow] = React.useState<Show>('to-reply')
  const [rating, setRating] = React.useState<Rating>('all')
  // Reviews posted in this view: each stays where it was, ticked, until the view changes.
  const [keep, setKeep] = React.useState<ReadonlySet<string>>(new Set())
  const [leaving, setLeaving] = React.useState<ReadonlySet<string>>(new Set())
  const [selected, setSelected] = React.useState<string | null>(null)
  // As the messages' list: a phone shows the list first; an item the person opened stays open.
  const [chosen, setChosen] = React.useState<string | null>(null)
  const pick = (key: string | null) => {
    setSelected(key)
    setChosen(null)
  }
  const [wasPhone, setWasPhone] = React.useState(phone)
  if (phone !== wasPhone) {
    setWasPhone(phone)
    if (phone && selected !== chosen) setSelected(null)
  }
  // The address names the reviews (the nav's Inbox, or a link from `/reviews`): follow it. A
  // message chip the person picked from the reviews stays picked.
  const [lastView, setLastView] = React.useState(view)
  if (view !== lastView) {
    setLastView(view)
    const next = view === 'reviews' ? 'reviews' : filter === 'reviews' ? 'all' : filter
    if (!only && next !== filter) {
      setFilter(next)
      setKeep(new Set())
      setSelected(null)
    }
  }
  const choose = (f: Filter) => {
    setFilter(f)
    setKeep(new Set())
    pick(null)
    if (!only) setView(f === 'reviews' ? 'reviews' : 'messages')
  }

  // Every brand's open messages, and the noise apart.
  const messages: Item[] = []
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
  const reviews = only ? [] : src.reviews
  const reviewsOpen = filtered(reviews, work, 'to-reply', 'all').map(asItem)
  const onReviews = filter === 'reviews'

  // What each filter has to reply to, for its count.
  // On the split the DMs' chips count the messages only, as the picker does.
  const open = filters === 'split' ? messages : [...messages, ...reviewsOpen]
  const n = (f: Filter) => open.filter((it) => fits(it, f)).length

  let list: Item[]
  if (onReviews) {
    list = ordered(filtered(reviews, work, show, rating, keep), work, keep).map(asItem)
  } else {
    const items =
      filters === 'split'
        ? messages
        : [...messages, ...filtered(reviews, work, 'to-reply', 'all', keep).map(asItem)]
    const rank = (it: Item) => (order === 'urgent' && urgent(it) ? 0 : 1)
    list = items
      .filter((it) => fits(it, filter))
      .sort((a, b) => rank(a) - rank(b) || a.minutes - b.minutes)
  }
  const staying = list.filter((it) => !leaving.has(it.key))
  const current = staying.find((it) => it.key === selected) ?? (phone ? null : (staying[0] ?? null))
  // The item a desktop opens by itself stays open when a new one arrives above it.
  if (current && selected !== current.key) setSelected(current.key)

  // One brand with no account connected: nothing can arrive, so "caught up" would be untrue.
  const links = useConnections(brand.id)
  const unlinked = !all && !(['ig', 'tt', 'fb'] as const).some((k) => links[k] === 'connected')

  /** The message leaves the list, then `act` sends its reply or hides it. */
  function leave(key: string, act: () => void) {
    setLeaving((s) => new Set(s).add(key))
    const i = staying.findIndex((it) => it.key === key)
    const next = staying[i + 1] ?? staying[i - 1] ?? null
    pick(phone ? null : (next?.key ?? null))
    window.setTimeout(() => {
      act()
      setLeaving((s) => {
        const left = new Set(s)
        left.delete(key)
        return left
      })
    }, LEAVE_MS)
  }

  const pane = (it: Item) => {
    if (it.kind === 'review')
      return (
        <Pane
          r={it.r}
          brand={it.brand}
          w={work[it.r.id]}
          all={all}
          onPost={(text) => {
            setKeep((k) => new Set(k).add(it.r.id))
            void postReview(it.r, text)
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
        onSend={(text) => leave(it.key, () => sendReply(b.id as BrandId, m.id, text))}
        onHide={
          canHide(b.id as BrandId, m)
            ? () => leave(it.key, () => hideComment(b.id as BrandId, m.id))
            : undefined
        }
      />
    )
  }

  const options = only
    ? KINDS.filter((k) => k.value !== 'reviews')
    : filters === 'source'
      ? SOURCES.filter(
          (s) => s.value === 'all' || s.value === filter || n(s.value) > 0 || s.value === 'reviews',
        )
      : KINDS
  const picker =
    filters === 'source' && !only ? (
      <Chips options={options} filter={filter} choose={choose} n={n} />
    ) : (
      <Tabs options={options} filter={filter} choose={choose} n={n} inset={only !== undefined} />
    )

  const list_ = (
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
              !(
                marks[it.brand.id]?.has(
                  it.kind === 'message' ? `m:${it.m.id}` : `r:${it.r.googleId ?? it.r.id}`,
                ) ?? false
              ) && !(it.kind === 'review' && status(it) === 'posted')
            }
            onOpen={() => {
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

  const split = filters === 'split'
  const reviewsState = {
    all,
    brands,
    own: src.own,
    loading: src.loading,
    failed: src.failed,
    unlinked: src.unlinked,
    empty: reviews.length === 0,
  }
  const reviewFilters = (
    <Filters
      show={show}
      setShow={(s) => {
        setShow(s)
        setKeep(new Set())
      }}
      rating={rating}
      setRating={(r) => {
        setRating(r)
        setKeep(new Set())
      }}
      toReply={reviewsCount(reviews, work, rating).toReply}
      posted={reviewsCount(reviews, work, rating).posted}
      total={reviewsCount(reviews, work, rating).total}
    />
  )
  const sources = SOURCES.filter((o) => o.value !== 'reviews')
  const withMessages = sources.filter((o) => o.value !== 'all' && n(o.value) > 0)
  const splitHead = split && (
    <div className="flex flex-col gap-3 pb-2 max-md:px-1">
      <Picker
        onReviews={onReviews}
        choose={choose}
        messages={messages.length}
        reviews={reviewsOpen.length}
      />
      {onReviews
        ? !src.loading &&
          !src.failed &&
          !src.unlinked &&
          reviews.length > 0 && (
            <div className="flex flex-col gap-1 px-3">
              {reviewFilters}
              <SmallRating avg={average(reviews)} total={reviews.length} />
            </div>
          )
        : (withMessages.length > 1 || filter !== 'all') && (
            <Chips
              options={sources.filter(
                (o) => o.value === 'all' || o.value === filter || n(o.value) > 0,
              )}
              filter={filter}
              choose={choose}
              n={n}
            />
          )}
    </div>
  )
  const splitEmpty = onReviews ? (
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
          Connect your accounts
        </Link>{' '}
        to see comments and DMs.
      </p>
    )
  ) : (
    <Caught filter={filter} />
  )
  const splitList =
    staying.length === 0 ? (
      <>
        {splitEmpty}
        {noiseFold}
      </>
    ) : (
      <>
        {list_}
        {noiseFold}
      </>
    )

  const body =
    staying.length === 0 && !split ? (
      <div className="flex flex-col">
        {only && picker}
        <div className="flex flex-col items-center">
          {onReviews ? (
            <Clear show={show} rating={rating} />
          ) : unlinked && open.length === 0 && reviews.length === 0 && remote ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-[14px] text-ink-3">No comments, DMs or reviews yet.</p>
              <NotAvailable
                reason="Comments and DMs arrive once accounts are connected."
                align="center"
              />
            </div>
          ) : unlinked && open.length === 0 && reviews.length === 0 ? (
            <p className="py-16 text-center text-[14px] text-ink-3">
              <Link
                href="/brand/connections"
                className="text-ink underline decoration-ink-5 underline-offset-4 hover:decoration-ink"
              >
                Connect your accounts
              </Link>{' '}
              to see comments, DMs and reviews.
            </p>
          ) : (
            <Caught filter={filter} />
          )}
          {noiseFold && <div className="w-full max-w-[420px]">{noiseFold}</div>}
        </div>
      </div>
    ) : (
      <div className="grid grid-cols-[380px_minmax(0,1fr)] gap-10 max-lg:grid-cols-[320px_minmax(0,1fr)] max-lg:gap-6 max-md:grid-cols-1">
        <div className="flex flex-col max-md:-mx-1">
          {split ? (
            <>
              {splitHead}
              {onReviews ? <ReviewsBody {...reviewsState}>{splitList}</ReviewsBody> : splitList}
            </>
          ) : (
            <>
              {only && picker}
              {list_}
              {noiseFold}
            </>
          )}
        </div>
        {current &&
          (phone ? (
            current.kind === 'message' ? (
              <FullScreen onBack={() => pick(null)}>{pane(current)}</FullScreen>
            ) : (
              <ReviewScreen back="Inbox" onBack={() => pick(null)}>
                <div className="px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
                  {pane(current)}
                </div>
              </ReviewScreen>
            )
          ) : current.kind === 'message' ? (
            <div className="[contain:size]">
              <div className="sticky top-[calc(var(--header)+24px)] flex h-full max-h-[max(440px,calc(100svh-280px))] min-h-[440px] flex-col rounded-[20px] border border-line bg-page">
                {pane(current)}
              </div>
            </div>
          ) : (
            <div className="[contain:size]">
              <div className="sticky top-[calc(var(--header)+24px)] flex flex-col rounded-[20px] border border-line bg-page p-7 max-lg:p-5">
                {pane(current)}
              </div>
            </div>
          ))}
      </div>
    )

  return (
    <main className="bb-swap mx-auto flex w-full max-w-[1180px] flex-col px-10 pb-24 max-md:px-4">
      <PageHead
        eyebrow={split ? undefined : all ? 'All brands' : brand.name}
        action={below || !phone ? undefined : <MarkRead scope={scope} className="-mr-2" />}
        aside={
          split ? (
            <MarkRead scope={scope} />
          ) : onReviews ? (
            <RatingBlock avg={average(reviews)} total={reviews.length} />
          ) : undefined
        }
        below={
          split
            ? undefined
            : (below ?? (
                <div className="flex items-center gap-4 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:[scrollbar-width:none]">
                  {picker}
                  {!phone && <MarkRead scope={scope} />}
                </div>
              ))
        }
      />
      {onReviews && !split ? (
        <ReviewsBody
          all={all}
          brands={brands}
          own={src.own}
          loading={src.loading}
          failed={src.failed}
          unlinked={src.unlinked}
          empty={reviews.length === 0}
        >
          <div className="pb-3">
            <Filters
              show={show}
              setShow={(s) => {
                setShow(s)
                setKeep(new Set())
              }}
              rating={rating}
              setRating={(r) => {
                setRating(r)
                setKeep(new Set())
              }}
              toReply={reviewsCount(reviews, work, rating).toReply}
              posted={reviewsCount(reviews, work, rating).posted}
              total={reviewsCount(reviews, work, rating).total}
            />
          </div>
          {body}
        </ReviewsBody>
      ) : (
        body
      )}
    </main>
  )
}

function reviewsCount(
  reviews: Review[],
  work: ReturnType<typeof useReviewsSource>['work'],
  rating: Rating,
) {
  const list = filtered(reviews, work, 'all', rating)
  let posted = 0
  for (const r of list) if (statusOf(r, work[r.id]) === 'posted') posted++
  return { total: list.length, posted, toReply: list.length - posted }
}

/** The Google rating, small, under the reviews' filters. */
function SmallRating({ avg, total }: { avg: string | null; total: number }) {
  if (avg === null) return null
  return (
    <p className="flex items-center gap-1.5 text-[12px] text-ink-4">
      <span className="text-ink-2 tabular-nums">{avg}</span>
      <Stars n={Math.round(Number(avg))} size={10} label={`${avg} out of 5 stars`} />
      <span>
        {'· '}
        {total} {total === 1 ? 'review' : 'reviews'} on Google
      </span>
    </p>
  )
}

/**
 * The split's picker, at the top of the list: DMs (the comments and DMs) or Reviews, each with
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
    { on: !onReviews, label: 'DMs', n: messages, to: 'all' as Filter },
    { on: onReviews, label: 'Reviews', n: reviews, to: 'reviews' as Filter },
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

/** Look B's filters: a chip per source, its logo and what it has to reply to. */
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
                <PlatformLogo
                  platform={o.value === 'reviews' ? 'google' : (o.value as 'ig' | 'tt' | 'fb')}
                  size={12}
                />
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

/** Look C's filters (and look A's on All brands): small text tabs, each with its count. */
function Tabs({
  options,
  filter,
  choose,
  n,
  inset = false,
}: {
  options: ReadonlyArray<{ value: Filter; label: string }>
  filter: Filter
  choose: (f: Filter) => void
  n: (f: Filter) => number
  /** Over the list, in line with its rows, as the messages' own tabs. */
  inset?: boolean
}) {
  return (
    <div
      role="group"
      aria-label="Filter"
      className={`flex shrink-0 gap-5 ${inset ? 'px-3 pb-3' : ''}`}
    >
      {options.map((o) => {
        const on = o.value === filter
        const count = n(o.value)
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => choose(o.value)}
            className={`flex h-8 shrink-0 items-center gap-1.5 text-[13px] transition-colors ${on ? 'font-medium text-ink' : 'text-ink-4 hover:text-ink'}`}
          >
            {o.label}
            {count > 0 && (
              <span className="text-[11.5px] font-normal text-ink-4 tabular-nums">{count}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** A review's face in the list: the reviewer's initials, with Google's mark where a platform's sits. */
function ReviewAvatar({ r }: { r: Review }) {
  return (
    <span className="relative shrink-0" style={{ width: 36, height: 36 }}>
      <Initials name={r.author} size={36} />
      <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-page text-ink shadow-soft">
        <PlatformLogo platform="google" size={9} />
      </span>
    </span>
  )
}

/**
 * One item in the list, the same shape for a message and a review: the face with its source's
 * mark, the name, the stars of a review, the age, and one line of the words. A replied message
 * ticks, slides off and folds shut, as in the messages' own list.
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
          ) : it.kind === 'message' ? (
            <Avatar m={it.m} />
          ) : (
            <ReviewAvatar r={it.r} />
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              <span className="truncate text-[14px] font-medium">{name}</span>
              {it.kind === 'message' && it.m.tone === 'complaint' && sentTo && (
                <ComplaintMark sentTo={sentTo} />
              )}
              {it.kind === 'review' && <Stars n={it.r.stars} size={10} />}
              {status === 'posted' && (
                <span title="Posted" className="flex shrink-0 text-live">
                  <CheckIcon size={11} strokeWidth={2} />
                  <span className="sr-only">Posted</span>
                </span>
              )}
              <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[12px] text-ink-4 tabular-nums">
                {all && (
                  <span title={it.brand.name} className="flex">
                    <BrandMark brandId={it.brand.id} size={16} />
                    <span className="sr-only">{it.brand.name}</span>
                  </span>
                )}
                {short(it.minutes)}
                {unread && <span aria-label="Unread" className="size-1.5 rounded-full bg-ink" />}
              </span>
            </span>
            <span className="truncate text-[13px] text-ink-3">
              {text || 'Rated with no review.'}
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}

/** Nothing left in this filter to reply to. */
function Caught({ filter }: { filter: Filter }) {
  const what: Partial<Record<Filter, string>> = {
    comments: 'No comments waiting for a reply.',
    dms: 'No DMs waiting for a reply.',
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
        {what[filter] ?? 'Every message and review has its reply.'}
      </p>
    </div>
  )
}
