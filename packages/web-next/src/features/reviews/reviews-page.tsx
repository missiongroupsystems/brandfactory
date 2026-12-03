'use client'

import Link from 'next/link'
import * as React from 'react'

import type { Brand } from '@/data/brands'
import { setConnectionsAll } from '@/features/connections/connections-all'
import { remote } from '@/lib/remote'

import { Star } from './parts'
import {
  allReviews,
  loadReviews,
  reviewsLinked,
  reviewsState,
  reviewsOf,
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
 * What the reviews show before their list: a new Google sign-in to make, a load that failed, no
 * location linked, no reviews yet; else the brands' standing on All brands, then `children`.
 */
export function ReviewsBody({
  all,
  own,
  loading,
  failed,
  unlinked,
  empty,
  children,
}: {
  all: boolean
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
        <>{children}</>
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
