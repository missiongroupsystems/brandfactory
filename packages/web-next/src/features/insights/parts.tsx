'use client'

import * as React from 'react'
import { createPortal, flushSync } from 'react-dom'

import { ArrowUpRightIcon, CheckIcon, ChevronIcon, PlusIcon } from '@/components/icons'
import { Media } from '@/components/media'
import { PlatformLogo } from '@/components/platform-logos'
import { useMenu } from '@/components/use-menu'
import { Dropdown, type Choice } from '@/features/brand/replies/dropdown'
import { useBrand } from '@/features/schedule/posts-store'
import { dayLabel, todayDate } from '@/lib/dates'

import { makeTag, setTags } from './insights-store'
import {
  NO_TAG,
  change,
  engagementRate,
  exitRate,
  followersGained,
  missing,
  said,
  short,
  sorted,
  startLabel,
  tagMix,
  type InsightLabel,
  type InsightPost,
  type Measure,
  type SortKey,
  type TagShare,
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
  // Posts with no count yet make a sum small: such a difference is no rise and no fall.
  const { of } = measure
  const gap = of ? Math.max(missing(scene.posts, of), missing(scene.postsBefore ?? [], of)) : 0
  if (gap > 0.1 || (gap > 0 && Math.abs(by) <= gap * 1.5)) return { measure, now }
  const up = by > 0
  return {
    measure,
    now,
    // Ten times and more is a small start, not a number worth its digits.
    move: {
      up,
      text: Math.abs(by) >= 10 ? 'over 10×' : `${Math.round(Math.abs(by) * 100)}%`,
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

/** The main number large, and the others beside it. */
export function Numbers({ figures, lead = true }: { figures: Figure[]; lead?: boolean }) {
  return (
    <dl className="flex flex-wrap items-end gap-x-14 gap-y-6 max-md:gap-x-10">
      {figures.map(({ measure: m, now, move }, i) => {
        const main = lead && i === 0
        return (
          <div
            key={m.id}
            title={m.hint}
            className={`flex flex-col gap-1.5 ${main ? 'max-md:w-full' : ''}`}
          >
            <dt className="text-[13px] text-ink-3">{m.label}</dt>
            <dd className="flex items-baseline gap-2.5">
              <span
                className={`font-display leading-none tabular-nums ${main ? 'text-[64px] tracking-[-0.045em]' : 'text-[28px] tracking-[-0.03em]'}`}
              >
                {said(now, m.unit)}
              </span>
              <Move move={move} />
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** What is kept back until a person asks: one quiet button, and what it opens. */
export function More({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className="flex flex-col items-start gap-6">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-8 items-center gap-1.5 text-[13px] text-ink-3 transition-colors hover:text-ink"
      >
        {open ? 'Fewer numbers' : 'More numbers'}
        <ChevronIcon open={open} size={9} />
      </button>
      {open && children}
    </div>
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

/** How many tags stand as chips: the rest are in the table. */
const CHIPS = 5

interface TagProps {
  posts: InsightPost[]
  labels: InsightLabel[]
  tag: string | null
  onTag: (tag: string | null) => void
  stories: boolean
}
const idOf = (r: TagShare) => r.label?.id ?? NO_TAG
/** A tag's name; two groups may each have a tag of one name, and those say their group. */
const tagName = (l: InsightLabel, labels: InsightLabel[]) =>
  l.group && labels.some((x) => x.id !== l.id && x.name === l.name)
    ? `${l.group} ${l.name}`
    : l.name
const part = (r: TagShare) => `${Math.round(r.share * 100)}%`

/**
 * What the posts were about: the most used tags with their share. A press shows only that tag,
 * its numbers with it; a second press shows all again.
 */
export function Tags({ posts, labels, tag, onTag, stories }: TagProps) {
  const row = React.useRef<HTMLDivElement>(null)
  const rows = tagMix(posts, labels)
  const order = rows.map(idOf).join()
  // The chosen chip is brought into the row's view: nothing else says that the page is filtered.
  React.useEffect(() => {
    const chip = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!row.current || !chip) return
    const box = row.current.getBoundingClientRect()
    const at = chip.getBoundingClientRect()
    const edge = 16
    if (at.left < box.left + edge) row.current.scrollLeft += at.left - box.left - edge
    else if (at.right > box.right - edge) row.current.scrollLeft += at.right - box.right + edge
  }, [tag, order])
  const used = rows.filter((r) => r.label).sort((a, b) => b.count - a.count)
  if (used.length === 0) return null
  // The chosen tag always has a chip. One that is not among the most used stands first: at the
  // end, a phone would not show that anything is filtered.
  const most = used.slice(0, CHIPS)
  const chips = [...rows.filter((r) => idOf(r) === tag && !most.includes(r)), ...most]
  const nameOf = ({ label: l }: TagShare) => (l ? tagName(l, labels) : 'No tag')
  return (
    <div
      ref={row}
      role="group"
      aria-label="Tags"
      className="-mx-10 flex gap-2 overflow-x-auto px-10 [scrollbar-width:none] max-md:-mx-4 max-md:px-4 [&::-webkit-scrollbar]:hidden"
    >
      {chips.map((r) => {
        const on = tag === idOf(r)
        return (
          <button
            key={idOf(r)}
            type="button"
            aria-pressed={on}
            aria-label={`${nameOf(r)}: ${part(r)} of ${stories ? 'stories' : 'posts'}`}
            onClick={() => {
              flushSync(() => onTag(on ? null : idOf(r)))
              // A chip that stood here only while it was chosen is gone: the focus goes on.
              if (on && !most.includes(r)) row.current?.querySelector('button')?.focus()
            }}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-[13.5px] transition-colors ${on ? 'bg-ink text-page' : 'bg-surface text-ink hover:bg-track'}`}
          >
            {nameOf(r)}
            <span className={`tabular-nums ${on ? 'text-page/70' : 'text-ink-4'}`}>{part(r)}</span>
          </button>
        )
      })}
    </div>
  )
}

/** How many tags the table starts with. */
const ROWS = 10

/** Every tag beside the others: its share, and how its posts did. */
export function TagTable({ posts, labels, tag, onTag, stories }: TagProps) {
  const [all, setAll] = React.useState(false)
  const rows = tagMix(posts, labels)
  if (!rows.some((r) => r.label)) return null
  return (
    <div className="flex w-full max-w-[520px] flex-col items-start gap-2">
      <table className="w-full border-collapse text-[14px] tabular-nums">
        <thead>
          <tr className="text-[12px] text-ink-4">
            <th className="pb-2 text-left font-normal">Tag</th>
            <th className="pb-2 text-right font-normal">Share</th>
            <th className="w-[130px] pb-2 text-right font-normal">
              {stories ? 'Average reach' : 'Engagement rate'}
            </th>
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, ROWS)).map((r) => {
            const on = tag === idOf(r)
            return (
              <tr key={idOf(r)} className="border-t border-(--cal-line)">
                <td className="p-0">
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => onTag(on ? null : idOf(r))}
                    className={`h-11 w-full text-left hover:underline ${r.label ? '' : 'text-ink-4'} ${on ? 'font-medium' : ''}`}
                  >
                    {r.label?.name ?? 'No tag'}
                    {r.label?.group && <span className="text-ink-4"> {r.label.group}</span>}
                  </button>
                </td>
                <td className="text-right text-ink-3">{part(r)}</td>
                <td className="text-right font-medium">
                  {stories ? said(r.reach, 'count') : said(r.rate, 'rate')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {rows.length > ROWS && !all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="min-h-8 text-[13px] text-ink-3 transition-colors hover:text-ink"
        >
          Show all {rows.length} rows
        </button>
      )}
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
        aria-label={
          mine.length > 0 ? `Tags: ${mine.map((l) => tagName(l, labels)).join(', ')}` : 'Add a tag'
        }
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
            {tagName(l, labels)}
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
                    <span className="truncate">{tagName(l, labels)}</span>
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

export const KIND_NAME = {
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

interface Count {
  label: string
  by?: SortKey
  of: (p: InsightPost) => string
  /** Said only of a post that has it. */
  has?: (p: InsightPost) => boolean
}
const some = (label: string, name: string): Count => ({
  ...plain(label, name),
  has: (p) => p.metrics[name] !== undefined,
})
const plain = (label: string, name: string, by?: SortKey): Count => ({
  label,
  by,
  of: (p) => said(p.metrics[name], 'count'),
})
/** The orders a list can stand in, and what is known of each post: its main number first. */
export const POST = {
  orders: [
    { value: 'date', label: 'Newest' },
    { value: 'rate', label: 'Engagement rate' },
    { value: 'reach', label: 'Reach' },
    { value: 'likes', label: 'Likes' },
    { value: 'comments', label: 'Comments' },
    { value: 'shares', label: 'Shares' },
    { value: 'saves', label: 'Saves' },
  ] satisfies Choice<SortKey>[],
  counts: [
    { label: 'Engagement rate', by: 'rate', of: (p) => said(engagementRate([p]), 'rate') },
    plain('Reach', 'reach', 'reach'),
    plain('Likes', 'likes', 'likes'),
    plain('Comments', 'comments', 'comments'),
    plain('Shares', 'shares', 'shares'),
    plain('Saves', 'saves', 'saves'),
  ] satisfies Count[] as Count[],
}
export const STORY = {
  orders: [
    { value: 'date', label: 'Newest' },
    { value: 'reach', label: 'Reach' },
    { value: 'exits', label: 'Exit rate' },
  ] satisfies Choice<SortKey>[],
  counts: [
    plain('Reach', 'reach', 'reach'),
    plain('Views', 'views'),
    plain('Replies', 'replies'),
    plain('Taps forward', 'taps_forward'),
    { label: 'Exit rate', by: 'exits', of: (p) => said(exitRate([p]), 'rate') },
    some('Taps back', 'taps_back'),
    some('Shares', 'shares'),
    some('Link taps', 'link_clicks'),
    some('Profile visits', 'profile_visits'),
  ] satisfies Count[] as Count[],
}

/** How many posts the list starts with. */
const FIRST = 10

/**
 * Every post, or story, on a line of its own: its picture, its words, its day and its main number.
 * A press opens the rest of what is known of it.
 */
export function Posts({ scene, stories }: { scene: Scene; stories: boolean }) {
  const [by, setBy] = React.useState<SortKey>('date')
  const [all, setAll] = React.useState(false)
  const [open, setOpen] = React.useState<string | null>(null)
  const list = React.useRef<HTMLUListElement>(null)
  const kind = stories ? STORY : POST
  const rows = sorted(scene.posts, by)
  const n = rows.length
  return (
    <section aria-label={stories ? 'Stories' : 'Posts'} className="flex flex-col">
      <div className="flex min-h-9 items-center justify-between gap-4 pb-2">
        <h2 className="text-[15px] font-medium">
          {n} {stories ? (n === 1 ? 'story' : 'stories') : n === 1 ? 'post' : 'posts'}
          {scene.first && scene.first > scene.period.from && (
            <span className="font-normal text-ink-4">
              {' '}
              since {startLabel(scene.first, todayDate())}
            </span>
          )}
        </h2>
        <Dropdown
          size="sm"
          align="right"
          label="Order"
          value={by}
          choices={kind.orders}
          onChange={setBy}
        />
      </div>
      <ul ref={list} className="flex flex-col">
        {(all ? rows : rows.slice(0, FIRST)).map((p) => {
          const id = `${p.channel} ${p.key}`
          return (
            <Row
              key={id}
              post={p}
              kind={kind}
              // The number in the line is the one the list is ordered by.
              by={by}
              open={open === id}
              onPress={() => setOpen(open === id ? null : id)}
              labels={scene.labels}
              named={scene.channels.length > 1}
            />
          )
        })}
      </ul>
      {n > FIRST && !all && (
        <button
          type="button"
          // The button goes with its press: the focus goes on to the first line it brought.
          onClick={() => {
            flushSync(() => setAll(true))
            list.current?.children[FIRST]?.querySelector('button')?.focus({ preventScroll: true })
          }}
          className="mt-6 h-10 self-center rounded-full bg-surface px-5 text-[13px] text-ink-2 transition-colors hover:text-ink"
        >
          Show all {n}
        </button>
      )}
    </section>
  )
}

function Row({
  post,
  kind,
  by,
  open,
  onPress,
  labels,
  named,
}: {
  post: InsightPost
  kind: typeof POST | typeof STORY
  by: SortKey
  open: boolean
  onPress: () => void
  labels: InsightLabel[]
  named: boolean
}) {
  const story = post.kind === 'story'
  const caption = post.caption.trim()
  const words = story
    ? `${dayLabel(post.day)}, ${post.time}`
    : caption.split('\n')[0]!.trim() || KIND_NAME[post.kind]
  // By date, the main number is the first one this post has.
  const main =
    kind.counts.find((c) =>
      by === 'date' ? c.of(post) !== said(undefined, 'count') : c.by === by,
    ) ?? kind.counts[0]!
  // The line has room for the first words alone: longer ones stand whole in the open post.
  const whole = !!caption && (story || caption.length > 60 || caption.includes('\n'))
  return (
    <li className="border-t border-(--cal-line)">
      <button
        type="button"
        aria-expanded={open}
        onClick={onPress}
        className="flex w-full items-center gap-4 py-3 text-left transition-colors hover:bg-surface-2 max-md:gap-3"
      >
        <span className="relative size-14 shrink-0 overflow-hidden rounded-[10px]">
          <Cover post={post} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span
            className={`text-[15px] ${open && !whole ? 'line-clamp-3 wrap-anywhere' : 'truncate'}`}
          >
            {words}
          </span>
          {(!story || named) && (
            <span className="flex items-center gap-1.5 text-[13px] text-ink-4">
              {named && (
                <span title={CHANNEL_NAME[post.channel]}>
                  <PlatformLogo platform={post.channel} size={12} />
                </span>
              )}
              {story
                ? CHANNEL_NAME[post.channel]
                : `${dayLabel(post.day)}${open ? `, ${post.time}, ${KIND_NAME[post.kind].toLowerCase()}` : ''}`}
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="font-display text-[20px] leading-none tracking-[-0.025em] tabular-nums">
            {main.of(post)}
          </span>
          <span className={main.by === 'rate' && !open ? 'sr-only' : 'text-[12px] text-ink-4'}>
            {main.label.toLowerCase()}
          </span>
        </span>
        <span className="shrink-0 text-ink-5">
          <ChevronIcon open={open} size={11} />
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-5 pt-1 pb-7 pl-[72px] max-md:pl-0">
          <dl className="flex flex-wrap gap-x-9 gap-y-4 max-md:grid max-md:grid-cols-3 max-md:gap-x-4">
            {kind.counts
              .filter((c) => c !== main && (!c.has || c.has(post)))
              .map((c) => (
                <div key={c.label} className="flex flex-col gap-0.5">
                  <dt className="text-[12px] text-ink-4">{c.label}</dt>
                  <dd className="text-[16px] tabular-nums">{c.of(post)}</dd>
                </div>
              ))}
          </dl>
          {whole && (
            <p className="max-w-[60ch] text-[14px] leading-relaxed wrap-anywhere whitespace-pre-line text-ink-2">
              {caption}
            </p>
          )}
          <div className="flex items-center justify-between gap-4">
            <TagCell post={post} labels={labels} />
            {post.permalink && (
              <a
                href={post.permalink}
                target="_blank"
                rel="noreferrer"
                className="flex shrink-0 items-center gap-1.5 text-[13px] text-ink-3 transition-colors hover:text-ink"
              >
                Open on {CHANNEL_NAME[post.channel]}
                <ArrowUpRightIcon />
              </a>
            )}
          </div>
        </div>
      )}
    </li>
  )
}
