'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { ArrowUpRightIcon, CarouselIcon, CheckIcon, PlusIcon, ReelIcon } from '@/components/icons'
import { Media } from '@/components/media'
import { PlatformLogo } from '@/components/platform-logos'
import { useMenu } from '@/components/use-menu'
import { Dropdown, type Choice } from '@/features/brand/replies/dropdown'
import { useBrand } from '@/features/schedule/posts-store'
import { dayLabel } from '@/lib/dates'

import { makeTag, setTags } from './insights-store'
import {
  NO_TAG,
  change,
  engagementRate,
  exitRate,
  followersGained,
  said,
  short,
  sorted,
  tagMix,
  type InsightLabel,
  type InsightPost,
  type Measure,
  type SortKey,
} from './model'
import type { Scene } from './scene'

/** What each channel is called. */
export const CHANNEL_NAME = {
  ig: 'Instagram',
  fb: 'Facebook',
  tt: 'TikTok',
  li: 'LinkedIn',
} as const

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────

export interface Figure {
  measure: Measure
  now: number | undefined
  /** How it moved, in words ("12%", "312"), and whether that is good news; absent if unknown. */
  move?: { up: boolean; text: string; good: boolean }
}

/** A measure over the scene's posts, beside the time before it. */
export function figureOf(measure: Measure, scene: Scene): Figure {
  const now = measure.value(scene.posts, scene.days, scene.period)
  const before =
    scene.postsBefore && measure.value(scene.postsBefore, scene.days, scene.period.before)
  if (measure.id === 'followers') {
    // People gained, not a percent: "312" says more of 20,000 than "1.6%".
    const gained = followersGained(scene.days, scene.period, scene.period.before)
    if (!gained) return { measure, now }
    return {
      measure,
      now,
      move: { up: gained > 0, text: short(Math.abs(gained)), good: gained > 0 },
    }
  }
  const by = change(now, before)
  if (by === undefined || Math.abs(by) < 0.005) return { measure, now }
  const up = by > 0
  return {
    measure,
    now,
    // Ten times and more is a small start, not a number worth its digits.
    move: {
      up,
      text: Math.abs(by) >= 10 ? '10×' : `${Math.round(Math.abs(by) * 100)}%`,
      good: up !== (measure.lower === true),
    },
  }
}

export function Move({ move, className = '' }: { move: Figure['move']; className?: string }) {
  if (!move) return null
  return (
    <span
      className={`inline-flex items-center gap-1 text-[12.5px] font-medium whitespace-nowrap tabular-nums ${move.good ? 'text-(--insight-6)' : 'text-fail-ink'} ${className}`}
    >
      <span className="sr-only">{move.up ? 'Up' : 'Down'}</span>
      <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
        <path d={move.up ? 'M4 1L7.2 6.6H0.8z' : 'M4 7L0.8 1.4h6.4z'} fill="currentColor" />
      </svg>
      {move.text}
    </span>
  )
}

/** The headline numbers, each with how it moved under it. */
export function Numbers({ figures }: { figures: Figure[] }) {
  return (
    <dl className="grid grid-cols-5 gap-x-6 gap-y-7 max-md:grid-cols-2">
      {figures.map(({ measure: m, now, move }) => (
        <div key={m.id} title={m.hint} className="flex flex-col gap-2">
          <dt className="text-[13px] text-ink-3">{m.label}</dt>
          <dd className="flex flex-col gap-2">
            <span className="font-display text-[40px] leading-none tracking-[-0.035em] tabular-nums max-md:text-[30px]">
              {said(now, m.unit)}
            </span>
            <Move move={move} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The arrows in a group of radios: to the next one, round the ends, which is then chosen. */
export function radioKeys(e: React.KeyboardEvent<HTMLElement>) {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!by) return
  e.preventDefault()
  const group = e.currentTarget.closest('[role="radiogroup"]')
  const all = [...(group?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
  const next = all[(all.indexOf(e.currentTarget) + by + all.length) % all.length]
  next?.focus()
  next?.click()
}

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

const TAG_ROW =
  'grid w-full grid-cols-[180px_minmax(0,1fr)_64px_72px_120px] items-center gap-6 max-md:grid-cols-[minmax(0,1fr)_52px_100px] max-md:gap-3'

/**
 * What the posts were about: each tag's share of them, and how well it did. A press shows only
 * that tag on the page; a second press shows all again.
 */
export function Tags({
  posts,
  labels,
  tag,
  onTag,
  stories,
}: {
  posts: InsightPost[]
  labels: InsightLabel[]
  tag: string | null
  onTag: (tag: string | null) => void
  stories: boolean
}) {
  const rows = tagMix(posts, labels)
  const what = stories ? 'stories' : 'posts'
  return (
    <div className="flex flex-col">
      <div aria-hidden="true" className={`${TAG_ROW} pb-2 text-[12px] text-ink-4`}>
        <span />
        <span className="max-md:hidden" />
        <span className="text-right">Share</span>
        <span className="text-right max-md:hidden">{stories ? 'Stories' : 'Posts'}</span>
        <span className="text-right">{stories ? 'Average reach' : 'Engagement rate'}</span>
      </div>
      <ul className="flex flex-col">
        {rows.map((r, i) => {
          const id = r.label?.id ?? NO_TAG
          const on = tag === id
          const did = stories ? said(r.reach, 'count') : said(r.rate, 'rate')
          const part = `${Math.round(r.share * 100)}%`
          const group = r.label?.group
          return (
            <li key={id} className="border-t border-(--cal-line)">
              {group && group !== rows[i - 1]?.label?.group && (
                <span className="block pt-3 text-[12px] text-ink-4">{group}</span>
              )}
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${r.label?.name ?? 'No tag'}: ${part} of ${what}, ${did} ${stories ? 'average reach' : 'engagement rate'}`}
                onClick={() => onTag(on ? null : id)}
                className={`${TAG_ROW} h-11 text-left text-[14px] transition-[opacity,background-color] hover:bg-surface-2 ${tag !== null && !on ? 'opacity-40 hover:opacity-80' : ''}`}
              >
                <span className={`truncate ${r.label ? 'text-ink' : 'text-ink-4'}`}>
                  {r.label?.name ?? 'No tag'}
                </span>
                <span className="max-md:hidden">
                  <span
                    className={`bb-fill block h-2 rounded-full ${r.label ? 'bg-(--insight-4)' : 'bg-track'}`}
                    style={{ width: `${r.share * 100}%` }}
                  />
                </span>
                <span className="text-right text-ink-2 tabular-nums">{part}</span>
                <span className="text-right text-ink-2 tabular-nums max-md:hidden">{r.count}</span>
                <span className="text-right font-medium tabular-nums">{did}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The tag menu's size at its longest, with a little air. */
const MENU = { width: 210, height: 300 }

/** Where the menu opens: under its button, or over it where that side has more room; always inside. */
function placeFor(button: HTMLElement): React.CSSProperties {
  const r = button.getBoundingClientRect()
  const left = Math.max(8, Math.min(r.left, window.innerWidth - MENU.width - 8))
  const under = window.innerHeight - r.bottom - 12
  const over = r.top - 12
  return under >= MENU.height || under >= over
    ? { left, top: r.bottom + 4, maxHeight: Math.min(MENU.height, under) }
    : { left, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(MENU.height, over) }
}

/** A post's tags, and the menu that changes them. */
export function TagCell({ post, labels }: { post: InsightPost; labels: InsightLabel[] }) {
  const { brand } = useBrand()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const root = React.useRef<HTMLDivElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const menu = React.useRef<HTMLDivElement>(null)
  useMenu(
    open,
    React.useCallback(() => setOpen(false), []),
    root,
    menu,
  )
  // The menu stands on the page's body, not in the row: a row of stories scrolls and would cut it
  // off, and a faded story would fade it. It follows its button, and closes once that is gone,
  // unless a person types in it: a phone's keyboard moves the page too.
  const [at, setAt] = React.useState<React.CSSProperties>({})
  React.useEffect(() => {
    if (!open) return
    const moved = (e: Event) => {
      if (!button.current || (e.target instanceof Node && menu.current?.contains(e.target))) return
      const r = button.current.getBoundingClientRect()
      const gone =
        r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth
      if (!gone) setAt(placeFor(button.current))
      else if (!(document.activeElement instanceof HTMLInputElement)) setOpen(false)
    }
    window.addEventListener('scroll', moved, true)
    window.addEventListener('resize', moved)
    return () => {
      window.removeEventListener('scroll', moved, true)
      window.removeEventListener('resize', moved)
    }
  }, [open])
  const mine = labels.filter((l) => post.labels.includes(l.id))
  const toggle = (id: string) =>
    void setTags(brand.id, post, (now) =>
      now.includes(id) ? now.filter((x) => x !== id) : [...now, id],
    )
  const typed = name.trim()
  const found = labels.filter((l) => l.name.toLowerCase().includes(typed.toLowerCase()))
  const exact = labels.find((l) => l.name.toLowerCase() === typed.toLowerCase())
  return (
    <div ref={root} className="relative flex min-w-0 items-center">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={mine.length > 0 ? `Tags: ${mine.map((l) => l.name).join(', ')}` : 'Add a tag'}
        onClick={(e) => {
          setName('')
          setAt(placeFor(e.currentTarget))
          setOpen((o) => !o)
        }}
        className="group/tag flex min-h-8 min-w-0 flex-wrap items-center gap-1 text-left"
      >
        {mine.map((l) => (
          <span
            key={l.id}
            className="truncate rounded-full bg-surface px-2.5 py-[3px] text-[12px] text-ink-2 transition-colors group-hover/tag:bg-paper group-hover/tag:text-ink"
          >
            {l.name}
          </span>
        ))}
        {mine.length === 0 && (
          <span className="flex size-[22px] items-center justify-center rounded-full text-ink-5 shadow-[inset_0_0_0_1px_var(--line-strong)] transition-colors group-hover/tag:text-ink">
            <PlusIcon size={10} />
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            style={at}
            className="bb-menu fixed z-50 flex w-[210px] flex-col rounded-[12px] bg-page p-1 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)]"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!typed) return
                setName('')
                if (exact) {
                  if (!post.labels.includes(exact.id)) toggle(exact.id)
                  return
                }
                void makeTag(brand.id, typed).then((l) => {
                  if (l)
                    void setTags(brand.id, post, (now) =>
                      now.includes(l.id) ? now : [...now, l.id],
                    )
                })
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="Find or add a tag"
                placeholder="Find or add a tag"
                maxLength={60}
                className="h-9 w-full rounded-[8px] bg-surface px-3 text-[13px] outline-none placeholder:text-ink-4 max-md:text-[16px]"
              />
            </form>
            <div
              role="menu"
              aria-label="Tags"
              className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-1"
            >
              {found.map((l) => {
                const on = post.labels.includes(l.id)
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => toggle(l.id)}
                    className="flex h-9 shrink-0 items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] text-ink outline-none hover:bg-surface focus-visible:bg-surface"
                  >
                    <span className="flex w-3.5 justify-center">
                      {on && <CheckIcon size={11} />}
                    </span>
                    <span className="truncate">{l.name}</span>
                  </button>
                )
              })}
              {typed && !exact && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.preventDefault()
                    e.currentTarget
                      .closest('div[class*=bb-menu]')
                      ?.querySelector('form')
                      ?.requestSubmit()
                  }}
                  className="flex h-9 shrink-0 items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] text-ink outline-none hover:bg-surface focus-visible:bg-surface"
                >
                  <span className="flex w-3.5 justify-center">
                    <PlusIcon size={10} />
                  </span>
                  <span className="truncate">Add “{typed}”</span>
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

// ── Posts ────────────────────────────────────────────────────────────────────────────────────

const KIND_NAME = {
  photo: 'Photo',
  carousel: 'Carousel',
  reel: 'Reel',
  video: 'Video',
  story: 'Story',
  text: 'Text',
} as const

export function Cover({ post, sizes = '64px' }: { post: InsightPost; sizes?: string }) {
  const [failed, setFailed] = React.useState(false)
  return post.cover && !failed ? (
    <span className="absolute inset-0" onErrorCapture={() => setFailed(true)}>
      <Media src={post.cover} sizes={sizes} />
    </span>
  ) : (
    // No picture was kept: the first words stand in for it.
    <span className="absolute inset-0 flex items-center justify-center bg-tile text-ink-4">
      <PlatformLogo platform={post.channel} size={14} />
    </span>
  )
}

/** The post's words as a link to it on its platform; plain words where it has no address. */
export function PostName({ post, className = '' }: { post: InsightPost; className?: string }) {
  const words = post.caption.split('\n')[0]!.trim() || KIND_NAME[post.kind]
  if (!post.permalink) return <span className={className}>{words}</span>
  return (
    <a
      href={post.permalink}
      target="_blank"
      rel="noreferrer"
      className={`group/link transition-colors hover:text-ink ${className}`}
    >
      {words}
      <span className="ml-1.5 inline-block text-ink-4 opacity-0 transition-[opacity,transform] group-hover/link:-translate-y-px group-hover/link:opacity-100 group-focus-visible/link:opacity-100">
        <ArrowUpRightIcon />
      </span>
      <span className="sr-only"> (opens {CHANNEL_NAME[post.channel]})</span>
    </a>
  )
}

/** "Thu 1 Oct · Reel", with the channel's mark where several are on show. */
export function PostMeta({ post, channels }: { post: InsightPost; channels: number }) {
  return (
    <span className="flex items-center gap-1.5 text-[12px] whitespace-nowrap text-ink-4">
      {channels > 1 && (
        <span title={CHANNEL_NAME[post.channel]}>
          <PlatformLogo platform={post.channel} size={11} />
        </span>
      )}
      {dayLabel(post.day)}
      {post.kind === 'story' && ` ${post.time}`}
      {(post.kind === 'reel' || post.kind === 'carousel') && (
        <span title={KIND_NAME[post.kind]} className="opacity-80">
          {post.kind === 'reel' ? <ReelIcon size={12} /> : <CarouselIcon size={12} />}
        </span>
      )}
    </span>
  )
}

/** The orders a list can stand in, and the counts a card holds under its main one. */
const POST_CARD = {
  orders: [
    { value: 'date', label: 'Newest' },
    { value: 'rate', label: 'Engagement rate' },
    { value: 'reach', label: 'Reach' },
    { value: 'likes', label: 'Likes' },
    { value: 'comments', label: 'Comments' },
    { value: 'shares', label: 'Shares' },
    { value: 'saves', label: 'Saves' },
  ] satisfies Choice<SortKey>[],
  main: (p: InsightPost) => ['Engagement rate', said(engagementRate([p]), 'rate')] as const,
  counts: [
    ['Reach', (p: InsightPost) => said(p.metrics.reach, 'count')],
    ['Likes', (p: InsightPost) => said(p.metrics.likes, 'count')],
    ['Comments', (p: InsightPost) => said(p.metrics.comments, 'count')],
    ['Shares', (p: InsightPost) => said(p.metrics.shares, 'count')],
    ['Saves', (p: InsightPost) => said(p.metrics.saves, 'count')],
  ] as const,
}
const STORY_CARD = {
  orders: [
    { value: 'date', label: 'Newest' },
    { value: 'reach', label: 'Reach' },
    { value: 'exits', label: 'Exit rate' },
  ] satisfies Choice<SortKey>[],
  main: (p: InsightPost) => ['Reach', said(p.metrics.reach, 'count')] as const,
  counts: [
    ['Views', (p: InsightPost) => said(p.metrics.views, 'count')],
    ['Replies', (p: InsightPost) => said(p.metrics.replies, 'count')],
    ['Taps forward', (p: InsightPost) => said(p.metrics.taps_forward, 'count')],
    ['Exit rate', (p: InsightPost) => said(exitRate([p]), 'rate')],
  ] as const,
}

/** How many cards a list starts with: three rows of four. */
const FIRST = 12

/** Every post, or story, as a card: its picture, its main number, then its counts. */
export function Cards({ scene, stories }: { scene: Scene; stories: boolean }) {
  const [by, setBy] = React.useState<SortKey>('date')
  const [all, setAll] = React.useState(false)
  const card = stories ? STORY_CARD : POST_CARD
  const rows = sorted(scene.posts, by)
  return (
    <Section
      title={stories ? 'Stories' : 'Posts'}
      side={
        <Dropdown
          size="sm"
          align="right"
          label="Order"
          value={by}
          choices={card.orders}
          onChange={setBy}
        />
      }
    >
      <ul className="grid grid-cols-4 gap-x-6 gap-y-12 max-lg:grid-cols-3 max-md:grid-cols-2 max-md:gap-x-4 max-md:gap-y-9">
        {(all ? rows : rows.slice(0, FIRST)).map((p) => {
          const [name, value] = card.main(p)
          return (
            <li key={`${p.channel} ${p.key}`} className="flex min-w-0 flex-col">
              <span className="relative block aspect-[4/5] overflow-hidden rounded-[12px]">
                <Cover post={p} sizes="264px" />
              </span>
              <span className="flex flex-col gap-0.5 pt-3">
                {!stories && <PostName post={p} className="truncate text-[14px]" />}
                <PostMeta post={p} channels={scene.channels.length} />
              </span>
              <dl className="flex flex-col pt-3 text-[13px] tabular-nums">
                <div className="flex items-baseline justify-between gap-2 pb-2">
                  <dt className="truncate font-medium">{name}</dt>
                  <dd className="font-display text-[22px] leading-none tracking-[-0.03em]">
                    {value}
                  </dd>
                </div>
                {card.counts.map(([word, of]) => (
                  <div
                    key={word}
                    className="flex justify-between gap-2 border-t border-(--cal-line) py-1.5"
                  >
                    <dt className="text-ink-3">{word}</dt>
                    <dd>{of(p)}</dd>
                  </div>
                ))}
              </dl>
              <TagCell post={p} labels={scene.labels} />
            </li>
          )
        })}
      </ul>
      {rows.length > FIRST && !all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-4 self-center rounded-full bg-surface px-4 py-2 text-[13px] text-ink-2 transition-colors hover:text-ink"
        >
          Show all {rows.length}
        </button>
      )}
    </Section>
  )
}

/** One titled block of the page. */
export function Section({
  title,
  side,
  children,
}: {
  title: string
  side?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-6 max-md:gap-5">
      <div className="flex min-h-8 items-center justify-between gap-4">
        <h2 className="font-display text-[22px] tracking-[-0.025em] max-md:text-[19px]">{title}</h2>
        {side}
      </div>
      {children}
    </section>
  )
}
