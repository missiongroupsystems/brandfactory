'use client'

import Link from 'next/link'
import * as React from 'react'

import type { Brand } from '@/data/brands'
import { useGoogleAccounts } from '@/features/connections/google'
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
  // Every brand shown holds a Google account, and none has a location ticked (`unlinked`): one step
  // left, in the picker. A brand with no account at all still needs to connect, so it asks that.
  const accounts = useGoogleAccounts()
  const unpicked = shown.length > 0 && shown.every((b) => accounts[b.id])
  return { work, reviews, own, loading, failed, unlinked, unpicked }
}

/**
 * What the reviews show before their list: a new Google sign-in to make, a load that failed, no
 * location linked, no reviews yet; else `children`.
 */
export function ReviewsBody({
  all,
  own,
  loading,
  failed,
  unlinked,
  unpicked = false,
  empty,
  children,
}: {
  all: boolean
  own: BrandReviews | null
  loading: boolean
  failed: boolean
  unlinked: boolean
  /** Google is connected, but no location is ticked yet. */
  unpicked?: boolean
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
        <ConnectGoogle all={all} unpicked={unpicked} />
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
 * where Google Business Profile connects. A brand connected to Google with no location ticked is
 * asked to pick one there. On All brands it opens Connections' All brands.
 */
function ConnectGoogle({ all, unpicked }: { all: boolean; unpicked: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-surface">
        <Star size={18} />
      </span>
      <div className="flex flex-col gap-1.5">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">
          {unpicked
            ? all
              ? 'Pick each brand’s Google location'
              : 'Pick its Google location'
            : 'Connect Google Business Profile'}
        </h2>
        <p className="max-w-[420px] text-[14px] text-ink-3">
          {unpicked
            ? all
              ? 'Their reviews show here once a location is ticked.'
              : 'Its reviews show here once a location is ticked.'
            : all
              ? 'Link each brand to its Google location, and its reviews show here.'
              : 'Link the brand to its Google location, and its reviews show here.'}
        </p>
      </div>
      <Link
        href="/brand/connections"
        className="bb-press flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-page"
      >
        Open Connections
      </Link>
    </div>
  )
}
