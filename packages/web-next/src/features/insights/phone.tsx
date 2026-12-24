'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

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
 * Insights on a phone, which is a page of its own and not the laptop's in one column: glass
 * over the colours of the post in front, one answer, one post at a time, the rest closed to a line
 * each, and every choice behind the title.
 */

export const ANSWER = 'font-display text-[27px] leading-[1.1] tracking-[-0.035em] text-balance'
const GLASS = 'bb-glass rounded-[28px]'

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
  const gone = () => {
    setAt(null)
    setRoom(null)
    setLeft(null)
    setLeaving(false)
  }
  /** The sheet goes back down before it is gone. */
  const close = () => {
    if (calm()) return gone()
    setLeaving(true)
    window.setTimeout(gone, 230)
  }
  if (arranging)
    return (
      <div className="flex items-center justify-between pt-1 pb-5">
        <h1 className={ANSWER}>Arrange</h1>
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
  /** Only what is not the usual: the page says the rest by itself. */
  const extra = view.on
    ? `${CHANNEL_NAME[view.on]}${view.show === 'stories' ? ' stories' : ''}`
    : view.show === 'stories'
      ? 'stories'
      : ''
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
        className="bb-glass bb-give mt-1 mb-6 flex h-11 max-w-full items-center gap-2 self-start rounded-full pr-4 pl-[18px] text-[15px] font-medium"
      >
        <span className="truncate">
          {spanName(period, today)}
          {extra && <span className="font-normal text-ink-3">, {extra}</span>}
        </span>
        <span className="shrink-0 text-ink-4">
          <ChevronIcon size={11} />
        </span>
      </button>
      {at && (
        <Popover
          anchor={at}
          label="What to show"
          plain
          glass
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

/**
 * The colours of the post in front, soft and pale, behind the whole page: what the glass is over.
 * Another post's colours come in over the last one's.
 */
export function Backdrop({ post }: { post?: InsightPost }) {
  const [layers, setLayers] = React.useState<InsightPost[]>([])
  const front = layers.at(-1)
  if (post && post.cover !== front?.cover) setLayers([...(front ? [front] : []), post])
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-tile print:hidden"
    >
      {layers.map((p) => (
        <span
          key={`${p.channel} ${p.key}`}
          className="bb-dawn absolute -inset-[20%] blur-[46px] brightness-[1.5] saturate-[2]"
        >
          <Cover post={p} />
        </span>
      ))}
      <span className="absolute inset-0 bg-linear-to-b from-(--glass-dawn) to-(--glass-veil)" />
    </div>,
    document.body,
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
  const n = useCount(now)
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
        <div className={`${GLASS} mt-2 p-5`}>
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
      {/* Room for the shadow, which the fold would cut. */}
      <div className="-mx-4 px-4 pb-4">{children}</div>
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
              className={`bb-grow w-[62%] rounded-full transition-[background-color,height] duration-300 ${i === (held ?? chosen) ? 'bg-ink' : 'bg-(--bar)'}`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

const PLACE = ['Best', '2nd', '3rd', '4th']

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
  onLead,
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
  /** Which post is in front: the page takes its colours. */
  onLead: (p: InsightPost) => void
}) {
  const [all, setAll] = React.useState(false)
  const [order, setOrder] = React.useState<Order>('best')
  const [open, setOpen] = React.useState<InsightPost | null>(null)
  const [at, setAt] = React.useState(0)
  const reel = React.useRef<HTMLUListElement>(null)
  const rows = ranked(posts, gauge, all ? order : 'best')
  const lead = rows[all ? 0 : Math.min(at, rows.length - 1)]
  const leads = React.useEffectEvent(onLead)
  React.useEffect(() => {
    if (lead) leads(lead)
  }, [lead])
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
  }, [all, posts])
  if (posts.length === 0 && !open) return null
  const shown =
    open && (every.find((p) => p.key === open.key && p.channel === open.channel) ?? open)
  const what = show === 'stories' ? 'story' : 'post'
  const few = rows.slice(0, PLACE.length)
  return (
    <section
      aria-label={show === 'stories' ? 'Stories' : 'Posts'}
      className="flex flex-col gap-4 pb-3"
    >
      {all ? (
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 className="font-display text-[20px] leading-tight tracking-[-0.02em]">
            {things(posts.length, show)}
          </h2>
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
        </div>
      ) : (
        <h2 className="sr-only">Best {show}</h2>
      )}
      <ul
        ref={reel}
        key={all ? 'all' : 'best'}
        className={
          all
            ? 'bb-month-next grid grid-cols-2 gap-3'
            : '[scrollbar-width:none] -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-2 overflow-x-auto overscroll-x-contain px-4 -mt-4 -mb-9 pt-4 pb-11'
        }
      >
        {(all ? rows : few).map((p, i) => {
          const n = gauge.of?.([p])
          const a = against(gauge, n, gauge.of?.(usualOf(p)))
          const words =
            p.kind === 'story'
              ? dayLabel(p.day)
              : p.caption.trim().split('\n')[0]!.trim() || KIND_NAME[p.kind]
          const brand = brandOf?.(p)
          return (
            <li
              key={`${p.channel} ${p.key}`}
              className={
                all ? 'min-w-0' : `shrink-0 snap-start ${few.length > 1 ? 'w-[88%]' : 'w-full'}`
              }
            >
              <div>
                <button
                  type="button"
                  onClick={() => setOpen(p)}
                  className={`bb-give relative block w-full overflow-hidden bg-tile text-left shadow-(--shadow-glass) ${all ? 'aspect-[3/4] rounded-[24px]' : 'aspect-[10/11] rounded-[34px]'}`}
                >
                  <span data-lag={all ? undefined : ''} className="absolute inset-0">
                    <Cover post={p} sizes={all ? '50vw' : '90vw'} />
                  </span>
                  {!all && (
                    <span className="bb-glass absolute top-3 left-3 flex h-8 items-center rounded-full px-3 text-[13px] font-medium">
                      {PLACE[i]} {i === 0 ? what : 'best'}
                    </span>
                  )}
                  <span
                    className={`bb-glass absolute flex flex-col ${all ? 'inset-x-2 bottom-2 rounded-[18px] px-3 py-2' : 'inset-x-3 bottom-3 rounded-[24px] px-4 py-3'}`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {brand && <BrandMark brandId={brand.id} size={18} />}
                      <span
                        className={`truncate ${all ? 'text-[12.5px]' : 'text-[14px] text-ink-2'}`}
                      >
                        {words}
                      </span>
                    </span>
                    <span className="flex items-baseline gap-2 tabular-nums">
                      <span
                        className={`font-display font-semibold tracking-[-0.03em] ${all ? 'text-[17px]' : 'text-[26px] leading-tight'}`}
                      >
                        {n === undefined ? '–' : gauge.say(n)}
                      </span>
                      {a && !all && (
                        <span className={`text-[14px] font-medium ${TONE[a.tone]}`}>
                          {ratioWords(a)}
                        </span>
                      )}
                      {named && (
                        <span
                          title={CHANNEL_NAME[p.channel]}
                          className="ml-auto self-center text-ink-2"
                        >
                          <PlatformLogo platform={p.channel} size={all ? 13 : 16} />
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      {(few.length > 1 || all) && (
        <div className="flex min-h-10 items-center justify-between">
          <span aria-hidden="true" className="flex items-center gap-1.5 pl-1">
            {!all &&
              few.map((p, i) => (
                <span
                  key={`${p.channel} ${p.key}`}
                  className={`h-1.5 rounded-full transition-all duration-[420ms] ease-[cubic-bezier(.22,1,.36,1)] ${i === at ? 'w-5 bg-ink' : 'w-1.5 bg-ink/25'}`}
                />
              ))}
          </span>
          {posts.length > PLACE.length && (
            <button
              type="button"
              onClick={() => {
                setAt(0)
                setAll(!all)
              }}
              className="bb-glass bb-give h-10 rounded-full px-[18px] text-[14px] font-medium"
            >
              {all ? `Show the best ${PLACE.length}` : `See all ${posts.length}`}
            </button>
          )}
        </div>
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
    <div className={GLASS}>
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
