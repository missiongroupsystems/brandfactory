'use client'

import Link from 'next/link'
import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import type { Brand } from '@/data/brands'
import type { Review } from '@/data/reviews'
import { setConnectionsAll } from '@/features/connections/connections-all'
import { PageHead } from '@/features/inbox/page-head'
import { remote } from '@/lib/remote'

import { ListAndPane } from './list-and-pane'
import { average, counts, filtered, ordered, type Rating, type Show } from './model'
import { Clear, Filters, RatingBlock, Star } from './parts'
import {
  allReviews,
  loadReviews,
  reviewsLinked,
  reviewsState,
  reviewsOf,
  sendReply,
  useBrandReviews,
  type BrandReviews,
  useWork,
} from './reviews-store'

/**
 * A brand's reviews (or, on All brands, every brand's) and how their load stands. In the demo
 * they are the demo's, loaded at once. On the core they are what the server read from each
 * brand's Google Business Profile location; a brand with no location linked leads to Connections.
 */
export function useReviewsSource(all: boolean, brand: Brand, brands: Brand[]) {
  const work = useWork()
  const shown = all ? brands : [brand]
  const ids = shown.map((b) => b.id).join(',')
  React.useEffect(() => {
    if (!remote) return
    for (const id of ids.split(',')) {
      loadReviews(id).catch((err: unknown) => console.error('reviews', err))
    }
  }, [ids])
  const own = useBrandReviews(brand.id)
  const reviews = all ? allReviews(brands.map((b) => b.id)) : reviewsOf(brand.id)
  // On the core, the brands whose reviews are read: a location is linked.
  const linked = useLinked(shown)
  // On the core, every brand shown has loaded (or failed to) before the page says anything.
  const states = shown.map((b) => (remote ? reviewsState(b.id) : 'loaded'))
  const loading = states.includes('loading')
  const failed = !loading && states.every((s) => s === 'failed')
  // On the core, a brand with no location: nothing to read until it is connected.
  const unlinked =
    remote && !loading && !failed && (all ? linked === 0 : own !== null && !own.linked)
  return { work, reviews, own, loading, failed, unlinked }
}

/**
 * The Inbox's reviews: every Google review of the brand (or, on All brands, of every brand) with
 * the reply to post beside it: an AI draft in the brand's voice, edited in place, Regenerate for
 * another, and Post reply. The worst ratings that need a reply come first: a list, and the open
 * review beside it. `below` is what the Inbox puts under its title (the switch to the messages).
 */
export function Reviews({
  all,
  brand,
  brands,
  below,
}: {
  all: boolean
  brand: Brand
  brands: Brand[]
  below?: React.ReactNode
}) {
  const { work, reviews, own, loading, failed, unlinked } = useReviewsSource(all, brand, brands)
  const [show, setShow] = React.useState<Show>('to-reply')
  const [rating, setRating] = React.useState<Rating>('all')
  // Posted in this visit: each stays where it was, ticked, until the view changes.
  const [keep, setKeep] = React.useState<ReadonlySet<string>>(new Set())
  const view = (fn: () => void) => {
    fn()
    setKeep(new Set())
  }
  // The tabs count what the rating filter leaves.
  const tabs = counts(filtered(reviews, work, 'all', rating), work)
  const list = ordered(filtered(reviews, work, show, rating, keep), work, keep)
  const byId = React.useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands])
  const brandOf = (r: Review) => byId.get(r.brandId) ?? brand
  const onPost = (r: Review, text: string) => {
    // Kept in view first: once posted, the review stays where it was, ticked.
    setKeep((k) => new Set(k).add(r.id))
    void sendReply(r, text)
  }

  return (
    <main className="bb-swap mx-auto flex w-full max-w-[1180px] flex-col px-10 pb-24 max-md:px-4">
      <PageHead
        eyebrow={all ? 'All brands' : brand.name}
        aside={<RatingBlock avg={average(reviews)} total={reviews.length} />}
        below={below}
      />
      <ReviewsBody
        all={all}
        brands={brands}
        own={own}
        loading={loading}
        failed={failed}
        unlinked={unlinked}
        empty={reviews.length === 0}
      >
        <div className="pb-3">
          <Filters
            show={show}
            setShow={(s) => view(() => setShow(s))}
            rating={rating}
            setRating={(r) => view(() => setRating(r))}
            toReply={tabs.toReply}
            posted={tabs.posted}
            total={tabs.total}
          />
        </div>
        {list.length === 0 ? (
          <Clear show={show} rating={rating} />
        ) : (
          <ListAndPane list={list} brandOf={brandOf} work={work} all={all} onPost={onPost} />
        )}
      </ReviewsBody>
    </main>
  )
}

/**
 * What the reviews show before their list: a new Google sign-in to make, a load that failed, no
 * location linked, no reviews yet; else the brands' standing on All brands, then `children`.
 */
export function ReviewsBody({
  all,
  brands,
  own,
  loading,
  failed,
  unlinked,
  empty,
  strip = true,
  children,
}: {
  /** All brands: the strip of each brand's rating over the list. */
  strip?: boolean
  all: boolean
  brands: Brand[]
  own: BrandReviews | null
  loading: boolean
  failed: boolean
  unlinked: boolean
  empty: boolean
  children: React.ReactNode
}) {
  return (
    <>
      {own?.error === 'GOOGLE_RECONNECT' && !all && (
        <p role="status" className="-mt-4 pb-6 text-[13.5px] text-fail-ink">
          Google needs a new sign-in.{' '}
          <Link href="/brand/connections" className="font-medium underline">
            Open Connections
          </Link>
        </p>
      )}
      {loading ? null : failed ? (
        <p role="alert" className="py-16 text-center text-[14px] text-ink-3">
          The reviews did not load. Try again in a minute.
        </p>
      ) : unlinked ? (
        <ConnectGoogle all={all} />
      ) : empty ? (
        <div className="flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-[14px] text-ink-3">
            {remote
              ? 'New Google reviews show here within 15 minutes.'
              : 'Google reviews arrive once Google Business Profile is connected.'}
          </p>
        </div>
      ) : (
        <>
          {all && strip && <BrandStrip brands={brands} />}
          {children}
        </>
      )}
    </>
  )
}

/** How many of the brands have a Google location linked, on the core. */
function useLinked(brands: Brand[]): number {
  useWork()
  return brands.filter((b) => reviewsLinked(b.id)).length
}

/**
 * The page's empty state on the core when no location is linked: one clear step, to Connections,
 * where Google Business Profile connects. On All brands it opens Connections' All brands.
 */
function ConnectGoogle({ all }: { all: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-surface">
        <Star size={18} />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">
          Connect Google Business Profile
        </h2>
        <p className="max-w-[360px] text-[14px] text-ink-3">
          {all
            ? 'Link each brand to its Google location, and its reviews show here.'
            : 'Link the brand to its Google location, and its reviews show here.'}
        </p>
      </div>
      <Link
        href="/brand/connections"
        onClick={() => all && setConnectionsAll(true)}
        className="bb-press flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-page"
      >
        Open Connections
      </Link>
    </div>
  )
}

/**
 * On All brands, each brand's standing in one line: its coin, its rating and what it has left to
 * reply to, so the brand that needs the team reads before any review does.
 */
function BrandStrip({ brands }: { brands: Brand[] }) {
  const work = useWork()
  return (
    <ul
      aria-label="Brands"
      className="mb-6 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-px overflow-hidden rounded-[18px] border border-line bg-line max-md:grid-cols-1"
    >
      {brands.map((b) => {
        const rs = reviewsOf(b.id)
        const left = counts(rs, work).toReply
        const avg = average(rs)
        const off = remote && !reviewsLinked(b.id)
        return (
          <li key={b.id} className="flex items-center gap-3 bg-page px-4 py-3.5 max-md:py-2.5">
            <BrandMark brandId={b.id} size={32} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[14px] font-medium">{b.name}</span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-ink-4">
                {off ? (
                  'Not connected'
                ) : avg ? (
                  <>
                    <span className="text-ink-2 tabular-nums">{avg}</span>
                    <Star />
                    <span>· {rs.length} reviews</span>
                  </>
                ) : (
                  'No reviews yet'
                )}
              </span>
            </span>
            {off ? (
              <Link
                href="/brand/connections"
                onClick={() => setConnectionsAll(true)}
                className="shrink-0 text-[12.5px] font-medium text-ink underline-offset-2 hover:underline"
              >
                Connect
              </Link>
            ) : (
              <span
                className={`shrink-0 text-[12.5px] tabular-nums ${left > 0 ? 'font-medium text-ink' : 'text-ink-4'}`}
              >
                {left > 0 ? `${left} to reply` : 'Done'}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
