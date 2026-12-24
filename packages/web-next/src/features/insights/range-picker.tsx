'use client'

import * as React from 'react'

import { ChevronIcon } from '@/components/icons'
import { usePhone } from '@/components/use-phone'
import { Popover, anchorOf, type Anchor } from '@/features/brand/popover'
import { MONTH_SHORT, WEEKDAY, addDays, dayNumber, firstOf, monthOf, weekdayOf } from '@/lib/dates'

import { MONTH_LONG, addMonths, monthEnd, soFar, type Span } from './periods'

const WIDE = 660
/** Under the button, and in line with its right edge where the calendar has no room to its right. */
function under(button: Element): Anchor {
  const a = anchorOf(button)
  const fits = a.left + WIDE + 16 <= document.documentElement.clientWidth
  return fits ? a : { ...a, left: Math.max(16, a.left + a.width - WIDE) }
}

/** A button with dates on it, and the calendar it opens. */
export function DatesButton({
  label,
  text,
  className = '',
  ...calendar
}: {
  /** What the button chooses, for a screen reader. */
  label: string
  /** What the button says. */
  text: string
  className?: string
} & CalendarProps) {
  const [at, setAt] = React.useState<Anchor | null>(null)
  // The press that closes an open calendar is also a press on this button: it must not open it again.
  const wasOpen = React.useRef(false)
  const close = () => setAt(null)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={at !== null}
        aria-label={`${label}: ${text}`}
        onPointerDown={() => (wasOpen.current = at !== null)}
        onClick={(e) => {
          if (at) close()
          else if (!wasOpen.current) setAt(under(e.currentTarget))
          wasOpen.current = false
        }}
        className={`flex min-w-0 items-center gap-2 font-medium transition-colors ${className}`}
      >
        <span className="truncate">{text}</span>
        <span className="shrink-0 text-ink-4">
          <ChevronIcon open={at !== null} size={10} />
        </span>
      </button>
      {at && (
        <Popover anchor={at} label={label} width={WIDE} height={500} plain glass onClose={close}>
          <Calendar
            {...calendar}
            onPick={(s) => {
              calendar.onPick(s)
              close()
            }}
            onReset={
              calendar.onReset &&
              (() => {
                calendar.onReset!()
                close()
              })
            }
          />
        </Popover>
      )}
    </>
  )
}

interface CalendarProps {
  /** The dates in use, marked when the calendar opens. */
  span?: Span
  min: string
  today: string
  onPick: (s: Span) => void
  /** Back to the usual dates; absent while those are in use. */
  onReset?: () => void
}

type Side = 'from' | 'to'
const GLIDE = 'duration-[520ms] ease-[cubic-bezier(.22,1,.36,1)]'

/** "14 Jan 2025" */
const dated = (day: string) => {
  const { year, month } = monthOf(day)
  return `${dayNumber(day)} ${MONTH_SHORT[month]} ${year}`
}
const firstOfMonth = (day: string) => firstOf(monthOf(day).year, monthOf(day).month)

/**
 * The first day on the left and the last day on the right. A press on the first day hands over to
 * the right side: the light glides there, and on a phone, where one calendar fits, that side slides
 * in. Nothing changes until the person applies it.
 */
export function Calendar({ span, min, today, onPick, onReset }: CalendarProps) {
  const phone = usePhone()
  // Dates that all lie before the numbers start mark nothing.
  const cut = span && soFar({ from: span.from < min ? min : span.from, to: span.to }, today)
  const start = cut && cut.from <= cut.to ? cut : undefined
  const [from, setFrom] = React.useState(start?.from)
  const [to, setTo] = React.useState(start?.to)
  const [side, setSide] = React.useState<Side>('from')
  const [shown, setShown] = React.useState<Record<Side, string>>({
    from: firstOfMonth(start?.from ?? today),
    to: firstOfMonth(start?.to ?? today),
  })
  /** The day under the pointer, while the last day is being chosen. */
  const [over, setOver] = React.useState<string>()
  /** Whether the last day was just chosen: the pointer then shows no other in its place. */
  const [settled, setSettled] = React.useState(false)
  /** How many times the first day handed over to the last. */
  const [handed, setHanded] = React.useState(0)
  const root = React.useRef<HTMLDivElement>(null)
  const pick = (which: Side, day: string) => {
    setOver(undefined)
    if (which === 'to') {
      setTo(day)
      setSettled(true)
      setSide('to')
      return
    }
    setFrom(day)
    const kept = to && to >= day ? to : undefined
    setTo(kept)
    setShown((s) => ({ ...s, to: firstOfMonth(kept ?? day) }))
    setSide('to')
    setSettled(false)
    setHanded(handed + 1)
  }
  // The keyboard goes where the light goes.
  React.useEffect(() => {
    if (handed === 0) return
    const pane = root.current?.querySelector('[data-side="to"]')
    const next =
      pane?.querySelector<HTMLElement>('[data-day][aria-pressed="true"]') ??
      pane?.querySelector<HTMLElement>('[data-day]:not(:disabled)')
    next?.focus({ preventScroll: true })
  }, [handed])
  const end = side === 'to' && !settled && over && from && over >= from ? over : to
  const ends: { side: Side; name: string; day?: string }[] = [
    { side: 'from', name: 'From', day: from },
    { side: 'to', name: 'To', day: to },
  ]
  return (
    <div ref={root} className="flex flex-col gap-4 md:p-4 max-md:pt-3">
      <div className="relative">
        {/* The light: under the side that is being chosen. */}
        <span
          aria-hidden="true"
          className={`absolute top-0 left-0 w-1/2 rounded-[24px] bg-surface transition-transform ${GLIDE} ${phone ? 'h-[62px]' : 'bottom-0'} ${side === 'to' ? 'translate-x-full' : ''}`}
        />
        <div className="relative grid grid-cols-2">
          {ends.map((e) => (
            <button
              key={e.side}
              type="button"
              aria-pressed={side === e.side}
              aria-label={`${e.name}: ${e.day ? dated(e.day) : 'not chosen'}`}
              onClick={() => {
                setSettled(false)
                setSide(e.side)
              }}
              className="flex h-[62px] flex-col justify-center px-4 text-left max-[359px]:px-3"
            >
              <span className="text-[12px] text-ink-3">{e.name}</span>
              <span
                key={e.day ?? ''}
                className={`bb-swap font-display text-[19px] leading-tight tracking-[-0.02em] whitespace-nowrap max-[359px]:text-[16px] ${e.day ? '' : 'text-ink-5'}`}
              >
                {e.day ? dated(e.day) : 'Choose a day'}
              </span>
            </button>
          ))}
        </div>
        <div className="relative overflow-hidden">
          <div
            className={`grid grid-cols-2 ${phone ? `w-[200%] transition-transform ${GLIDE} ${side === 'to' ? '-translate-x-1/2' : ''}` : ''}`}
          >
            {ends.map((e) => (
              <div
                key={e.side}
                data-side={e.side}
                role="group"
                aria-label={e.side === 'from' ? 'First day' : 'Last day'}
                inert={phone && side !== e.side}
                className={`px-3 pb-3 transition-opacity max-md:px-0 ${GLIDE} ${side === e.side ? '' : phone ? 'opacity-0' : 'opacity-50 hover:opacity-100'}`}
              >
                <Month
                  month={shown[e.side]}
                  handed={e.side === 'to' ? handed : 0}
                  onMonth={(m) => setShown((s) => ({ ...s, [e.side]: m }))}
                  min={e.side === 'to' && from ? from : min}
                  max={today}
                  from={from}
                  to={end}
                  chosen={e.day}
                  onDay={(d) => pick(e.side, d)}
                  onOver={e.side === 'to' ? setOver : undefined}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between">
        {onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="h-10 px-4 text-[13.5px] font-medium text-ink-3 transition-colors hover:text-ink"
          >
            Reset
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={!from || !to}
          onClick={() => from && to && onPick({ from, to })}
          className="h-10 rounded-full bg-ink px-6 text-[13.5px] font-medium text-page transition-opacity duration-300 disabled:opacity-25 max-md:h-11"
        >
          Apply
        </button>
      </div>
    </div>
  )
}

/** One month of days. A press on its name shows the year's months, to go far in two presses. */
function Month({
  month,
  handed,
  onMonth,
  min,
  max,
  from,
  to,
  chosen,
  onDay,
  onOver,
}: {
  /** The first day of the month on show. */
  month: string
  /** Changes when this side takes over: it then shows days, whatever it showed. */
  handed: number
  onMonth: (first: string) => void
  min: string
  max: string
  from?: string
  to?: string
  /** The day this side has. */
  chosen?: string
  onDay: (day: string) => void
  onOver?: (day: string | undefined) => void
}) {
  const [far, setFar] = React.useState(false)
  const [took, setTook] = React.useState(handed)
  if (took !== handed) {
    setTook(handed)
    setFar(false)
  }
  // Which way the days come in from: a later month from the right.
  const [was, setWas] = React.useState(month)
  const [way, setWay] = React.useState<'next' | 'prev' | ''>('')
  if (was !== month) {
    setWas(month)
    setWay(month > was ? 'next' : 'prev')
  }
  const { year, month: m } = monthOf(month)
  const grid = React.useRef<HTMLDivElement>(null)
  const reach = far ? 12 : 1
  const earlier = addMonths(month, -reach)
  const later = addMonths(month, reach)
  const inside = (first: string) => monthEnd(first) >= min && first <= max
  /** The month nearest to one asked for that has a day to choose. */
  const near = (first: string) =>
    first > max ? firstOfMonth(max) : monthEnd(first) < min ? firstOfMonth(min) : first
  const noEarlier = far ? firstOf(year, 0) <= min : monthEnd(earlier) < min
  const noLater = far ? firstOf(year + 1, 0) > max : later > max
  const arrow =
    'flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-track hover:text-ink disabled:opacity-25 disabled:hover:bg-transparent'
  const look = (off: boolean, on: boolean) =>
    off ? 'text-ink-5 opacity-60' : on ? 'bg-ink text-page' : 'text-ink hover:bg-track'
  return (
    <div className="flex flex-col">
      <div className="flex h-11 items-center justify-between">
        <button
          type="button"
          aria-label={far ? 'Year before' : 'Month before'}
          disabled={noEarlier}
          onClick={() => onMonth(near(earlier))}
          className={arrow}
        >
          <span className="rotate-90">
            <ChevronIcon size={12} />
          </span>
        </button>
        <button
          type="button"
          aria-expanded={far}
          onClick={() => setFar(!far)}
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium transition-colors hover:bg-track"
        >
          {far ? year : `${MONTH_LONG[m]} ${year}`}
          <span className="text-ink-4">
            <ChevronIcon open={far} size={9} />
          </span>
        </button>
        <button
          type="button"
          aria-label={far ? 'Year after' : 'Month after'}
          disabled={noLater}
          onClick={() => onMonth(near(later))}
          className={arrow}
        >
          <span className="-rotate-90">
            <ChevronIcon size={12} />
          </span>
        </button>
      </div>
      {far ? (
        <div className="bb-swap grid h-[266px] grid-cols-3 content-center gap-1.5" key={year}>
          {MONTH_SHORT.map((name, i) => {
            const first = firstOf(year, i)
            return (
              <button
                key={name}
                type="button"
                disabled={!inside(first)}
                aria-label={`${MONTH_LONG[i]} ${year}`}
                onClick={() => {
                  onMonth(first)
                  setFar(false)
                }}
                className={`h-12 rounded-full text-[14px] transition-colors ${look(!inside(first), first === month)}`}
              >
                {name}
              </button>
            )
          })}
        </div>
      ) : (
        <div
          key={month}
          ref={grid}
          onPointerLeave={() => onOver?.(undefined)}
          className={`grid h-[266px] grid-cols-7 content-start gap-y-0.5 ${way ? `bb-month-${way}` : ''}`}
        >
          {WEEKDAY.map((w) => (
            <span key={w} aria-hidden="true" className="h-6 text-center text-[11.5px] text-ink-4">
              {w[0]}
            </span>
          ))}
          {Array.from({ length: Number(monthEnd(month).slice(8)) }, (_, i) => {
            const day = addDays(month, i)
            const off = day < min || day > max
            const band = !!from && !!to && from < to && day >= from && day <= to
            const on = day === from || day === to
            const column = (weekdayOf(month) + i) % 7
            // Each week's band is a pill: it ends round, close about the first and last day in it.
            const starts = day === from || column === 0 || i === 0
            const ends = day === to || column === 6 || day === monthEnd(month)
            return (
              <span
                key={day}
                style={i === 0 ? { gridColumnStart: weekdayOf(month) + 1 } : undefined}
                className="relative flex justify-center"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 transition-colors duration-200 ${band ? 'bg-(--ink-5)/25' : ''} ${starts ? 'left-[calc(50%-19px)] rounded-l-full' : 'left-0'} ${ends ? 'right-[calc(50%-19px)] rounded-r-full' : 'right-0'}`}
                />
                <button
                  type="button"
                  data-day
                  disabled={off}
                  aria-pressed={day === chosen}
                  aria-label={dated(day)}
                  onClick={() => onDay(day)}
                  onPointerEnter={(e) => e.pointerType === 'mouse' && onOver?.(day)}
                  onKeyDown={(e) => step(e, grid.current)}
                  className={`relative size-[38px] rounded-full text-[13.5px] tabular-nums transition-colors duration-200 ${look(off && !on, on)}`}
                >
                  {i + 1}
                </button>
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** The arrows step through the days, a week at a time up and down. */
function step(e: React.KeyboardEvent, grid: HTMLElement | null) {
  const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[e.key]
  if (!by || !grid) return
  const all = [...grid.querySelectorAll<HTMLElement>('[data-day]:not(:disabled)')]
  const at = all.indexOf(document.activeElement as HTMLElement)
  if (at < 0) return
  e.preventDefault()
  all[at + by]?.focus()
}
