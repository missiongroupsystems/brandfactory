'use client'

import Link from 'next/link'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { BrandMark } from '@/components/brand-mark'
import { Media } from '@/components/media'
import type { BrandId } from '@/data/brands'
import { INSIGHTS_BY_BRAND } from '@/data/insights'
import { BrandLogo } from '@/features/brand/brand-logo'
import { useBrandKit } from '@/features/brand/brand-store'
import { useWaiting } from '@/features/inbox/inbox-store'
import { k, PLATFORMS, type Platform, type PostedItem } from '@/features/posted/model'
import { usePostedOf } from '@/features/posted/posted-store'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'
import { addDays, todayDate } from '@/lib/dates'
import { remote } from '@/lib/remote'

import { useAllHere, useClaimBrand, usePickBrand } from './hooks'

/**
 * A page that is one brand by nature (its feed, its kit, its inbox), on All brands. It does not
 * switch to a brand by itself: it shows the brands, and a pick opens that brand's page and the
 * switcher names it. Three looks stand behind `?look=` for the owner to pick one:
 *
 * - a: the brands as large tiles, each with a line of context (the last post and the followers,
 *   the colours and the line, what waits).
 * - b: the Feed as one grid of every brand's latest posts, each with its brand's logo; the kit
 *   and the inbox as in a.
 * - c: one row per brand: the Feed with the brand's last posts beside it as a strip, the kit as
 *   an index of logos, colours and voice side by side; the inbox as in a.
 */
export type OnePage = 'feed' | 'kit' | 'inbox'
type Look = 'a' | 'b' | 'c'

const TITLE: Record<OnePage, string> = { feed: 'Feed', kit: 'Brand kit', inbox: 'Inbox' }

export function OneBrand({ page, children }: { page: OnePage; children: React.ReactNode }) {
  const here = useAllHere()
  const look = useLook()
  if (!here) return <>{children}</>
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="bb-swap mx-auto flex w-full max-w-[1200px] flex-col gap-8 px-10 pt-6 pb-24 max-md:gap-5 max-md:px-4 max-md:pt-2 max-md:pb-28">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
            {TITLE[page]}
          </h1>
          <p className="text-[15px] text-ink-3 max-md:text-[14px]">
            {page === 'feed' && look === 'b'
              ? 'Every brand’s latest posts. Pick a brand for its whole feed.'
              : 'Pick a brand.'}
          </p>
        </div>
        {page === 'feed' && look === 'b' ? (
          <FeedGrid />
        ) : page === 'feed' && look === 'c' ? (
          <FeedRows />
        ) : page === 'kit' && look === 'c' ? (
          <KitIndex />
        ) : (
          <Tiles page={page} />
        )}
      </main>
    </div>
  )
}

const noChange = () => () => {}
const lookInAddress = (): Look => {
  const look = new URLSearchParams(window.location.search).get('look')
  return look === 'b' || look === 'c' ? look : 'a'
}
/** The look the address asks for; a on the server, so the first paint matches. */
function useLook(): Look {
  return React.useSyncExternalStore(noChange, lookInAddress, () => 'a')
}

// ── Feed data ────────────────────────────────────────────────────────────────────────────────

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

/** "18.4k followers · 12 posts in 30 days", from what is known. */
function feedLine(brandId: string, items: PostedItem[] | undefined, today: string): string {
  const from = addDays(today, -29)
  const recent = latest(items).filter((i) => i.day >= from && i.day <= today).length
  const followers = followersOf(brandId)
  return [
    followers !== undefined && `${k(followers)} followers`,
    items === undefined ? '' : `${recent} ${recent === 1 ? 'post' : 'posts'} in 30 days`,
  ]
    .filter(Boolean)
    .join(' · ')
}

function usePosted() {
  const { brands } = useBrand()
  const today = todayDate()
  return {
    brands,
    today,
    posted: usePostedOf(
      brands.map((b) => b.id),
      today,
    ),
  }
}

/** The platform a posted item's page opens on: its first account that has a feed here. */
const platformOf = (item: PostedItem): Platform =>
  (item.went.find((c) => (PLATFORMS as string[]).includes(c)) as Platform | undefined) ?? 'ig'

// ── a: tiles ─────────────────────────────────────────────────────────────────────────────────

function Tiles({ page }: { page: OnePage }) {
  const { brands, today, posted } = usePosted()
  return (
    <ul
      aria-label="Brands"
      className={`grid gap-x-6 gap-y-9 max-md:gap-x-3 max-md:gap-y-6 ${page === 'feed' ? 'grid-cols-4 max-lg:grid-cols-3 max-md:grid-cols-2' : 'grid-cols-3 max-lg:grid-cols-2 max-md:grid-cols-1'}`}
    >
      {brands.map((b, i) => (
        <li key={b.id} className="bb-rise" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
          <BrandScope brandId={b.id}>
            {page === 'feed' ? (
              <FeedTile items={posted[b.id]} today={today} />
            ) : page === 'kit' ? (
              <KitTile />
            ) : (
              <InboxTile />
            )}
          </BrandScope>
        </li>
      ))}
    </ul>
  )
}

/** The pick: the brand opens here, and the switcher names it. */
function usePick() {
  const { brand } = useBrand()
  const pick = usePickBrand()
  return () => pick(brand.id)
}

function FeedTile({ items, today }: { items: PostedItem[] | undefined; today: string }) {
  const { brand } = useBrand()
  const pick = usePick()
  const cover = latest(items)[0]?.post.images[0]
  const line = feedLine(brand.id, items, today)
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its feed`}
      className="group flex w-full flex-col gap-3 text-left"
    >
      <span
        className="relative block aspect-[4/5] w-full overflow-hidden rounded-[16px] bg-tile transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:-translate-y-0.5"
        style={cover ? undefined : { background: `var(${brand.colour})` }}
      >
        {cover ? (
          <Media src={cover} sizes="(max-width: 768px) 50vw, 280px" />
        ) : (
          <span className="absolute inset-[28%] overflow-hidden rounded-full">
            <BrandLogo brandId={brand.id} sizes="160px" className="object-cover" />
          </span>
        )}
        <span className="absolute bottom-3 left-3 rounded-full shadow-[0_0_0_2px_var(--page)]">
          <BrandMark brandId={brand.id} size={32} />
        </span>
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 px-0.5">
        <span className="truncate text-[15px] font-medium">{brand.name}</span>
        <span className="text-[12.5px] leading-snug text-ink-4">
          {line || 'Nothing posted yet'}
        </span>
      </span>
    </button>
  )
}

function KitTile() {
  const { brand } = useBrand()
  const kit = useBrandKit(brand.id)
  const pick = usePick()
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its brand kit`}
      className="flex h-full w-full flex-col items-start gap-5 rounded-[20px] bg-surface-2 p-6 text-left transition-colors hover:bg-surface max-md:gap-4 max-md:p-5"
    >
      <BrandMark brandId={brand.id} size={56} />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-[17px] font-medium tracking-[-0.01em]">{brand.name}</span>
        {brand.line && (
          <span className="line-clamp-2 text-[13px] leading-[1.4] text-ink-3">{brand.line}</span>
        )}
      </span>
      <Swatches colours={kit.colours} className="mt-auto" />
    </button>
  )
}

function InboxTile() {
  const { brand } = useBrand()
  const waiting = useWaiting(brand.id as BrandId)
  const pick = usePick()
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its inbox`}
      className="flex w-full items-center gap-4 rounded-[20px] bg-surface-2 p-5 text-left transition-colors hover:bg-surface"
    >
      <BrandMark brandId={brand.id} size={44} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-medium">{brand.name}</span>
        <span className="text-[12.5px] text-ink-4 tabular-nums">
          {waiting > 0 ? `${waiting} waiting` : 'Nothing waiting'}
        </span>
      </span>
    </button>
  )
}

/** A brand's colours as small coins, each with its name for a hover. */
function Swatches({
  colours,
  className = '',
}: {
  colours: Array<{ name: string; hex: string }>
  className?: string
}) {
  if (colours.length === 0) return null
  return (
    <span aria-label="Colours" role="img" className={`flex gap-1.5 ${className}`}>
      {colours.slice(0, 6).map((c) => (
        <span
          key={`${c.name}-${c.hex}`}
          title={`${c.name} ${c.hex}`}
          className="size-5 rounded-full shadow-[inset_0_0_0_1px_rgba(18,18,18,0.1)]"
          style={{ background: c.hex }}
        />
      ))}
    </span>
  )
}

// ── b: one grid of every brand's latest posts ────────────────────────────────────────────────

/** How many posts the combined grid shows. */
const GRID_POSTS = 24

function FeedGrid() {
  const { brands, posted } = usePosted()
  const items = brands
    .flatMap((b) => latest(posted[b.id]).map((item) => ({ item, brandId: b.id })))
    .sort((a, b) => `${b.item.day} ${b.item.time}`.localeCompare(`${a.item.day} ${a.item.time}`))
    .slice(0, GRID_POSTS)
  if (items.length === 0) {
    return <p className="py-16 text-[14px] text-ink-4">Nothing has gone out yet.</p>
  }
  return (
    <ol
      aria-label="Posts"
      className="grid grid-cols-4 gap-2 max-lg:grid-cols-3 max-md:-mx-4 max-md:grid-cols-3 max-md:gap-0.5"
    >
      {items.map(({ item, brandId }, i) => (
        <li
          key={`${brandId}:${item.post.id}`}
          className="bb-rise"
          style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
        >
          <BrandScope brandId={brandId}>
            <GridTile item={item} />
          </BrandScope>
        </li>
      ))}
    </ol>
  )
}

/** One post of the combined grid: it opens on its own brand; Back comes to this grid. */
function GridTile({ item }: { item: PostedItem }) {
  const { brand } = useBrand()
  const claim = useClaimBrand()
  return (
    <Link
      href={`/post/${item.post.id}?posted=${platformOf(item)}`}
      onClick={claim}
      aria-label={`${brand.name}: ${item.post.hook}`}
      className="group relative block aspect-[4/5] overflow-hidden rounded-[10px] bg-tile transition-transform duration-200 ease-[cubic-bezier(.2,.8,.2,1)] max-md:rounded-none md:hover:-translate-y-0.5"
    >
      <Media src={item.post.images[0]!} sizes="(max-width: 768px) 33vw, 300px" />
      <span className="absolute top-2 left-2 rounded-full shadow-[0_0_0_1.5px_rgba(255,255,255,0.9)] max-md:top-1.5 max-md:left-1.5">
        <BrandMark brandId={brand.id} size={24} />
      </span>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-gradient-to-t from-black/60 to-transparent p-3 pt-10 text-page opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 max-md:hidden">
        <span className="text-[11.5px] opacity-80">{brand.name}</span>
        <span className="line-clamp-2 font-display text-[15px] leading-[1.25]">
          {item.post.hook}
        </span>
      </span>
    </Link>
  )
}

// ── c: one row per brand ─────────────────────────────────────────────────────────────────────

/** How many covers a brand's row shows. */
const STRIP = 5

function FeedRows() {
  const { brands, today, posted } = usePosted()
  return (
    <ul aria-label="Brands" className="flex flex-col border-t border-line">
      {brands.map((b) => (
        <li key={b.id} className="border-b border-line">
          <BrandScope brandId={b.id}>
            <FeedRow items={posted[b.id]} today={today} />
          </BrandScope>
        </li>
      ))}
    </ul>
  )
}

function FeedRow({ items, today }: { items: PostedItem[] | undefined; today: string }) {
  const { brand } = useBrand()
  const pick = usePick()
  const covers = latest(items).slice(0, STRIP)
  return (
    <button
      type="button"
      onClick={pick}
      aria-label={`${brand.name}: open its feed`}
      className="group flex w-full items-center gap-8 py-5 text-left max-md:flex-col max-md:items-stretch max-md:gap-3 max-md:py-4"
    >
      <span className="flex w-[240px] shrink-0 items-center gap-3.5 max-md:w-full">
        <BrandMark brandId={brand.id} size={44} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">{brand.name}</span>
          <span className="text-[12.5px] leading-snug text-ink-4">
            {feedLine(brand.id, items, today) || 'Nothing posted yet'}
          </span>
        </span>
      </span>
      <span className="grid min-w-0 flex-1 grid-cols-5 gap-2 max-md:gap-1">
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

function KitIndex() {
  const { brands } = useBrand()
  return (
    <ul aria-label="Brands" className="flex flex-col border-t border-line">
      {brands.map((b) => (
        <li key={b.id} className="border-b border-line">
          <BrandScope brandId={b.id}>
            <KitRow />
          </BrandScope>
        </li>
      ))}
    </ul>
  )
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
      className="grid w-full grid-cols-[240px_200px_1fr] items-center gap-8 py-5 text-left transition-colors hover:bg-surface-2/60 max-md:grid-cols-1 max-md:gap-3 max-md:py-4"
    >
      <span className="flex min-w-0 items-center gap-3.5">
        <BrandMark brandId={brand.id} size={44} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[15px] font-medium">{brand.name}</span>
          {brand.line && <span className="truncate text-[12.5px] text-ink-4">{brand.line}</span>}
        </span>
      </span>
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
