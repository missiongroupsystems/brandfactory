'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { ArrowUpRightIcon, CarouselIcon, CheckIcon, PlusIcon, ReelIcon } from '@/components/icons'
import { Media } from '@/components/media'
import { PlatformLogo } from '@/components/platform-logos'
import { useMenu } from '@/components/use-menu'
import { useBrand } from '@/features/schedule/posts-store'
import { dayLabel } from '@/lib/dates'

import { makeTag, setTags } from './insights-store'
import {
  NO_TAG,
  change,
  engagementRate,
  followersGained,
  said,
  short,
  sorted,
  tagMix,
  type Bucket,
  type InsightLabel,
  type InsightPost,
  type Measure,
  type MeasureId,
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

export function Heading({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="font-display text-[22px] tracking-[-0.025em] max-md:text-[19px]">
        {children}
      </h2>
      {note && <span className="text-[12.5px] text-ink-4">{note}</span>}
    </div>
  )
}

// ── Numbers ──────────────────────────────────────────────────────────────────────────────────

export interface Figure {
  measure: Measure
  now: number | undefined
  /** How it moved, in words ("12%", "312"), and whether that is good news; absent if unknown. */
  move?: { up: boolean; text: string; good: boolean }
}

/** A measure over the scene's posts, beside the time before it. */
export function figureOf(measure: Measure, scene: Scene): Figure {
  const now = measure.value(scene.posts, scene.days, scene.period, scene.everyTag)
  const before =
    scene.postsBefore &&
    measure.value(scene.postsBefore, scene.days, scene.period.before, scene.everyTagBefore)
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

/** The headline numbers; a press shows that number in the chart. */
export function Numbers({
  figures,
  chosen,
  onChoose,
}: {
  figures: Figure[]
  chosen: MeasureId
  onChoose: (id: MeasureId) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Number in the chart"
      className="grid grid-cols-5 border-b border-line max-md:-mt-4 max-md:grid-cols-2"
    >
      {figures.map(({ measure: m, now, move }) => {
        const on = m.id === chosen
        return (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onKeyDown={radioKeys}
            aria-label={`${m.label}: ${said(now, m.unit)}${move ? `, ${move.up ? 'up' : 'down'} ${move.text}` : ''}`}
            title={m.hint}
            onClick={() => onChoose(m.id)}
            className={`relative flex flex-col items-start gap-2 pt-1 pr-4 pb-5 max-md:pt-4 text-left transition-colors after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:bg-ink after:transition-opacity max-md:pb-4 ${on ? 'after:opacity-100' : 'after:opacity-0 hover:after:opacity-20'}`}
          >
            <span className={`text-[13px] ${on ? 'font-medium text-ink' : 'text-ink-3'}`}>
              {m.label}
            </span>
            <span className="flex items-baseline gap-2.5">
              <span className="font-display text-[34px] leading-none tracking-[-0.035em] tabular-nums max-md:text-[27px]">
                {said(now, m.unit)}
              </span>
              <Move move={move} />
            </span>
          </button>
        )
      })}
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

// ── The chart ────────────────────────────────────────────────────────────────────────────────

/** A round top for a chart: 1, 2, 2.5 or 5 times a power of ten, twice. */
function niceTop(max: number): number {
  if (max <= 0) return 1
  const half = max / 2
  const p = 10 ** Math.floor(Math.log10(half))
  const f = half / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p * 2
}

/** One tip over a chart: what a step holds. */
function Tip({ at, title, lines }: { at: number; title: string; lines: string[] }) {
  const side =
    at < 12 ? '-translate-x-3' : at > 88 ? '-translate-x-[calc(100%-12px)]' : '-translate-x-1/2'
  return (
    <span
      role="tooltip"
      className={`pointer-events-none absolute bottom-[calc(100%+6px)] z-20 flex flex-col gap-0.5 rounded-[10px] bg-ink px-3 py-2 whitespace-nowrap text-page shadow-pop ${side}`}
      style={{ left: `${at}%` }}
    >
      <span className="text-[12px] font-medium">{title}</span>
      {lines.map((l) => (
        <span key={l} className="text-[11.5px] text-page/70 tabular-nums">
          {l}
        </span>
      ))}
    </span>
  )
}

/**
 * A measure over the period: a bar for each day, week or month. Followers are a level and not an
 * amount, so they draw as a line on a scale of their own. The step under the pointer says its
 * number, and the arrow keys walk the steps.
 */
export function Chart({
  measure,
  steps,
  height = 'h-[220px]',
  axis = true,
}: {
  measure: Measure
  steps: Bucket[]
  /** The plot's height, as a class. */
  height?: string
  axis?: boolean
}) {
  const [at, setAt] = React.useState<number | null>(null)
  const line = measure.level === true
  const known = steps.map((s) => s.value).filter((v) => v !== undefined)
  const max = Math.max(0, ...known)
  const min = line && known.length > 0 ? Math.min(...known) : 0
  const pad = line ? Math.max((max - min) * 0.2, 1) : 0
  const low = line ? Math.max(0, min - pad) : 0
  const top = line ? max + pad : niceTop(max)
  const y = (v: number) => ((v - low) / (top - low)) * 100
  const n = steps.length
  const x = (i: number) => ((i + 0.5) / n) * 100
  // About seven dates under the chart, the last one always there.
  const each = Math.ceil(n / 7)
  const named = (i: number) => (n - 1 - i) % each === 0
  const step = at === null ? undefined : steps[at]
  const points = steps
    .map((s, i) => (s.value === undefined ? null : `${x(i)},${100 - y(s.value)}`))
    .filter((p) => p !== null)
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{measure.label} over the period</figcaption>
      <div className="flex gap-3">
        {axis && (
          <div
            aria-hidden="true"
            className={`relative w-9 shrink-0 text-right text-[11px] text-ink-4 tabular-nums ${height}`}
          >
            {(line ? [max, min] : [top, top / 2]).map(
              (v, i, all) =>
                (i === 0 || v !== all[0]) && (
                  <span
                    key={i}
                    className="absolute right-0 translate-y-1/2 leading-none"
                    style={{ bottom: `${y(v)}%` }}
                  >
                    {said(v, measure.unit)}
                  </span>
                ),
            )}
          </div>
        )}
        <div
          role="slider"
          tabIndex={0}
          aria-label={`${measure.label} over the period`}
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={(at ?? n - 1) + 1}
          aria-valuetext={(() => {
            const s = step ?? steps[n - 1]!
            return `${stepName(s, n)}: ${said(s.value, measure.unit)}`
          })()}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
            e.preventDefault()
            const by = e.key === 'ArrowRight' ? 1 : -1
            setAt((i) => Math.min(n - 1, Math.max(0, i === null ? (by > 0 ? 0 : n - 1) : i + by)))
          }}
          onBlur={() => setAt(null)}
          onPointerLeave={() => setAt(null)}
          className={`relative min-w-0 flex-1 rounded-[4px] outline-none focus-visible:ring-2 focus-visible:ring-ink/20 ${height}`}
        >
          {axis &&
            !line &&
            [50, 100].map((v) => (
              <span
                key={v}
                aria-hidden="true"
                className="absolute inset-x-0 h-px bg-(--cal-line)"
                style={{ bottom: `${v}%` }}
              />
            ))}
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-px bg-line-strong" />
          {line ? (
            <>
              <svg
                key={measure.id}
                aria-hidden="true"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="bb-trace absolute inset-0 size-full overflow-visible"
              >
                <polyline
                  points={points.join(' ')}
                  fill="none"
                  stroke="var(--insight-5)"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              {step?.value !== undefined && (
                <span
                  aria-hidden="true"
                  className="absolute size-2.5 -translate-x-1/2 translate-y-1/2 rounded-full bg-(--insight-5) shadow-[0_0_0_2px_var(--page)]"
                  style={{ left: `${x(at!)}%`, bottom: `${y(step.value)}%` }}
                />
              )}
            </>
          ) : (
            <div aria-hidden="true" className="absolute inset-0 flex items-end">
              {steps.map((s, i) => (
                <span key={s.from} className="flex h-full flex-1 items-end justify-center px-px">
                  <span
                    className="bb-grow w-full max-w-[14px] rounded-t-[4px] transition-colors duration-150"
                    style={{
                      height: `${s.value ? Math.max(1.5, y(s.value)) : 0}%`,
                      background: at === null || at === i ? 'var(--insight-5)' : 'var(--insight-3)',
                      animationDelay: `${Math.min(i * 12, 300)}ms`,
                    }}
                  />
                </span>
              ))}
            </div>
          )}
          {/* The whole column answers the pointer, not only its bar. */}
          <div aria-hidden="true" className="absolute inset-0 flex">
            {steps.map((s, i) => (
              <span key={s.from} onPointerEnter={() => setAt(i)} className="h-full flex-1" />
            ))}
          </div>
          {step && (
            <Tip
              at={x(at!)}
              title={stepName(step, n)}
              lines={[
                `${said(step.value, measure.unit)} ${measure.label.toLowerCase()}`,
                ...(line || measure.id === 'posts' || measure.id === 'stories'
                  ? []
                  : [`${step.count} ${postWord(measure, step.count)}`]),
              ]}
            />
          )}
        </div>
      </div>
      <div aria-hidden="true" className={`flex text-[11px] text-ink-4 ${axis ? 'pl-12' : ''}`}>
        {steps.map((s, i) => (
          <span key={s.from} className="relative h-4 flex-1">
            {named(i) && (
              <span
                className={`absolute whitespace-nowrap ${i === n - 1 && n > 8 ? 'right-0' : i === 0 && n > 8 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}
              >
                {s.label.split(' – ')[0]}
              </span>
            )}
          </span>
        ))}
      </div>
    </figure>
  )
}

const STORYISH = new Set<MeasureId>(['stories', 'story-reach', 'kept', 'exits', 'replies'])
const postWord = (m: Measure, n: number) =>
  STORYISH.has(m.id) ? (n === 1 ? 'story' : 'stories') : n === 1 ? 'post' : 'posts'
const stepName = (s: Bucket, n: number) => (n <= 42 && s.from === s.to ? dayLabel(s.from) : s.label)

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

/**
 * What the posts were about: each tag's share of the posts, and how well it did. A press shows
 * only that tag everywhere on the page; a second press shows all again.
 */
export function Tags({
  posts,
  labels,
  tag,
  onTag,
  stories = false,
  tall = false,
}: {
  posts: InsightPost[]
  labels: InsightLabel[]
  tag: string | null
  onTag: (tag: string | null) => void
  stories?: boolean
  tall?: boolean
}) {
  const rows = tagMix(posts, labels)
  const most = Math.max(...rows.map((r) => r.share), 0.01)
  const best = Math.max(...rows.map((r) => (r.label && r.rate) || 0))
  return (
    <div className="flex flex-col">
      <div className="flex justify-between pb-1.5 text-[11.5px] text-ink-4">
        <span>Share of {stories ? 'stories' : 'posts'}</span>
        <span>{stories ? 'Average reach' : 'Engagement rate'}</span>
      </div>
      <ul className="flex flex-col">
        {rows.map((r, i) => {
          const id = r.label?.id ?? NO_TAG
          const on = tag === id
          const did = stories ? said(r.reach, 'count') : said(r.rate, 'rate')
          const part = `${Math.round(r.share * 100)}%`
          const head =
            r.label?.group && r.label.group !== rows[i - 1]?.label?.group && r.label.group
          return (
            <li key={id}>
              {head && <span className="block pt-3 pb-1 text-[11.5px] text-ink-4">{head}</span>}
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${r.label?.name ?? 'No tag'}: ${part} of ${stories ? 'stories' : 'posts'}, ${did} ${stories ? 'average reach' : 'engagement rate'}`}
                onClick={() => onTag(on ? null : id)}
                className={`group flex w-full flex-col gap-1.5 text-left transition-opacity ${tall ? 'py-3' : 'py-2'} ${tag !== null && !on ? 'opacity-45 hover:opacity-80' : ''}`}
              >
                <span className="flex w-full items-baseline gap-2 text-[13.5px]">
                  <span
                    className={`truncate ${r.label ? 'text-ink' : 'text-ink-4'} ${on ? 'font-medium' : ''} ${tall ? 'text-[16px]' : ''}`}
                  >
                    {r.label?.name ?? 'No tag'}
                  </span>
                  <span className="text-[12px] text-ink-4 tabular-nums">{part}</span>
                  <span
                    className={`ml-auto tabular-nums ${!stories && r.label && r.rate === best && rows.length > 2 ? 'font-medium text-(--insight-6)' : 'text-ink-2'}`}
                  >
                    {did}
                  </span>
                </span>
                <span aria-hidden="true" className="block h-1.5 w-full rounded-full bg-surface">
                  <span
                    className={`bb-fill block h-full rounded-full transition-colors ${r.label ? 'bg-(--insight-4) group-hover:bg-(--insight-5)' : 'bg-track'}`}
                    style={{ width: `${(r.share / most) * 100}%` }}
                  />
                </span>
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
      {(post.kind === 'reel' || post.kind === 'carousel') && (
        <span title={KIND_NAME[post.kind]} className="opacity-80">
          {post.kind === 'reel' ? <ReelIcon size={12} /> : <CarouselIcon size={12} />}
        </span>
      )}
    </span>
  )
}

const COLUMNS: ReadonlyArray<{ by: SortKey; label: string; width: string; narrow: string }> = [
  { by: 'rate', label: 'Engagement', width: 'w-[108px]', narrow: 'w-[84px]' },
  { by: 'reach', label: 'Reach', width: 'w-[84px]', narrow: 'w-[64px]' },
  { by: 'likes', label: 'Likes', width: 'w-[72px]', narrow: 'w-[52px]' },
  { by: 'comments', label: 'Comments', width: 'w-[88px]', narrow: 'w-[78px]' },
  { by: 'shares', label: 'Shares', width: 'w-[72px]', narrow: 'w-[52px]' },
  { by: 'saves', label: 'Saves', width: 'w-[72px]', narrow: 'w-[52px]' },
]

/** How many posts a list starts with. */
const FIRST = 20

/** Every post with its counts, sorted by a press on a column's name. */
export function PostTable({ scene, narrow = false }: { scene: Scene; narrow?: boolean }) {
  const [by, setBy] = React.useState<SortKey>('date')
  const [up, setUp] = React.useState(false)
  const [all, setAll] = React.useState(false)
  const rows = sorted(scene.posts, by, up)
  const shown = all ? rows : rows.slice(0, FIRST)
  const top = Math.max(...scene.posts.map((p) => engagementRate([p]) ?? 0), 0.0001)
  const press = (k: SortKey) => {
    setUp(k === by ? !up : false)
    setBy(k)
  }
  const head = (k: SortKey, label: string, left = false) => (
    <button
      type="button"
      onClick={() => press(k)}
      className={`inline-flex items-center gap-1 text-[12px] transition-colors hover:text-ink ${by === k ? 'font-medium text-ink' : 'text-ink-4'} ${left ? '' : 'flex-row-reverse'}`}
    >
      {label}
      <svg
        width="7"
        height="7"
        viewBox="0 0 8 8"
        aria-hidden="true"
        className={by === k ? '' : 'opacity-0'}
      >
        <path d={up ? 'M4 1L7.2 6.6H0.8z' : 'M4 7L0.8 1.4h6.4z'} fill="currentColor" />
      </svg>
    </button>
  )
  const order = (k: SortKey) => (by !== k ? undefined : up ? 'ascending' : 'descending')
  return (
    <div className="flex flex-col">
      <table className="w-full table-fixed border-collapse max-md:hidden">
        <thead>
          <tr className="border-b border-line">
            <th aria-sort={order('date')} className="h-10 text-left font-normal">
              {head('date', 'Post', true)}
            </th>
            <th
              className={`${narrow ? 'w-[96px]' : 'w-[150px]'} text-left text-[12px] font-normal text-ink-4`}
            >
              Tags
            </th>
            {COLUMNS.map((c) => (
              <th
                key={c.by}
                aria-sort={order(c.by)}
                className={`${narrow ? c.narrow : c.width} text-right font-normal ${c.by === 'comments' || c.by === 'shares' ? 'max-lg:hidden' : ''}`}
              >
                {head(c.by, c.label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((p) => {
            const rate = engagementRate([p])
            return (
              <tr
                key={`${p.channel} ${p.key}`}
                className="border-b border-(--cal-line) transition-colors hover:bg-surface-2"
              >
                <td className="py-2.5 pr-4">
                  <span className="flex items-center gap-3.5">
                    <span className="relative size-12 shrink-0 overflow-hidden rounded-[8px]">
                      <Cover post={p} />
                    </span>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <PostName post={p} className="truncate text-[14px]" />
                      <PostMeta post={p} channels={scene.channels.length} />
                    </span>
                  </span>
                </td>
                <td className="pr-3">
                  <TagCell post={p} labels={scene.labels} />
                </td>
                <td className="text-right">
                  <span className="inline-flex flex-col items-end gap-1">
                    <span className="text-[14px] font-medium tabular-nums">
                      {said(rate, 'rate')}
                    </span>
                    <span
                      aria-hidden="true"
                      className="flex h-[3px] w-14 justify-end rounded-full bg-surface"
                    >
                      <span
                        className="h-full rounded-full bg-(--insight-4)"
                        style={{ width: `${((rate ?? 0) / top) * 100}%` }}
                      />
                    </span>
                  </span>
                </td>
                {COLUMNS.slice(1).map((c) => (
                  <td
                    key={c.by}
                    className={`text-right text-[13.5px] text-ink-2 tabular-nums ${c.by === 'comments' || c.by === 'shares' ? 'max-lg:hidden' : ''}`}
                  >
                    {said(p.metrics[c.by], 'count')}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
      {/* A phone: each post on two lines, the rate at its end. */}
      <ul className="hidden flex-col max-md:flex">
        {shown.map((p) => (
          <li
            key={`${p.channel} ${p.key}`}
            className="flex gap-3 border-b border-(--cal-line) py-3.5"
          >
            <span className="relative size-14 shrink-0 overflow-hidden rounded-[8px]">
              <Cover post={p} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-baseline gap-3">
                <PostName post={p} className="min-w-0 flex-1 truncate text-[14px]" />
                <span className="text-[14px] font-medium tabular-nums">
                  {said(engagementRate([p]), 'rate')}
                </span>
              </span>
              <PostMeta post={p} channels={scene.channels.length} />
              <Counts post={p} />
              <TagCell post={p} labels={scene.labels} />
            </span>
          </li>
        ))}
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
    </div>
  )
}

/** The counts a post has, in words: "4,210 reach · 180 likes". */
export function Counts({ post }: { post: InsightPost }) {
  const parts = (
    [
      ['reach', 'reach'],
      ['likes', 'likes'],
      ['comments', 'comments'],
      ['shares', 'shares'],
      ['saves', 'saves'],
    ] as const
  ).filter(([k]) => post.metrics[k] !== undefined)
  return (
    <span className="flex flex-wrap gap-x-2.5 text-[12px] text-ink-3 tabular-nums">
      {parts.map(([k, word]) => (
        <span key={k} className="whitespace-nowrap">
          {short(post.metrics[k]!)} <span className="text-ink-4">{word}</span>
        </span>
      ))}
    </span>
  )
}
