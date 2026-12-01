'use client'

import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { BrandMark } from '@/components/brand-mark'
import type { Brand } from '@/data/brands'
import type { Review } from '@/data/reviews'
import { NotAvailable } from '@/features/connections/not-available'
import { useBrand } from '@/features/schedule/posts-store'

import { LookA, LookB, LookC } from './looks'
import { average, counts, filtered, ordered, type Rating, type Show } from './model'
import { Clear, EYEBROW, Filters, RatingBlock, Star } from './parts'
import { setReviewsAll, useReviewsAll } from './reviews-all'
import { allReviews, postReply, reviewsOf, useWork } from './reviews-store'

/** `?look=a|b|c`: three layouts on the same reviews, until the owner picks one. */
export type Look = 'a' | 'b' | 'c'

/**
 * Every Google review of the brand (or, on All brands, of every brand) with the reply to post
 * beside it: an AI draft in the brand's voice, edited in place, Regenerate for another, and Post
 * reply. The worst ratings that need a reply come first. Phase 1 runs on the demo's reviews; on
 * the core no review is read until Google Business Profile is connected.
 */
export function ReviewsPage({ look }: { look: Look }) {
  const { brand, brands } = useBrand()
  // "All brands" in the header's switcher, on Reviews only.
  const all = useReviewsAll() && brands.length > 1
  // Leaving Reviews clears it; the URL has changed once the timer runs.
  React.useEffect(
    () => () => {
      window.setTimeout(() => {
        if (window.location.pathname !== '/reviews') setReviewsAll(false)
      })
    },
    [],
  )
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      {/* A switch starts the page over: its own reviews, its filters back to "To reply". */}
      <Reviews key={all ? 'all' : brand.id} look={look} all={all} brand={brand} brands={brands} />
    </div>
  )
}

function Reviews({
  look,
  all,
  brand,
  brands,
}: {
  look: Look
  all: boolean
  brand: Brand
  brands: Brand[]
}) {
  const work = useWork()
  const reviews = all ? allReviews(brands.map((b) => b.id)) : reviewsOf(brand.id)
  const [show, setShow] = React.useState<Show>('to-reply')
  const [rating, setRating] = React.useState<Rating>('all')
  // Posted in this visit: each stays where it was, ticked, until the view changes.
  const [keep, setKeep] = React.useState<ReadonlySet<string>>(new Set())
  const view = (fn: () => void) => {
    fn()
    setKeep(new Set())
  }
  const c = counts(reviews, work)
  // The tabs count what the rating filter leaves; the headline counts every review.
  const tabs = counts(filtered(reviews, work, 'all', rating), work)
  // Look C groups by status itself: it shows every status.
  const list = ordered(
    filtered(reviews, work, look === 'c' ? 'all' : show, rating, keep),
    work,
    keep,
  )
  const byId = React.useMemo(() => new Map(brands.map((b) => [b.id, b])), [brands])
  const brandOf = (r: Review) => byId.get(r.brandId) ?? brand
  const onPost = (r: Review, text: string) => {
    postReply(r.id, text)
    setKeep((k) => new Set(k).add(r.id))
  }

  return (
    <main
      className={`bb-swap mx-auto flex w-full ${look === 'c' ? 'max-w-[860px]' : 'max-w-[1180px]'} flex-col px-10 pb-24 max-md:px-4`}
    >
      <div className="flex items-end justify-between gap-6 pt-6 pb-8 max-md:flex-col max-md:items-start max-md:gap-4 max-md:pt-2 max-md:pb-6">
        <div className="flex flex-col gap-3">
          <span className={EYEBROW}>{all ? 'All brands' : brand.name}</span>
          <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
            Reviews
          </h1>
          <p className="text-[15px] text-ink-3" aria-live="polite">
            {reviews.length === 0
              ? 'No reviews yet.'
              : c.toReply === 0
                ? 'Every review has its reply.'
                : `${c.toReply} to reply to`}
          </p>
        </div>
        <RatingBlock avg={average(reviews)} total={reviews.length} />
      </div>

      {reviews.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <NotAvailable
            reason="Google reviews arrive once Google Business Profile is connected."
            align="center"
          />
        </div>
      ) : (
        <>
          {all && <BrandStrip brands={brands} />}
          <div className="pb-3">
            <Filters
              show={show}
              setShow={(s) => view(() => setShow(s))}
              rating={rating}
              setRating={(r) => view(() => setRating(r))}
              toReply={tabs.toReply}
              posted={tabs.posted}
              total={tabs.total}
              withShow={look !== 'c'}
            />
          </div>
          {list.length === 0 ? (
            <Clear show={look === 'c' ? 'all' : show} rating={rating} />
          ) : (
            (() => {
              const p = { list, brandOf, work, all, onPost }
              return look === 'b' ? (
                <LookB {...p} />
              ) : look === 'c' ? (
                <LookC {...p} />
              ) : (
                <LookA {...p} />
              )
            })()
          )}
        </>
      )}
    </main>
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
        return (
          <li key={b.id} className="flex items-center gap-3 bg-page px-4 py-3.5 max-md:py-2.5">
            <BrandMark brandId={b.id} size={32} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[14px] font-medium">{b.name}</span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-ink-4">
                {avg ? (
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
            <span
              className={`shrink-0 text-[12.5px] tabular-nums ${left > 0 ? 'font-medium text-ink' : 'text-ink-4'}`}
            >
              {left > 0 ? `${left} to reply` : 'Done'}
            </span>
          </li>
        )
      })}
    </ul>
  )
}
