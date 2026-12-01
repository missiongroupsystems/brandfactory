'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'

import { Segmented } from '@/components/controls'
import { CloseIcon } from '@/components/icons'

import {
  endAfter,
  endChoices,
  endInHour,
  hourAfter,
  joinTime,
  looksWhole,
  mayBeTime,
  MINUTES,
  nearest,
  nextHour,
  QUICK_STARTS,
  rangeText,
  splitTime,
  stepTime,
  timesEvery,
  typedEnd,
  typedStart,
  withOwn,
  withStart,
  type TimeLook,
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
  /** Where a list opens and what "Set time" starts at, when the field has no time yet. */
  now?: () => Date
}

/** The pill the app's fields are (the day picker's). */
const PILL =
  'flex h-8 items-center gap-2 rounded-full px-3 text-[12.5px] font-medium tabular-nums outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-10 max-md:px-4 max-md:text-[15px]'
/** The card a picker opens in, inside the dialog. */
const CARD = 'bb-menu rounded-[14px] bg-page p-2 ring-1 ring-(--cal-line) shadow-soft'
/** A card that opens comes into view: a phone's sheet scrolls to it. A module function, so it
 * runs once on mount, not on each render. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView?.({ block: 'nearest' })
/** A cell of a list or a grid: on (ink), off, or out of reach. */
const cell = (on: boolean) =>
  `flex items-center justify-center rounded-[9px] text-[12.5px] tabular-nums outline-none transition-colors focus-visible:shadow-[inset_0_0_0_1.5px_var(--ink)] disabled:text-ink-5 disabled:hover:bg-transparent max-md:text-[15px] ${
    on ? 'bg-ink text-page' : 'text-ink hover:bg-surface'
  }`

/** The Time field in the look `?look=` asks for. */
export function TimeField({ look, ...props }: FieldProps & { look: TimeLook }) {
  if (look === 'a') return <ListField {...props} />
  if (look === 'b') return <TypedField {...props} />
  return <SwitchField {...props} />
}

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
    let down: { x: number; y: number } | null = null
    const press = (e: PointerEvent) => {
      down = inside.current?.contains(e.target as Node) ? null : { x: e.clientX, y: e.clientY }
    }
    const away = (e: PointerEvent) => {
      const tap = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10
      down = null
      // The press goes where it was meant to: the focus does not come back here.
      if (tap && !inside.current?.contains(e.target as Node)) shut(false)
    }
    const key = (e: KeyboardEvent) => {
      // While the card is open, Escape is its own, wherever the focus is (Safari leaves it on the
      // page after a click): it never closes the dialog and its draft.
      if (e.key !== 'Escape') return
      e.stopPropagation()
      shut(true)
    }
    const left = (e: FocusEvent) => {
      if (!inside.current?.contains(e.target as Node)) shut(false)
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('pointerup', away)
    document.addEventListener('keydown', key)
    document.addEventListener('focusin', left)
    return () => {
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('pointerup', away)
      document.removeEventListener('keydown', key)
      document.removeEventListener('focusin', left)
    }
  }, [open, inside])
}

/**
 * Arrow keys between the cells of a list or a grid of `cols` columns, past the disabled ones;
 * Home and End go to the first and the last.
 */
function moveFocus(e: React.KeyboardEvent<HTMLElement>, cols: number) {
  const group = e.currentTarget.closest('[data-cells]')
  if (!group) return
  const by = {
    ArrowUp: -cols,
    ArrowDown: cols,
    ArrowLeft: cols > 1 ? -1 : 0,
    ArrowRight: cols > 1 ? 1 : 0,
  }[e.key]
  const cells = [...group.querySelectorAll<HTMLButtonElement>('[data-cell]')]
  const i = cells.indexOf(e.currentTarget as HTMLButtonElement)
  if (i < 0) return
  let to = -1
  if (e.key === 'Home') to = cells.findIndex((c) => !c.disabled)
  else if (e.key === 'End') to = cells.findLastIndex((c) => !c.disabled)
  else if (by) {
    for (let j = i + by; j >= 0 && j < cells.length; j += by) {
      if (!cells[j]!.disabled) {
        to = j
        break
      }
    }
  } else return
  e.preventDefault()
  if (to >= 0) cells[to]!.focus()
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

/* ---------------------------------------------------------------- look A: two short lists */

const QUARTERS = timesEvery(15)

/**
 * Look A: the field shows the hours; it opens a card under it with an All day switch and two
 * short lists, Start and End, every quarter hour. Each list opens on its time, or on the next
 * hour when it has none, never on 00:00.
 */
function ListField({ start, end, overnight, onChange, now = () => new Date() }: FieldProps) {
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
  const from = start ?? hint
  return (
    <span ref={box} className="flex w-full flex-col items-start gap-2">
      <button
        ref={field}
        type="button"
        aria-label={`Time, ${rangeText(start, end)}`}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (!open) setHint(nearest(QUARTERS, nextHour(now())))
          setOpen(!open)
        }}
        className={`${PILL} ${open ? 'bg-paper' : 'bg-surface hover:bg-paper'}`}
      >
        <ClockGlyph />
        {rangeText(start, end)}
      </button>
      {open && (
        <div ref={reveal} id={id} className={`${CARD} flex w-full flex-col gap-1`}>
          <div className="flex items-center">
            <Switch
              label="All day"
              on={allDay}
              onChange={(on) => onChange(withStart({ start, end }, on ? null : hint, overnight))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-(--cal-line) pt-2">
            <TimeList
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
        data-cells=""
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
      data-cell=""
      onKeyDown={(e) => moveFocus(e, 1)}
      data-time={time}
      tabIndex={tab ? 0 : -1}
      onClick={onClick}
      className={`${cell(on)} h-8 shrink-0 max-md:h-10 ${time ? '' : 'text-ink-3'}`}
    >
      {children}
    </button>
  )
}

/* ---------------------------------------------------------------- look B: a typed time */

/**
 * Look B: the start and the end are typed, as a person says them ("9", "930", "9:30pm", "21:30");
 * the arrow keys move them by a quarter hour. Chips under them: All day and three usual starts.
 */
function TypedField({ start, end, overnight, onChange, now = () => new Date() }: FieldProps) {
  const startWith = (s: string | null) => withStart({ start, end }, s, overnight)
  return (
    <span className="flex w-full flex-col items-start gap-2">
      <span className="flex items-center gap-1.5">
        <TypedTime
          label="Start"
          value={start}
          placeholder="Start"
          take={(text) => {
            const r = typedStart(text)
            return r.ok ? { ok: true, value: r.start } : { ok: false, value: null }
          }}
          from={() => nextHour(now())}
          onTake={(s) => onChange(startWith(s))}
          onStep={(s) => (onChange(startWith(s)), true)}
        />
        {/* At 23:59 no end on the same day comes after the start: no End to type. */}
        {start && (endAfter(start) || overnight) && (
          <>
            <span aria-hidden="true" className="text-ink-5">
              –
            </span>
            <TypedTime
              label="End"
              value={end}
              placeholder="End"
              take={(text) => {
                const r = typedEnd(text, start, overnight)
                return r.ok ? { ok: true, value: r.end } : { ok: false, value: null }
              }}
              onTake={(e) => onChange({ start, end: e })}
              from={() => endAfter(start) ?? start}
              onStep={(e) => {
                if (!(e > start || overnight)) return false
                onChange({ start, end: e })
                return true
              }}
            />
          </>
        )}
      </span>
      <span role="group" aria-label="Quick times" className="flex flex-wrap gap-1">
        <Chip on={!start} onClick={() => onChange({ start: null, end: null })}>
          All day
        </Chip>
        {QUICK_STARTS.map((t) => (
          <Chip
            key={t}
            on={start === t}
            onClick={() => onChange(withStart({ start, end }, t, overnight))}
          >
            {t}
          </Chip>
        ))}
      </span>
    </span>
  )
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`flex h-7 items-center rounded-full px-2.5 text-[12px] tabular-nums outline-none transition-colors focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-9 max-md:px-3.5 max-md:text-[14px] ${on ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:text-ink'}`}
    >
      {children}
    </button>
  )
}

/**
 * A typed time: what is typed is taken on Enter or when the field loses the focus; a time it
 * cannot read shows red until then, and goes back to what the field held.
 */
function TypedTime({
  label,
  value,
  placeholder,
  take,
  onTake,
  onStep,
  from = () => '09:00',
}: {
  label: string
  value: string | null
  placeholder: string
  take: (text: string) => { ok: boolean; value: string | null }
  onTake: (value: string | null) => void
  /** Takes a time the arrow keys reached, or refuses it (false): an end before the start. */
  onStep: (value: string) => boolean
  /** Where the arrow keys start in an empty field: the start, for the end. */
  from?: () => string
}) {
  const [text, setText] = React.useState(value ?? '')
  const hintId = React.useId()
  const [shown, setShown] = React.useState(value)
  // A change from outside (a chip, a new start) shows in the field.
  if (shown !== value) {
    setShown(value)
    setText(value ?? '')
  }
  const [focused, setFocused] = React.useState(false)
  const read = take(text)
  // Red for what no time starts with, and for a whole time refused ("8am" for an end before a 9:00
  // start). While the field has the focus, "21:" or "8" on the way to "8pm" is not an error.
  const bad = !read.ok && !(focused && mayBeTime(text) && !looksWhole(text))
  // While a time is typed, what it reads as: "930pm" is 21:30.
  const hint = focused && read.ok && read.value && read.value !== text.trim() ? read.value : null
  const commit = () => {
    const r = take(text)
    if (r.ok) {
      // Tab takes the time, then the blur after it would take it again: once is enough.
      if (r.value !== value) onTake(r.value)
      setText(r.value ?? '')
    } else setText(value ?? '')
  }
  return (
    <span className="flex items-center gap-1.5">
      <input
        aria-label={label}
        aria-describedby={hint ? hintId : undefined}
        aria-invalid={bad || undefined}
        value={text}
        placeholder={placeholder}
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false)
          commit()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Tab') {
            // Taken before the focus moves: a Start typed on an all-day event brings the End in,
            // and Tab goes to it; a Start emptied takes the End away before Tab looks for it.
            flushSync(commit)
          } else if (e.key === 'Enter') {
            // Enter takes the time; it does not send the form.
            e.preventDefault()
            commit()
          } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const r = take(text)
            const at = r.ok ? r.value : value
            // An empty field starts at `from` itself; one with a time moves from it.
            const next = at ? stepTime(at, e.key === 'ArrowUp' ? 1 : -1) : from()
            if (onStep(next)) setText(next)
          }
        }}
        className={`h-8 w-[76px] rounded-full bg-surface px-3 text-center text-[12.5px] font-medium tabular-nums outline-none transition-colors placeholder:font-normal placeholder:text-ink-3 hover:bg-paper focus:bg-page focus:shadow-[0_0_0_2px_var(--ink)] max-md:h-10 max-md:w-[92px] max-md:text-[16px] ${bad ? 'text-fail-ink shadow-[0_0_0_1.5px_var(--fail)] focus:shadow-[0_0_0_2px_var(--fail)]' : ''}`}
      />
      {hint && (
        <span id={hintId} className="text-[12px] text-ink-4 tabular-nums max-md:text-[14px]">
          {hint}
        </span>
      )}
    </span>
  )
}

/* ---------------------------------------------------------------- look C: All day | Set time */

const MODES = [
  { value: 'day', label: 'All day' },
  { value: 'time', label: 'Set time' },
] as const

/**
 * Look C: a two-way switch, All day or Set time. Set time shows the start and the end as chips;
 * each opens a small picker under them, the hours of the day and the quarter hours.
 */
function SwitchField({ start, end, overnight, onChange, now = () => new Date() }: FieldProps) {
  const [editing, setEditing] = React.useState<'start' | 'end' | null>(null)
  const box = React.useRef<HTMLSpanElement>(null)
  const close = (refocus = true) => {
    const which = editing
    setEditing(null)
    if (refocus && which)
      box.current
        ?.querySelector<HTMLElement>(`[data-chip="${which}"]`)
        ?.focus({ preventScroll: true })
  }
  useDismiss(editing !== null, box, close)
  const id = React.useId()
  const chip = (which: 'start' | 'end', text: string, label: string) => (
    <button
      type="button"
      data-chip={which}
      aria-label={label}
      aria-expanded={editing === which}
      aria-controls={editing === which ? id : undefined}
      onClick={() => setEditing((w) => (w === which ? null : which))}
      className={`${PILL} ${editing === which ? 'bg-ink text-page' : 'bg-surface hover:bg-paper'}`}
    >
      {text}
    </button>
  )
  return (
    <span ref={box} className="flex w-full flex-col items-start gap-2">
      <span className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Time"
          pill
          options={MODES}
          value={start ? 'time' : 'day'}
          onChange={pick}
        />
        {start && (
          <span className="flex items-center gap-1.5">
            {chip('start', start, `Start, ${start}`)}
            {(end || endAfter(start) || overnight) && (
              <span aria-hidden="true" className="text-ink-5">
                –
              </span>
            )}
            {end
              ? chip('end', end, `End, ${end}`)
              : // At 23:59 no end on the same day comes after the start.
                (endAfter(start) || overnight) && (
                  <button
                    type="button"
                    data-chip="end"
                    aria-label="Add end"
                    onClick={() => {
                      onChange({ start, end: endAfter(start) ?? hourAfter(start) })
                      setEditing('end')
                    }}
                    className={`${PILL} bg-surface font-normal text-ink-3 hover:bg-paper hover:text-ink`}
                  >
                    End
                  </button>
                )}
          </span>
        )}
      </span>
      {editing && start && (
        <div ref={reveal} id={id} className={`${CARD} w-full`}>
          <ClockPicker
            key={editing}
            label={editing === 'start' ? 'Start' : 'End'}
            value={editing === 'start' ? start : (end ?? hourAfter(start))}
            // An hour is open when a quarter of it, or the end's own minute, comes after the start.
            hourOff={(h, m) =>
              editing === 'end' &&
              !overnight &&
              endInHour(h, 0, start, overnight) === null &&
              joinTime(h, m) <= start
            }
            minuteOff={(h, m) => editing === 'end' && !overnight && joinTime(h, m) <= start}
            onHour={(h, m) => {
              if (editing === 'start')
                onChange(withStart({ start, end }, joinTime(h, m), overnight))
              else {
                const e = endInHour(h, m, start, overnight)
                if (e) onChange({ start, end: e })
              }
            }}
            onMinute={(h, m) => {
              if (editing === 'start')
                onChange(withStart({ start, end }, joinTime(h, m), overnight))
              else onChange({ start, end: joinTime(h, m) })
              close()
            }}
            onClear={
              editing === 'end' ? () => (onChange({ start, end: null }), close()) : undefined
            }
          />
        </div>
      )}
    </span>
  )

  function pick(m: 'day' | 'time') {
    if (m === 'day') {
      setEditing(null)
      onChange({ start: null, end: null })
    } else if (!start) {
      onChange(withStart({ start, end }, nextHour(now()), overnight))
    }
  }
}

/**
 * The hours of the day in a grid of six, and the quarter hours under them. An hour keeps the
 * minute and leaves the picker open; a minute closes it.
 */
function ClockPicker({
  label,
  value,
  hourOff,
  minuteOff,
  onHour,
  onMinute,
  onClear,
}: {
  label: string
  value: string
  hourOff: (hour: number, minute: number) => boolean
  minuteOff: (hour: number, minute: number) => boolean
  onHour: (hour: number, minute: number) => void
  onMinute: (hour: number, minute: number) => void
  onClear?: () => void
}) {
  const { hour, minute } = splitTime(value)
  // Tab and the first focus land on the time picked, or on the first cell open when it is shut
  // (an end made elsewhere at or before the start).
  const hourStop = hourOff(hour, minute)
    ? Array.from({ length: 24 }, (_, h) => h).find((h) => !hourOff(h, minute))
    : hour
  const grid = React.useRef<HTMLDivElement>(null)
  // The focus goes to the hour picked, so the arrow keys start there.
  React.useEffect(() => {
    grid.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true })
  }, [])
  // A minute off the quarter hours (an event made elsewhere) still shows as picked.
  const minutes = MINUTES.includes(minute as (typeof MINUTES)[number])
    ? [...MINUTES]
    : [...MINUTES, minute].sort((a, b) => a - b)
  const minuteStop = minuteOff(hour, minute) ? minutes.find((m) => !minuteOff(hour, m)) : minute
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="font-mono text-[9.5px] tracking-[0.08em] text-ink-5 uppercase">
          {label}
        </span>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="flex h-6 items-center gap-1 rounded-full px-1.5 text-[12px] text-ink-3 outline-none transition-colors hover:text-ink focus-visible:shadow-[0_0_0_2px_var(--ink)]"
          >
            <CloseIcon size={8} />
            No end
          </button>
        )}
      </div>
      <div
        ref={grid}
        role="group"
        aria-label={`${label} hour`}
        data-cells=""
        className="grid grid-cols-6 gap-0.5"
      >
        {Array.from({ length: 24 }, (_, h) => (
          <button
            key={h}
            type="button"
            aria-pressed={h === hour}
            data-cell=""
            onKeyDown={(e) => moveFocus(e, 6)}
            tabIndex={h === hourStop ? 0 : -1}
            disabled={hourOff(h, minute)}
            onClick={() => onHour(h, minute)}
            className={`${cell(h === hour)} h-8 max-md:h-10`}
          >
            {String(h).padStart(2, '0')}
          </button>
        ))}
      </div>
      <div
        role="group"
        aria-label={`${label} minute`}
        data-cells=""
        className="grid gap-0.5 border-t border-(--cal-line) pt-2"
        style={{ gridTemplateColumns: `repeat(${minutes.length}, minmax(0, 1fr))` }}
      >
        {minutes.map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={m === minute}
            aria-label={joinTime(hour, m)}
            data-cell=""
            onKeyDown={(e) => moveFocus(e, minutes.length)}
            tabIndex={m === minuteStop ? 0 : -1}
            disabled={minuteOff(hour, m)}
            onClick={() => onMinute(hour, m)}
            className={`${cell(m === minute)} h-8 max-md:h-10`}
          >
            :{String(m).padStart(2, '0')}
          </button>
        ))}
      </div>
    </div>
  )
}
