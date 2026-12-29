'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { Segmented } from '@/components/controls'
import { ChevronIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { Dropdown } from '@/features/brand/replies/dropdown'
import { Popover, anchorOf, type Anchor } from '@/features/brand/popover'
import { dayLabel, todayDate } from '@/lib/dates'

import type { InsightsView } from './address'
import {
  against,
  ranked,
  ratioWords,
  stand,
  type Board,
  type Gauge,
  type GaugeId,
  type Order,
} from './board'
import {
  Mark,
  Opened,
  SortBy,
  TONE,
  Totals,
  barsOf,
  leftWords,
  things,
  verdictOf,
  whyNone,
} from './cards'
import { SCOPES, short, showsIn, type Channel, type InsightLabel, type InsightPost } from './model'
import { calm, useCount } from '@/components/finger'
import { CHANNEL_NAME, Cover, radioKeys, titleOf } from './parts'
import {
  STEPS,
  asPeriod,
  oldest,
  spanName,
  switchTo,
  versusName,
  versusSpan,
  type By,
  type Span,
  type Versus,
} from './periods'
import { Calendar } from './range-picker'

/**
 * Insights on a phone, which is a page of its own and not the laptop's in one column: one answer,
 * the best posts as photos to swipe, the rest closed to a line each. There is no menu of settings: a
 * choice opens from the words it changes, and holds nothing else.
 */

/** The page's title, as the other pages have it on a phone. */
const TITLE = 'font-display leading-tight tracking-[-0.03em]'
export const ANSWER = 'font-display text-[21px] leading-tight tracking-[-0.025em] text-balance'
const PANEL = 'rounded-[22px] bg-surface'

/** Takes the focus when it appears in place of what had it. */
const takeFocus = (el: HTMLElement | null) => el?.focus({ preventScroll: true })

/** Words that open a sheet of their own; the sheet goes back down before it is gone. */
function Opens({
  name,
  sheet,
  className,
  back = false,
  words,
  children,
}: {
  /** What a press does, for a screen reader. */
  name: string
  sheet: string
  className: string
  /** Whether the focus comes here when it appears. */
  back?: boolean
  words: React.ReactNode
  children: (close: () => void) => React.ReactNode
}) {
  const [at, setAt] = React.useState<Anchor | null>(null)
  const [leaving, setLeaving] = React.useState(false)
  const gone = () => {
    setAt(null)
    setLeaving(false)
  }
  React.useEffect(() => {
    if (!leaving) return
    const wait = window.setTimeout(gone, 230)
    return () => window.clearTimeout(wait)
  }, [leaving])
  const close = () => (calm() ? gone() : setLeaving(true))
  return (
    <>
      <button
        type="button"
        ref={back ? takeFocus : undefined}
        aria-haspopup="dialog"
        aria-expanded={at !== null}
        aria-label={name}
        onClick={(e) => {
          setAt(anchorOf(e.currentTarget))
          setLeaving(false)
        }}
        className={`flex min-h-11 max-w-full items-center text-left ${className}`}
      >
        {words}
      </button>
      {at && (
        <Popover
          anchor={at}
          label={sheet}
          plain
          soft
          leaving={leaving}
          onClose={close}
          onPulled={gone}
        >
          {children(close)}
        </Popover>
      )}
    </>
  )
}

/** What the page is about: the dates as its title, then posts or stories, and whose. */
export function PhoneScope({
  view,
  period,
  first,
  channels,
  go,
  arranging,
  onDone,
}: {
  view: InsightsView
  period: Span
  /** The first day anything is known for. */
  first?: string
  channels: Channel[]
  go: (next: Partial<InsightsView>) => void
  arranging: boolean
  onDone: () => void
}) {
  const today = todayDate()
  /** Whether the cards were just arranged: the title then has the focus. */
  const [back, setBack] = React.useState(false)
  if (arranging)
    return (
      <div className="flex items-center justify-between pt-1 pb-5">
        <h1 className={`text-[28px] ${TITLE}`}>Arrange</h1>
        <button
          type="button"
          ref={takeFocus}
          onClick={() => {
            setBack(true)
            onDone()
          }}
          className="h-10 rounded-full bg-ink px-5 text-[14px] font-medium text-page"
        >
          Done
        </button>
      </div>
    )
  const name = spanName(period, today)
  const accounts = channels
  return (
    <div className="flex flex-col items-start pb-3">
      <h1 className="sr-only">Insights</h1>
      <Opens
        name={`${name}: change the dates`}
        sheet="Dates"
        back={back}
        className={`gap-2.5 ${view.by === 'custom' ? 'text-[22px]' : 'text-[28px]'} ${TITLE}`}
        words={
          <>
            <span className="text-balance">{name}</span>
            <span className="shrink-0 text-ink-4">
              <ChevronIcon size={13} />
            </span>
          </>
        }
      >
        {(close) => (
          <div className="flex flex-col gap-1 pt-1">
            <Segmented<By>
              pill
              label="Show a"
              options={STEPS}
              value={view.by === 'custom' ? null : view.by}
              onChange={(by) => by !== 'custom' && go(switchTo(by, period, today))}
            />
            <Calendar
              key={`${period.from} ${period.to}`}
              span={period}
              min={earliest(first, today)}
              today={today}
              onPick={(s) => {
                go(asPeriod(s, today))
                close()
              }}
            />
          </div>
        )}
      </Opens>
      <div className="flex w-full flex-wrap items-center justify-between gap-x-3">
        <div role="radiogroup" aria-label="What to show" className="flex gap-4">
          {SCOPES.map((s, i) => {
            const chosen = view.show.join() === s.value
            const none = SCOPES.every((x) => x.value !== view.show.join())
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen || (none && i === 0) ? 0 : -1}
                onKeyDown={radioKeys}
                onClick={() => go({ show: showsIn(s.value) })}
                className={`h-11 text-[15px] font-medium transition-colors ${chosen ? 'text-ink' : 'text-ink-4'}`}
              >
                {s.label}
              </button>
            )
          })}
        </div>
        {(accounts.length > 1 || view.on) && (
          <Dropdown
            bare
            align="right"
            label="Platform"
            value={view.on ?? ''}
            choices={[
              { value: '', label: 'All platforms' },
              ...accounts.map((c) => ({
                value: c,
                label: CHANNEL_NAME[c],
                mark: <PlatformLogo platform={c} size={15} />,
              })),
            ]}
            onChange={(c) => go({ on: c || undefined })}
          />
        )}
      </div>
    </div>
  )
}

/** The first day a calendar offers: the first with numbers, or the oldest there can be. */
const earliest = (first: string | undefined, today: string) =>
  first && first > oldest(today) && first <= today ? first : oldest(today)

export interface Against {
  versus: Versus
  whole: Span
  first?: string
  onVersus: (v: Versus) => void
}

/** The dates the average is of; a press opens the calendar for them. */
export function AgainstDates({
  versus,
  whole,
  first,
  onVersus,
  dashed = false,
}: Against & {
  /** Under a chart it is the key to the dashed line. */
  dashed?: boolean
}) {
  const today = todayDate()
  const name = versusName(versus, today)
  if (versus === 'none')
    return (
      <button
        type="button"
        onClick={() => onVersus('year')}
        className="flex min-h-11 items-center text-[13.5px] font-medium text-ink-3"
      >
        Compare with an average
      </button>
    )
  return (
    <Opens
      name={`Average of ${name}: change`}
      sheet="Compared with the average of"
      className="gap-1.5 text-[13.5px] text-ink-3"
      words={
        <>
          {dashed && (
            <span
              aria-hidden="true"
              className="mr-1 w-5 shrink-0 border-t border-dashed border-ink-3"
            />
          )}
          <span>
            Average of <span className="font-medium">{name}</span>
          </span>
          <span className="shrink-0 text-ink-4">
            <ChevronIcon size={10} />
          </span>
        </>
      }
    >
      {(close) => {
        const pick = (v: Versus) => {
          onVersus(v)
          close()
        }
        return (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[16px] font-medium">Compared with the average of</p>
              <button
                type="button"
                onClick={() => pick('none')}
                className="h-11 shrink-0 text-[14px] font-medium text-ink-3"
              >
                Turn off
              </button>
            </div>
            <Calendar
              span={versusSpan(versus, whole, today)}
              min={earliest(first, today)}
              today={today}
              onPick={pick}
              onReset={versus === 'year' ? undefined : () => pick('year')}
            />
          </>
        )
      }}
    </Opens>
  )
}

/** The number the page is read by. */
export function GaugeChoice({
  gauges,
  gauge,
  onGauge,
}: {
  gauges: Gauge[]
  gauge: Gauge
  onGauge: (id: GaugeId) => void
}) {
  return (
    <Dropdown
      bare
      label="Read the page by"
      value={gauge.id}
      choices={gauges.map((g) => ({ value: g.id, label: g.label }))}
      onChange={onGauge}
    />
  )
}

/** A small number on its way to another keeps its tenth, so the words beside it stand still. */
const counting = (said: string) => said.replace(/^\d$/, '$&.0')

/** The answer and its number; a press opens the periods around it. */
export function PhoneVerdict({
  board,
  whole,
  gauge,
  gauges,
  onGauge,
  onSpan,
  against: dates,
}: {
  board: Board
  whole: Span
  gauge: Gauge
  gauges: Gauge[]
  onGauge: (id: GaugeId) => void
  onSpan: (s: Span) => void
  against: Against
}) {
  const [open, setOpen] = React.useState(false)
  const { now, usual, a } = stand(gauge, board)
  const n = useCount(now, gauge.id)
  const { bars, top } = barsOf(board, whole, gauge, usual)
  const beside = usual === undefined ? whyNone(board, gauge) : `average ${gauge.say(usual)}`
  return (
    <section aria-label="Overview" className="flex flex-col">
      <h2 className={ANSWER}>{verdictOf(board, gauge)}</h2>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${now === undefined ? 'No number' : gauge.say(now)}${beside && `, ${beside}`}: the periods around it`}
        onClick={() => setOpen(!open)}
        className="bb-give flex min-h-11 items-center gap-1.5 pt-1 text-left text-[15px] text-ink-3 tabular-nums"
      >
        {n !== undefined && (
          <span className="font-semibold text-ink">
            {n === now ? gauge.say(n) : counting(gauge.say(n))}
          </span>
        )}
        <Mark a={a} />
        <span className="flex-1">{beside}</span>
        <span
          aria-hidden="true"
          className={`flex h-7 items-end gap-[3px] transition-opacity duration-300 ${open ? 'opacity-0' : ''}`}
        >
          {bars.map((b, i) => (
            <span
              key={b.span.from}
              style={{ height: `${((b.n ?? 0) / top) * 100}%`, '--bb-i': i } as React.CSSProperties}
              className={`bb-grow w-1 min-w-1 rounded-full ${b.span.from === whole.from ? 'bg-ink' : 'bg-(--bar)'}`}
            />
          ))}
        </span>
        <span aria-hidden="true" className="pl-1 text-ink-4">
          <ChevronIcon open={open} size={11} />
        </span>
      </button>
      <Unfold open={open}>
        <div className={`${PANEL} mt-2 flex flex-col px-5 pt-2.5 pb-2`}>
          <Trend
            board={board}
            whole={whole}
            gauge={gauge}
            usual={usual}
            onSpan={onSpan}
            choice={<GaugeChoice gauges={gauges} gauge={gauge} onGauge={onGauge} />}
          />
          <div className="pt-2">
            <AgainstDates {...dates} dashed />
          </div>
        </div>
      </Unfold>
      {board.left.length > 0 && (
        <p className="pt-2 text-[13px] text-ink-3">{leftWords(board, todayDate())}</p>
      )}
    </section>
  )
}

/** What opens under its line, and closes again, at its own height. */
function Unfold({ open, children }: { open: boolean; children: React.ReactNode }) {
  // Closed, it is not there at all; it goes when it has closed.
  const [there, setThere] = React.useState(open)
  const [wide, setWide] = React.useState(open)
  if (open && !there) setThere(true)
  /** Whether it has opened all the way: a menu in it may then reach over its edge. */
  const [still, setStill] = React.useState(open)
  if (!open && wide) {
    setWide(false)
    setStill(false)
  }
  React.useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setWide(true)))
      const done = window.setTimeout(() => setStill(true), calm() ? 0 : 420)
      return () => {
        cancelAnimationFrame(frame)
        window.clearTimeout(done)
      }
    }
    const wait = window.setTimeout(() => setThere(false), calm() ? 0 : 400)
    return () => window.clearTimeout(wait)
  }, [open])
  if (!there) return null
  return (
    <div
      className={`bb-fold ${wide ? 'grid-rows-[1fr]' : 'grid-rows-[0fr] opacity-0'}`}
      inert={!open}
    >
      <div className="pb-4" style={still ? { overflow: 'visible' } : undefined}>
        {children}
      </div>
    </div>
  )
}

/** The periods as bars. A finger that moves over them reads each; where it lifts is shown. */
function Trend({
  board,
  whole,
  gauge,
  usual,
  onSpan,
  choice,
}: {
  board: Board
  whole: Span
  gauge: Gauge
  usual?: number
  onSpan: (s: Span) => void
  /** The choice of the number, over the chart it changes. */
  choice: React.ReactNode
}) {
  const today = todayDate()
  const { bars, top } = barsOf(board, whole, gauge, usual)
  const [held, setHeld] = React.useState<number | null>(null)
  const root = React.useRef<HTMLDivElement>(null)
  const chosen = bars.findIndex((b) => b.span.from === whole.from && b.span.to === whole.to)
  const read = bars[held ?? chosen]
  const under = (e: React.PointerEvent) => {
    const r = root.current!.getBoundingClientRect()
    const i = Math.floor(((e.clientX - r.left) / r.width) * bars.length)
    return Math.max(0, Math.min(bars.length - 1, i))
  }
  /** The periods the average is made of are darker, as on a laptop. */
  const compared = (s: Span) =>
    !!board.versus && s.to >= board.versus.from && s.from <= board.versus.to
  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-3">
        {choice}
        <span className="text-[17px] font-semibold tabular-nums">
          {read?.n === undefined ? '–' : gauge.say(read.n)}
        </span>
      </div>
      <p className="-mt-2 pb-4 text-[13.5px] text-ink-4">{read && spanName(read.span, today)}</p>
      <div
        ref={root}
        onPointerDown={(e) => setHeld(under(e))}
        onPointerMove={(e) => held !== null && setHeld(under(e))}
        onPointerCancel={() => setHeld(null)}
        onPointerLeave={() => setHeld(null)}
        onPointerUp={() => {
          if (held !== null) onSpan(bars[held]!.span)
          setHeld(null)
        }}
        className="relative flex h-[120px] touch-pan-y items-stretch select-none"
      >
        {usual !== undefined && (
          <span
            aria-hidden="true"
            style={{ bottom: `${(usual / top) * 100}%` }}
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-ink-3"
          />
        )}
        {bars.map(({ span, n }, i) => (
          <button
            key={span.from}
            type="button"
            aria-current={i === chosen || undefined}
            aria-label={`${spanName(span, today)}: ${n === undefined ? `no ${board.show}` : gauge.say(n)}`}
            // A press by keyboard or a screen reader; the finger's is read where it lifts.
            onClick={(e) => e.detail === 0 && onSpan(span)}
            className="flex min-w-0 flex-1 items-end justify-center"
          >
            <span
              style={
                {
                  height: n ? `${(n / top) * 100}%` : 4,
                  '--bb-i': i,
                } as React.CSSProperties
              }
              className={`bb-grow w-[62%] max-w-[34px] rounded-full transition-[background-color,height] duration-300 ${i === (held ?? chosen) ? 'bg-ink' : compared(span) ? 'bg-(--bar)' : 'bg-(--bar-far)'}`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

const LEAD = 4

/** What a bare number counts; a rate says it by itself. */
const UNIT: Partial<Record<Gauge['id'], string>> = {
  reach: 'reach',
  views: 'views',
  engagements: 'engagements',
  likes: 'likes',
}

/** The best posts, one at a time and a swipe apart; a press shows all the others. */
export function PhoneBest({
  posts,
  every = posts,
  show,
  usualOf,
  labelsOf,
  gauge,
  gauges,
  onGauge,
  named,
  brandOf,
}: {
  posts: InsightPost[]
  /** The same before the tag filter: an open post stays though its tag goes. */
  every?: InsightPost[]
  show: Board['show']
  usualOf: (p: InsightPost) => InsightPost[]
  labelsOf: (p: InsightPost) => InsightLabel[]
  gauge: Gauge
  gauges: Gauge[]
  onGauge: (id: GaugeId) => void
  /** Whether a post's platform is shown. */
  named: boolean
  brandOf?: (p: InsightPost) => { id: string; name: string } | undefined
}) {
  const [all, setAll] = React.useState(false)
  const [order, setOrder] = React.useState<Order>('best')
  const [open, setOpen] = React.useState<InsightPost | null>(null)
  const [at, setAt] = React.useState(0)
  /** Whether *See all* or its way back was pressed: the button that takes its place has the focus. */
  const [turned, setTurned] = React.useState(false)
  const reel = React.useRef<HTMLUListElement>(null)
  const rows = ranked(posts, gauge, all ? order : 'best')
  const these = `${gauge.id} ${rows
    .slice(0, LEAD)
    .map((p) => `${p.channel} ${p.key}`)
    .join(' ')}`
  // Other posts, or another order: the reel starts again at the best.
  React.useEffect(() => {
    if (reel.current) reel.current.scrollLeft = 0
  }, [these])
  // The card in front is whole; one that leaves turns smaller, and its picture lags behind it.
  React.useEffect(() => {
    const ul = reel.current
    if (!ul || all) return
    const still = calm()
    let frame = 0
    const draw = () => {
      frame = 0
      const cards = [...ul.children] as HTMLElement[]
      const wide = cards[0]?.offsetWidth ?? 1
      const first = cards[0]?.offsetLeft ?? 0
      const from = cards.map((c) => (c.offsetLeft - first - ul.scrollLeft) / wide)
      const near = from.reduce((b, d, i) => (Math.abs(d) < Math.abs(from[b]!) ? i : b), 0)
      setAt(near)
      if (still) return
      cards.forEach((c, i) => {
        const d = Math.max(-1, Math.min(1, from[i]!))
        // Not the item itself: the browser snaps to that, and would snap to its smaller size.
        const card = c.firstElementChild as HTMLElement
        card.style.transform = `scale(${1 - Math.abs(d) * 0.07})`
        const picture = c.querySelector<HTMLElement>('[data-lag]')
        if (picture) picture.style.transform = `translateX(${d * -7}%) scale(1.16)`
      })
    }
    const ask = () => {
      frame ||= requestAnimationFrame(draw)
    }
    ask()
    ul.addEventListener('scroll', ask, { passive: true })
    return () => {
      ul.removeEventListener('scroll', ask)
      cancelAnimationFrame(frame)
    }
  }, [all, these])
  if (posts.length === 0 && !open) return null
  const shown =
    open && (every.find((p) => p.key === open.key && p.channel === open.channel) ?? open)
  const few = rows.slice(0, LEAD)
  /** A post in two lines: what it is, and its number beside the average. */
  const words = (p: InsightPost, size: string) => {
    const n = gauge.of?.([p])
    const a = against(gauge, n, gauge.of?.(usualOf(p)))
    const brand = brandOf?.(p)
    // Not every post has the number the page is read by: its likes are better than a dash.
    const likes = n === undefined ? p.metrics.likes : undefined
    const unit = likes !== undefined ? 'likes' : n !== undefined ? UNIT[gauge.id] : undefined
    return (
      <>
        <span className="flex min-w-0 items-center gap-2 text-[13.5px] text-ink-2">
          {brand && <BrandMark brandId={brand.id} size={16} />}
          <span className="truncate">{p.kind === 'story' ? dayLabel(p.day) : titleOf(p)}</span>
        </span>
        <span className="flex items-baseline gap-2 tabular-nums">
          <span className={`font-display font-semibold tracking-[-0.03em] ${size}`}>
            {n !== undefined ? gauge.say(n) : likes !== undefined ? short(likes) : '–'}
          </span>
          {unit && <span className="text-[13.5px] text-ink-2">{unit}</span>}
          {a && !all && (
            <span className={`text-[13.5px] font-medium ${TONE[a.tone]}`}>{ratioWords(a)}</span>
          )}
          {named && (
            <span title={CHANNEL_NAME[p.channel]} className="ml-auto self-center text-ink-2">
              <PlatformLogo platform={p.channel} size={all ? 13 : 15} />
            </span>
          )}
        </span>
      </>
    )
  }
  return (
    <section
      aria-label={`${show[0]!.toUpperCase()}${show.slice(1)}`}
      className="flex flex-col gap-4 pb-3"
    >
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className={`whitespace-nowrap ${ANSWER}`}>
          {all ? things(posts.length, show) : `Best ${show}`}
        </h2>
        {all && (
          <SortBy
            gauge={gauge}
            gauges={gauges}
            onGauge={onGauge}
            order={order}
            onOrder={setOrder}
          />
        )}
        {!all && posts.length > LEAD && (
          <button
            type="button"
            ref={turned ? takeFocus : undefined}
            onClick={() => {
              setAt(0)
              setAll(!all)
              setTurned(true)
            }}
            className="h-10 shrink-0 text-[14px] font-medium text-ink-3"
          >
            {`See all ${posts.length}`}
          </button>
        )}
      </div>
      {all && <Totals posts={posts} show={show} counted />}
      {all ? (
        <ul className="bb-swap grid grid-cols-2 gap-x-3 gap-y-6">
          {rows.map((p) => (
            <li key={`${p.channel} ${p.key}`} className="min-w-0">
              <button
                type="button"
                onClick={() => setOpen(p)}
                className="bb-give flex w-full flex-col text-left"
              >
                <span
                  className={`relative ${rows.some((x) => x.cover) ? 'aspect-[4/5]' : 'aspect-[3/2]'} w-full overflow-hidden rounded-[18px] bg-tile`}
                >
                  <Cover post={p} sizes="50vw" tall={rows.some((x) => x.cover)} />
                </span>
                <span className="px-1 pt-2.5">{words(p, 'text-[14px]')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul
          ref={reel}
          className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none]"
        >
          {few.map((p) => (
            <li
              key={`${p.channel} ${p.key}`}
              className={`shrink-0 snap-start ${few.length > 1 ? 'w-[88%]' : 'w-full'}`}
            >
              <div>
                <button
                  type="button"
                  onClick={() => setOpen(p)}
                  className={`bb-give relative block w-full overflow-hidden rounded-[26px] bg-tile text-left ${few.some((x) => x.cover) ? 'aspect-[10/9]' : 'aspect-[16/10]'}`}
                >
                  <span data-lag={p.cover ? '' : undefined} className="absolute inset-0">
                    <Cover post={p} sizes="90vw" tall={few.some((x) => x.cover)} lit />
                  </span>
                  <span className="bg-page absolute inset-x-2.5 bottom-2.5 rounded-[18px] px-4 py-2.5">
                    {words(p, 'text-[24px]')}
                  </span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {!all && few.length > 1 && (
        <span aria-hidden="true" className="flex items-center justify-center gap-1.5">
          {few.map((p, i) => (
            <span
              key={`${p.channel} ${p.key}`}
              className={`h-1.5 rounded-full transition-all duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] ${i === at ? 'w-5 bg-ink' : 'w-1.5 bg-track'}`}
            />
          ))}
        </span>
      )}
      {all && (
        <button
          type="button"
          ref={turned ? takeFocus : undefined}
          onClick={() => {
            setAt(0)
            setAll(!all)
            setTurned(true)
          }}
          className="h-11 self-center rounded-full bg-surface px-5 text-[14px] font-medium"
        >
          {`Show the best ${LEAD}`}
        </button>
      )}
      {shown && (
        <Opened
          post={shown}
          usual={usualOf(shown)}
          labels={labelsOf(shown)}
          brandId={brandOf?.(shown)?.id}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  )
}

/** A card closed to its answer; a press opens what it rests on. */
export function Fold({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false)
  return (
    <div className={PANEL}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-[62px] w-full items-center justify-between gap-4 px-5 text-left text-[16px] font-medium"
        >
          {title}
          <span className="text-ink-4">
            <ChevronIcon open={open} size={12} />
          </span>
        </button>
      </h2>
      <Unfold open={open}>
        <div className="px-5">{children}</div>
      </Unfold>
    </div>
  )
}
