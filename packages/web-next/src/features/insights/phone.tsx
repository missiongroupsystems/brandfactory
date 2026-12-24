'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { Segmented } from '@/components/controls'
import { CheckIcon, ChevronIcon } from '@/components/icons'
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
import { Mark, Opened, TONE, barsOf, leftWords, things, verdictOf, whyNone } from './cards'
import type { Channel, InsightLabel, InsightPost } from './model'
import { calm, useCount } from '@/components/finger'
import { CHANNEL_NAME, Cover, KIND_NAME } from './parts'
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
} from './periods'
import { Calendar } from './range-picker'

/**
 * Insights on a phone, which is a page of its own and not the laptop's in one column: one answer,
 * the best posts as photos to swipe, the rest closed to a line each, and every choice behind the
 * title, as on Schedule.
 */

/** The page's title, as the other pages have it on a phone. */
const TITLE = 'font-display text-[28px] leading-none tracking-[-0.03em]'
export const ANSWER = 'font-display text-[21px] leading-tight tracking-[-0.025em] text-balance'
const PANEL = 'rounded-[22px] bg-surface'

type Room = 'dates' | 'versus' | 'channel' | 'gauge'

/** Takes the focus when it appears in place of what had it. */
const takeFocus = (el: HTMLElement | null) => el?.focus({ preventScroll: true })

/** What the page shows, in two lines; a press opens every choice. */
export function PhoneScope({
  view,
  period,
  first,
  channels,
  gauges,
  gauge,
  onGauge,
  go,
  arranging,
  onArrange,
}: {
  view: InsightsView
  period: Span
  /** The first day anything is known for. */
  first?: string
  channels: Channel[]
  gauges: Gauge[]
  gauge: Gauge
  onGauge: (id: GaugeId) => void
  go: (next: Partial<InsightsView>) => void
  arranging: boolean
  /** Absent where there are no cards to arrange. */
  onArrange?: (on: boolean) => void
}) {
  const today = todayDate()
  const [at, setAt] = React.useState<Anchor | null>(null)
  const [room, setRoom] = React.useState<Room | null>(null)
  /** What was left last, so the focus goes back to it. */
  const [left, setLeft] = React.useState<Room | 'arrange' | null>(null)
  const floor = oldest(today)
  const min = first && first > floor && first <= today ? first : floor
  const versus = versusName(view.versus, today)
  const [leaving, setLeaving] = React.useState(false)
  const wait = React.useRef(0)
  const gone = () => {
    window.clearTimeout(wait.current)
    setAt(null)
    setRoom(null)
    setLeft(null)
    setLeaving(false)
  }
  /** The sheet goes back down before it is gone. */
  const close = () => {
    if (leaving) return
    if (calm()) return gone()
    setLeaving(true)
    wait.current = window.setTimeout(gone, 230)
  }
  if (arranging)
    return (
      <div className="flex items-center justify-between pt-1 pb-5">
        <h1 className={TITLE}>Arrange</h1>
        <button
          type="button"
          ref={takeFocus}
          onClick={() => {
            setLeft('arrange')
            onArrange?.(false)
          }}
          className="h-10 rounded-full bg-ink px-5 text-[14px] font-medium text-page"
        >
          Done
        </button>
      </div>
    )
  const what = `${view.on ? `${CHANNEL_NAME[view.on]} ` : ''}${view.show}`
  const accounts = [...new Set([...(view.on ? [view.on] : []), ...channels])]
  const names: Record<Room, string> = {
    dates: 'Dates',
    versus: 'Compared with',
    channel: 'Platform',
    gauge: 'Judged by',
  }
  return (
    <>
      <h1 className="sr-only">Insights</h1>
      <button
        type="button"
        ref={left === 'arrange' ? takeFocus : undefined}
        aria-haspopup="dialog"
        aria-expanded={at !== null}
        aria-label={`${spanName(period, today)}, ${what}, against ${versus}: change`}
        onClick={(e) => setAt(anchorOf(e.currentTarget))}
        className={`mb-3 flex min-h-11 max-w-full items-center gap-2.5 self-start text-left ${TITLE}`}
      >
        <span className="truncate">{spanName(period, today)}</span>
        {view.on && (
          <span className="shrink-0">
            <PlatformLogo platform={view.on} size={20} />
          </span>
        )}
        <span className="shrink-0 text-ink-4">
          <ChevronIcon size={13} />
        </span>
      </button>
      {at && (
        <Popover
          anchor={at}
          label="What to show"
          plain
          soft
          leaving={leaving}
          onClose={close}
          onPulled={gone}
        >
          {room ? (
            <div key={room} className="bb-month-next flex flex-col">
              <button
                type="button"
                ref={takeFocus}
                onClick={() => {
                  setLeft(room)
                  setRoom(null)
                }}
                className="-ml-1 flex h-12 items-center gap-2.5 self-start text-[16px] font-medium"
              >
                <span aria-hidden="true" className="rotate-90 text-ink-3">
                  <ChevronIcon size={13} />
                </span>
                <span className="sr-only">Back from </span>
                {names[room]}
              </button>
              {room === 'dates' && (
                <Calendar
                  span={period}
                  min={min}
                  today={today}
                  onPick={(s) => {
                    go(asPeriod(s, today))
                    close()
                  }}
                />
              )}
              {room === 'versus' && (
                <Calendar
                  span={versusSpan(view.versus, period, today)}
                  min={min}
                  today={today}
                  onPick={(s) => {
                    go({ versus: s })
                    close()
                  }}
                  onReset={
                    view.versus === 'year'
                      ? undefined
                      : () => {
                          go({ versus: 'year' })
                          close()
                        }
                  }
                />
              )}
              {room === 'channel' && (
                <Choices
                  label="Platform"
                  value={view.on ?? ''}
                  choices={[
                    { value: '', label: 'All platforms' },
                    ...accounts.map((c) => ({ value: c, label: CHANNEL_NAME[c] })),
                  ]}
                  onPick={(c) => {
                    go({ on: (c || undefined) as Channel | undefined })
                    close()
                  }}
                />
              )}
              {room === 'gauge' && (
                <Choices
                  label="Judged by"
                  value={gauge.id}
                  choices={gauges.map((g) => ({ value: g.id, label: g.label }))}
                  onPick={(id) => {
                    onGauge(id as GaugeId)
                    close()
                  }}
                />
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 pt-1">
              <Segmented
                pill
                label="Posts or stories"
                options={[
                  { value: 'posts', label: 'Posts' },
                  { value: 'stories', label: 'Stories' },
                ]}
                value={view.show}
                onChange={(show) => go({ show })}
              />
              <Segmented<By>
                pill
                label="Show a"
                options={STEPS}
                value={view.by === 'custom' ? null : view.by}
                onChange={(by) => by !== 'custom' && go(switchTo(by, period, today))}
              />
              <ul className="flex flex-col divide-y divide-line pt-1">
                <Line
                  name={names.dates}
                  value={spanName(period, today)}
                  back={left === 'dates'}
                  onOpen={() => setRoom('dates')}
                />
                <Line
                  name={names.versus}
                  value={versus}
                  back={left === 'versus'}
                  onOpen={() => setRoom('versus')}
                />
                {accounts.length > 1 || view.on ? (
                  <Line
                    name={names.channel}
                    value={view.on ? CHANNEL_NAME[view.on] : 'All platforms'}
                    back={left === 'channel'}
                    onOpen={() => setRoom('channel')}
                  />
                ) : null}
                <Line
                  name={names.gauge}
                  value={gauge.label}
                  back={left === 'gauge'}
                  onOpen={() => setRoom('gauge')}
                />
                {onArrange && (
                  <Line
                    name="Arrange the page"
                    onOpen={() => {
                      close()
                      onArrange(true)
                    }}
                  />
                )}
              </ul>
            </div>
          )}
        </Popover>
      )}
    </>
  )
}

function Line({
  name,
  value,
  back = false,
  onOpen,
}: {
  name: string
  value?: string
  /** Whether its room was just left: it has the focus again. */
  back?: boolean
  onOpen: () => void
}) {
  return (
    <li>
      <button
        type="button"
        ref={back ? takeFocus : undefined}
        onClick={onOpen}
        className="flex h-[54px] w-full items-center gap-3 text-left text-[15px]"
      >
        <span className="flex-1 whitespace-nowrap">{name}</span>
        {value && <span className="truncate text-ink-3">{value}</span>}
        <span aria-hidden="true" className="-rotate-90 text-ink-4">
          <ChevronIcon size={11} />
        </span>
      </button>
    </li>
  )
}

function Choices({
  label,
  value,
  choices,
  onPick,
}: {
  label: string
  value: string
  choices: { value: string; label: string }[]
  onPick: (value: string) => void
}) {
  return (
    <ul aria-label={label} className="flex flex-col divide-y divide-line">
      {choices.map((c) => (
        <li key={c.value}>
          <button
            type="button"
            aria-pressed={c.value === value}
            onClick={() => onPick(c.value)}
            className="flex h-[54px] w-full items-center justify-between text-left text-[15px]"
          >
            {c.label}
            {c.value === value && <CheckIcon size={13} />}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The answer and its number; a press opens the periods around it. */
export function PhoneVerdict({
  board,
  whole,
  gauge,
  onSpan,
}: {
  board: Board
  whole: Span
  gauge: Gauge
  onSpan: (s: Span) => void
}) {
  const [open, setOpen] = React.useState(false)
  const { now, usual, a } = stand(gauge, board)
  const n = useCount(now, gauge.id)
  const { bars, top } = barsOf(board, whole, gauge, usual)
  return (
    <section aria-label="Against the average" className="flex flex-col pb-3">
      <h2 className={ANSWER}>{verdictOf(board, gauge)}</h2>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${now === undefined ? 'No number' : gauge.say(now)}, ${usual === undefined ? whyNone(board, gauge) : `average ${gauge.say(usual)}`}: the periods around it`}
        onClick={() => setOpen(!open)}
        className="bb-give flex min-h-11 items-center gap-1.5 pt-1 text-left text-[15px] text-ink-3 tabular-nums"
      >
        {n !== undefined && <span className="font-semibold text-ink">{gauge.say(n)}</span>}
        <Mark a={a} />
        <span className="flex-1">
          {usual === undefined ? whyNone(board, gauge) : `average ${gauge.say(usual)}`}
        </span>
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
        <div className={`${PANEL} mt-2 p-5`}>
          <Trend board={board} whole={whole} gauge={gauge} usual={usual} onSpan={onSpan} />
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
  if (!open && wide) setWide(false)
  React.useEffect(() => {
    if (open) {
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => setWide(true)))
      return () => cancelAnimationFrame(frame)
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
      <div className="pb-4">{children}</div>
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
}: {
  board: Board
  whole: Span
  gauge: Gauge
  usual?: number
  onSpan: (s: Span) => void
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
    <div className="flex flex-col gap-4">
      <p className="flex items-baseline justify-between text-[14px] text-ink-3 tabular-nums">
        {read && spanName(read.span, today)}
        <span className="text-[17px] font-semibold text-ink">
          {read?.n === undefined ? '–' : gauge.say(read.n)}
        </span>
      </p>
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
              className={`bb-grow w-[62%] rounded-full transition-[background-color,height] duration-300 ${i === (held ?? chosen) ? 'bg-ink' : compared(span) ? 'bg-(--bar)' : 'bg-(--bar-far)'}`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

const LEAD = 4

/** The best posts, one at a time and a swipe apart; a press shows all the others. */
export function PhoneBest({
  posts,
  every = posts,
  show,
  usualOf,
  labelsOf,
  gauge,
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
  /** Whether a post's platform is shown. */
  named: boolean
  brandOf?: (p: InsightPost) => { id: string; name: string } | undefined
}) {
  const [all, setAll] = React.useState(false)
  const [order, setOrder] = React.useState<Order>('best')
  const [open, setOpen] = React.useState<InsightPost | null>(null)
  const [at, setAt] = React.useState(0)
  const reel = React.useRef<HTMLUListElement>(null)
  const rows = ranked(posts, gauge, all ? order : 'best')
  // Other posts, or another order: the reel starts again at the best.
  const these = `${gauge.id} ${rows
    .slice(0, LEAD)
    .map((p) => `${p.channel} ${p.key}`)
    .join(' ')}`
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
    return (
      <>
        <span className="flex min-w-0 items-center gap-2 text-[13.5px] text-ink-2">
          {brand && <BrandMark brandId={brand.id} size={16} />}
          <span className="truncate">
            {p.kind === 'story'
              ? dayLabel(p.day)
              : p.caption.trim().split('\n')[0]!.trim() || KIND_NAME[p.kind]}
          </span>
        </span>
        <span className="flex items-baseline gap-2 tabular-nums">
          <span className={`font-display font-semibold tracking-[-0.03em] ${size}`}>
            {n === undefined ? '–' : gauge.say(n)}
          </span>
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
      aria-label={show === 'stories' ? 'Stories' : 'Posts'}
      className="flex flex-col gap-4 pb-3"
    >
      <div className="flex min-h-10 items-center justify-between gap-3">
        <h2 className={ANSWER}>{all ? things(posts.length, show) : `Best ${show}`}</h2>
        {all && (
          <Dropdown
            size="sm"
            align="right"
            label="Order"
            value={order}
            choices={[
              { value: 'best', label: 'Best first' },
              { value: 'worst', label: 'Weakest first' },
              { value: 'newest', label: 'Newest first' },
            ]}
            onChange={setOrder}
          />
        )}
        {!all && posts.length > LEAD && (
          <button
            type="button"
            onClick={() => {
              setAt(0)
              setAll(!all)
            }}
            className="h-10 shrink-0 text-[14px] font-medium text-ink-3"
          >
            {`See all ${posts.length}`}
          </button>
        )}
      </div>
      {all ? (
        <ul className="bb-swap grid grid-cols-2 gap-x-3 gap-y-6">
          {rows.map((p) => (
            <li key={`${p.channel} ${p.key}`} className="min-w-0">
              <button
                type="button"
                onClick={() => setOpen(p)}
                className="bb-give flex w-full flex-col text-left"
              >
                <span className="relative aspect-[4/5] w-full overflow-hidden rounded-[18px] bg-tile">
                  <Cover post={p} sizes="50vw" />
                </span>
                <span className="px-1 pt-2.5">{words(p, 'text-[14px]')}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ul
          ref={reel}
          key={these}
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
                  className="bb-give relative block aspect-square w-full overflow-hidden rounded-[26px] bg-tile text-left"
                >
                  <span data-lag="" className="absolute inset-0">
                    <Cover post={p} sizes="90vw" />
                  </span>
                  <span className="bb-glass absolute inset-x-2.5 bottom-2.5 rounded-[18px] px-4 py-2.5">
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
          onClick={() => {
            setAt(0)
            setAll(!all)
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
