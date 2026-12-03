'use client'

import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { BrandMark } from '@/components/brand-mark'
import { Media } from '@/components/media'
import type { BrandId } from '@/data/brands'
import { INSIGHTS_BY_BRAND } from '@/data/insights'
import { useBrandKit } from '@/features/brand/brand-store'
import { k, type PostedItem } from '@/features/posted/model'
import { usePostedOf } from '@/features/posted/posted-store'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'
import { addDays, todayDate } from '@/lib/dates'
import { remote } from '@/lib/remote'

import { useAllHere, usePickBrand } from './hooks'

/**
 * A page that is one brand by nature (its feed, its kit), on All brands. It does not switch to a
 * brand by itself: it shows a row per brand, and a pick opens that brand's page and the switcher
 * names it. The Feed's row holds the brand's numbers and its latest posts; the kit's row holds the
 * brand's colours and the first sentence of its voice.
 */
export type OnePage = 'feed' | 'kit'

const TITLE: Record<OnePage, string> = { feed: 'Feed', kit: 'Brand kit' }

export function OneBrand({ page, children }: { page: OnePage; children: React.ReactNode }) {
  const here = useAllHere()
  if (!here) return <>{children}</>
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="bb-swap mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-10 pt-6 pb-24 max-md:gap-5 max-md:px-4 max-md:pt-2 max-md:pb-28">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
            {TITLE[page]}
          </h1>
          <p className="text-[15px] text-ink-3 max-md:text-[14px]">Pick a brand.</p>
        </div>
        {page === 'feed' ? <FeedRows /> : <KitRows />}
      </main>
    </div>
  )
}

/** The pick: the brand opens here, and the switcher names it. */
function usePick() {
  const { brand } = useBrand()
  const pick = usePickBrand()
  return () => pick(brand.id)
}

/** The list of rows, one per brand, each inside its own brand. */
function Rows({ row }: { row: (brandId: string) => React.ReactNode }) {
  const { brands } = useBrand()
  return (
    <ul aria-label="Brands" className="flex flex-col border-t border-line">
      {brands.map((b) => (
        <li key={b.id} className="border-b border-line">
          <BrandScope brandId={b.id}>{row(b.id)}</BrandScope>
        </li>
      ))}
    </ul>
  )
}

/** A brand's logo and name, with what is under the name. */
function Who({ children }: { children: React.ReactNode }) {
  const { brand } = useBrand()
  return (
    <span className="flex min-w-0 items-center gap-3.5">
      <BrandMark brandId={brand.id} size={44} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="truncate text-[15px] font-medium">{brand.name}</span>
        {children}
      </span>
    </span>
  )
}

// ── Feed ─────────────────────────────────────────────────────────────────────────────────────

/** The demo's Instagram followers for a brand; none on the core, which has no such count yet. */
function followersOf(brandId: string): number | undefined {
  if (remote) return undefined
  const data = INSIGHTS_BY_BRAND[brandId as BrandId]
  for (const story of data?.stories ?? []) {
    if (story.chart.kind !== 'trend') continue
    const ig = story.chart.series.find((s) => s.label === 'Instagram')
    if (ig) return ig.followers
  }
  return undefined
}

/** A brand's posts that went out, newest first; stories left out. */
const latest = (items: PostedItem[] | undefined) =>
  (items ?? [])
    .filter((i) => i.post.format !== 'story' && i.post.images.length > 0)
    .sort((a, b) => `${b.day} ${b.time}`.localeCompare(`${a.day} ${a.time}`))

/** "18.4k followers", "9 posts in 30 days": what is known, each part whole. */
function feedNumbers(brandId: string, items: PostedItem[] | undefined, today: string): string[] {
  const from = addDays(today, -29)
  const recent = (items ?? []).filter(
    (i) => i.post.format !== 'story' && i.day >= from && i.day <= today,
  ).length
  const followers = followersOf(brandId)
  return [
    followers !== undefined ? `${k(followers)} followers` : '',
    items === undefined ? '' : `${recent} ${recent === 1 ? 'post' : 'posts'} in 30 days`,
  ].filter(Boolean)
}

/** How many covers a brand's row shows. */
const STRIP = 5

function FeedRows() {
  const { brands } = useBrand()
  const today = todayDate()
  const posted = usePostedOf(
    brands.map((b) => b.id),
    today,
  )
  return <Rows row={(id) => <FeedRow items={posted[id]} today={today} />} />
}

function FeedRow({ items, today }: { items: PostedItem[] | undefined; today: string }) {
  const { brand } = useBrand()
  const pick = usePick()
  const covers = latest(items).slice(0, STRIP)
  const numbers = feedNumbers(brand.id, items, today)
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its feed`}
      className="group grid w-full grid-cols-[260px_1fr] items-center gap-8 py-5 text-left max-md:grid-cols-1 max-md:gap-3 max-md:py-4"
    >
      <Who>
        {/* Each part stays whole: a line too long breaks between them, never inside one. */}
        <span className="text-[12.5px] leading-snug text-ink-4">
          {numbers.length === 0
            ? items === undefined
              ? '' // Still loading: say nothing rather than something false.
              : 'Nothing posted yet'
            : numbers.map((n, i) => (
                <React.Fragment key={n}>
                  {i > 0 && ' '}
                  <span className="whitespace-nowrap">
                    {n}
                    {i < numbers.length - 1 && ' ·'}
                  </span>
                </React.Fragment>
              ))}
        </span>
      </Who>
      <span className="grid min-w-0 grid-cols-5 gap-2 max-md:gap-1">
        {covers.map((item) => (
          <span
            key={item.post.id}
            className="relative block aspect-[4/5] overflow-hidden rounded-[8px] bg-tile transition-transform duration-300 group-hover:-translate-y-0.5"
          >
            <Media src={item.post.images[0]!} sizes="(max-width: 768px) 20vw, 160px" />
          </span>
        ))}
        {Array.from({ length: STRIP - covers.length }, (_, i) => (
          <span key={`empty-${i}`} className="block aspect-[4/5] rounded-[8px] bg-surface-2" />
        ))}
      </span>
    </button>
  )
}

// ── Brand kit ────────────────────────────────────────────────────────────────────────────────

function KitRows() {
  return <Rows row={() => <KitRow />} />
}

function KitRow() {
  const { brand } = useBrand()
  const kit = useBrandKit(brand.id)
  const pick = usePick()
  const voice = kit.voice.summary.split(/(?<=\.)\s/)[0] ?? ''
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its brand kit`}
      className="grid w-full grid-cols-[260px_200px_1fr] items-center gap-8 py-5 text-left transition-colors hover:bg-surface-2/60 max-md:grid-cols-1 max-md:gap-3 max-md:py-4"
    >
      <Who>
        {brand.line && <span className="truncate text-[12.5px] text-ink-4">{brand.line}</span>}
      </Who>
      <span
        aria-label="Colours"
        role="img"
        className="flex h-9 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(18,18,18,0.08)]"
      >
        {kit.colours.length === 0 ? (
          <span className="flex flex-1 items-center bg-surface-2 px-3 text-[12px] text-ink-5">
            No colours yet
          </span>
        ) : (
          kit.colours
            .slice(0, 6)
            .map((c) => (
              <span
                key={`${c.name}-${c.hex}`}
                title={`${c.name} ${c.hex}`}
                className="flex-1"
                style={{ background: c.hex }}
              />
            ))
        )}
      </span>
      <span className="line-clamp-2 text-[13.5px] leading-[1.45] text-ink-3">
        {voice || 'No voice written yet.'}
      </span>
    </button>
  )
}
