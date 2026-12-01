'use client'

import * as React from 'react'

import {
  endChoices,
  hourAfter,
  minutesOf,
  nearest,
  nextHour,
  rangeText,
  timesEvery,
  withOwn,
  withStart,
} from './time-model'

/** An event's hours: a start (`null` all day) and an end (`null` none). */
export interface Hours {
  start: string | null
  end: string | null
}

interface FieldProps extends Hours {
  /** The event runs over a night (several days): an end may come before the start. */
  overnight: boolean
  onChange: (hours: Hours) => void
  /** Where the lists open when the field has no time yet: the next hour from now. */
  now?: () => Date
}

/** The pill the app's fields are (the day picker's). */
const PILL =
  'flex h-8 items-center gap-2 rounded-full px-3 text-[12.5px] font-medium tabular-nums outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-10 max-md:px-4 max-md:text-[15px]'
/** The card the lists open in, inside the dialog. */
const CARD = 'bb-menu rounded-[14px] bg-page p-2 ring-1 ring-(--cal-line) shadow-soft'
/** A card that opens comes into view: a phone's sheet scrolls to it. A module function, so it
 * runs once on mount, not on each render. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' })
/** A row of a list: on (ink) or off. */
const row = (on: boolean) =>
  `flex items-center justify-center rounded-[9px] text-[12.5px] tabular-nums outline-none transition-colors focus-visible:shadow-[inset_0_0_0_1.5px_var(--ink)] max-md:text-[15px] ${
    on ? 'bg-ink text-page' : 'text-ink hover:bg-surface'
  }`

/**
 * Closes what is open on Escape (and not the dialog under it), on a press outside
 * `inside`, and when the focus leaves it (Tab on past it).
 */
function useDismiss(
  open: boolean,
  inside: React.RefObject<HTMLElement | null>,
  close: (refocus: boolean) => void,
) {
  const shut = React.useEffectEvent(close)
  React.useEffect(() => {
    if (!open) return
    // A tap or a click outside closes it: a press and a release in one place. A touch that
    // scrolls the phone's sheet leaves it open. Not `click`, which iOS Safari does not send from
    // text or an empty area.
    // Only the main button counts; only a touch can be a scroll.
    let down: { x: number; y: number } | null = null
    const press = (e: PointerEvent) => {
      const el = e.target as HTMLElement
      // A press on a scrollbar (the dialog's frame on a short window) is a scroll, not a tap: a
      // mouse press on a box that scrolls, on its classic scrollbar, or for an overlay one (macOS)
      // in the last 12px. A touch never drags a scrollbar: its scroll ends in a cancel.
      const overflow = getComputedStyle(el).overflowY

      // The classic scrollbar's width: the box's width less its inner width and its borders.
      const style = getComputedStyle(el)
      const classic =
        el.offsetWidth -
        el.clientWidth -
        parseFloat(style.borderLeftWidth || '0') -
        parseFloat(style.borderRightWidth || '0')
      const bar =
        e.pointerType !== 'touch' &&
        (overflow === 'auto' || overflow === 'scroll') &&
        el.scrollHeight > el.clientHeight &&
        (classic > 0
          ? e.offsetX >= el.clientWidth
          : el.getBoundingClientRect().right - e.clientX < 12)
      down =
        e.button !== 0 || bar || inside.current?.contains(el)
          ? null
          : { x: e.clientX, y: e.clientY }
    }
    // A touch the browser takes for a scroll ends in a cancel, with no release.
    const cancel = () => (down = null)
    // A press outside closes the card only once its click is done: the card closing on the
    // press would move what is under the pointer (Add event moves up), and the click would miss.
    let timer: ReturnType<typeof setTimeout> | undefined
    const later = () => {
      clearTimeout(timer)
      timer = setTimeout(() => shut(false))
    }
    const away = (e: PointerEvent) => {
      const tap =
        down &&
        (e.pointerType !== 'touch' || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10)
      down = null
      // The press goes where it was meant to: the focus does not come back here.
      if (tap && !inside.current?.contains(e.target as Node)) later()
    }
    const key = (e: KeyboardEvent) => {
      // A key means the press is over, even one whose release never came (outside the window);
      // a modifier held for Shift-click is part of the press.
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) down = null
      // While the card is open, Escape is its own, wherever the focus is (Safari leaves it on the
      // page after a click): it never closes the dialog and its draft.
      if (e.key !== 'Escape') return
      e.stopPropagation()
      shut(true)
    }
    // Tab on past the card closes it at once; a press (Chrome focuses a button on the press)
    // waits for its click, as above.
    const left = (e: FocusEvent) => {
      if (!inside.current?.contains(e.target as Node) && !down) shut(false)
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('pointerup', away)
    document.addEventListener('pointercancel', cancel)
    document.addEventListener('keydown', key)
    document.addEventListener('focusin', left)
    return () => {
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('pointerup', away)
      document.removeEventListener('pointercancel', cancel)
      document.removeEventListener('keydown', key)
      document.removeEventListener('focusin', left)
      clearTimeout(timer)
    }
  }, [open, inside])
}

/**
 * The arrow keys move between the rows of a list, Page Up and Page Down by an hour; Home and End
 * go to the first and the last.
 */
function moveFocus(e: React.KeyboardEvent<HTMLButtonElement>) {
  const rows = [
    ...(e.currentTarget
      .closest('[role="listbox"]')
      ?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []),
  ]
  const i = rows.indexOf(e.currentTarget)
  let to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: rows.length - 1 }[e.key]
  if (e.key === 'PageUp' || e.key === 'PageDown') {
    // An hour by the clock, not by rows: a list may hold a time off the quarter hours (19:10).
    const timed = rows.filter((r) => r.dataset.time)
    const from = e.currentTarget.dataset.time || timed[0]?.dataset.time
    if (from) {
      const goal = minutesOf(from) + (e.key === 'PageUp' ? -60 : 60)
      const near = timed.reduce<HTMLButtonElement | undefined>(
        (best, r) =>
          !best ||
          Math.abs(minutesOf(r.dataset.time!) - goal) <
            Math.abs(minutesOf(best.dataset.time!) - goal)
            ? r
            : best,
        undefined,
      )
      to = near ? rows.indexOf(near) : i
    }
  }
  if (to === undefined) return
  e.preventDefault()
  rows[Math.min(Math.max(to, 0), rows.length - 1)]?.focus()
}

function ClockGlyph() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <circle cx="6" cy="6" r="4.6" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M6 3.6V6l1.6 1"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** An on/off switch, the size of the app's small controls. */
function Switch({
  on,
  onChange,
  label,
}: {
  on: boolean
  onChange: (on: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex h-8 items-center gap-2.5 rounded-full pr-1 pl-2 text-[12.5px] text-ink-2 outline-none transition-colors hover:text-ink focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-10 max-md:text-[15px]"
    >
      {label}
      <span
        aria-hidden="true"
        className={`relative h-[18px] w-[30px] rounded-full transition-colors ${on ? 'bg-ink' : 'bg-track'}`}
      >
        <span
          className={`absolute top-[2px] size-[14px] rounded-full bg-page shadow-[0_1px_2px_rgb(0_0_0/0.2)] transition-[left] ${on ? 'left-[14px]' : 'left-[2px]'}`}
        />
      </span>
    </button>
  )
}

const QUARTERS = timesEvery(15)

/**
 * An event's Time field: a pill with the hours ("19:00–21:30", or "All day"). It opens a card
 * under it, inside the dialog, with an All day switch and two short lists, Start and End, every
 * quarter hour. Each list opens on its time, or on the next hour when it has none, never on 00:00.
 * A start picked turns All day off; an end picked closes the card.
 */
export function TimeField({ start, end, overnight, onChange, now = () => new Date() }: FieldProps) {
  const [open, setOpen] = React.useState(false)
  const box = React.useRef<HTMLSpanElement>(null)
  const field = React.useRef<HTMLButtonElement>(null)
  const id = React.useId()
  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) field.current?.focus({ preventScroll: true })
  }
  useDismiss(open, box, close)
  const allDay = !start
  // Where the lists open while the event is all day: the next hour, read each time the card opens.
  const [hint, setHint] = React.useState('09:00')
  // The hours All day cleared while the card is open: All day off again gives them back.
  const [before, setBefore] = React.useState<Hours | null>(null)
  // Each All day turn opens the Start list again on its time (a restored 19:30 is in view).
  const [turn, setTurn] = React.useState(0)
  const from = start ?? hint
  return (
    <span ref={box} className="flex w-full flex-col items-start gap-2">
      <button
        ref={field}
        type="button"
        aria-label={`Time, ${rangeText(start, end)}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (!open) {
            setHint(nearest(QUARTERS, nextHour(now())))
            setBefore(null)
          }
          setOpen(!open)
        }}
        className={`${PILL} ${open ? 'bg-paper' : 'bg-surface hover:bg-paper'}`}
      >
        <ClockGlyph />
        {rangeText(start, end)}
      </button>
      {open && (
        <div
          ref={reveal}
          id={id}
          role="dialog"
          aria-label="Time"
          className={`${CARD} flex w-full flex-col gap-1`}
        >
          <div className="flex items-center">
            <Switch
              label="All day"
              on={allDay}
              onChange={(on) => {
                setTurn((n) => n + 1)
                if (on) {
                  setBefore(start ? { start, end } : null)
                  onChange({ start: null, end: null })
                } else onChange(before ?? withStart({ start, end }, hint, overnight))
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-(--cal-line) pt-2">
            <TimeList
              key={turn}
              label="Start"
              times={withOwn(QUARTERS, start)}
              value={start}
              anchor={from}
              onPick={(s) => onChange(withStart({ start, end }, s, overnight))}
            />
            {/* Opens again on the new end each time the start moves. */}
            <TimeList
              key={start ?? ''}
              label="End"
              times={endChoices(QUARTERS, from, end, overnight)}
              value={start ? end : null}
              anchor={start && end ? end : hourAfter(from)}
              none="None"
              off={allDay}
              onPick={(e) => start && onChange({ start, end: e })}
              onDone={() => close()}
            />
          </div>
        </div>
      )}
    </span>
  )
}

/** A short list of times that opens scrolled to `anchor`, with "None" first when it may be empty. */
function TimeList({
  label,
  times,
  value,
  anchor,
  none,
  off = false,
  onPick,
  onDone,
}: {
  label: string
  times: string[]
  value: string | null
  anchor: string
  none?: string
  /** Shown but out of reach: an all-day event has no end. */
  off?: boolean
  onPick: (t: string | null) => void
  onDone?: () => void
}) {
  const list = React.useRef<HTMLDivElement>(null)
  const near = times.length ? nearest(times, anchor) : null
  // The row Tab lands on: the time picked, else the one the list opens at.
  // An end the list does not hold (one at or before the start) gives the stop to the row it opens at.
  const stop = value && times.includes(value) ? value : none && !value ? null : near
  // Opens with the anchor's row in the middle; the field's own changes do not scroll it again.
  React.useLayoutEffect(() => {
    const el = list.current
    const row = el?.querySelector<HTMLElement>(`[data-time="${near}"]`)
    if (el && row) el.scrollTop = row.offsetTop - el.clientHeight / 2 + row.offsetHeight / 2
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div
      inert={off}
      className={`flex min-w-0 flex-col gap-1 transition-opacity ${off ? 'opacity-35' : ''}`}
    >
      <span className="text-center font-mono text-[9.5px] tracking-[0.08em] text-ink-5 uppercase">
        {label}
      </span>
      <div
        ref={list}
        role="listbox"
        aria-label={label}
        className="relative flex h-[176px] flex-col gap-0.5 overflow-y-auto overscroll-contain px-0.5 py-0.5 [scrollbar-width:thin] max-md:h-[200px]"
      >
        {none && (
          <Row
            on={value === null && !off}
            tab={stop === null}
            onClick={() => (onPick(null), onDone?.())}
            time=""
          >
            {none}
          </Row>
        )}
        {times.map((t) => (
          <Row
            key={t}
            time={t}
            on={t === value}
            tab={t === stop}
            onClick={() => {
              onPick(t)
              onDone?.()
            }}
          >
            {t}
          </Row>
        ))}
      </div>
    </div>
  )
}

function Row({
  time,
  on,
  tab,
  onClick,
  children,
}: {
  time: string
  on: boolean
  tab: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={on}
      onKeyDown={moveFocus}
      data-time={time}
      tabIndex={tab ? 0 : -1}
      onClick={onClick}
      className={`${row(on)} h-8 shrink-0 max-md:h-10 ${time || on ? '' : 'text-ink-3'}`}
    >
      {children}
    </button>
  )
}
