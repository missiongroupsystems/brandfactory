/**
 * The days the Insights page is about: the period shown (a day, a week, a month or any dates), the
 * ones before and after it, and the dates it is compared with. No `'use client'`: the route reads
 * the address with it.
 */
import { MONTH_SHORT, addDays, dayLabel, dayNumber, firstOf, mondayOf, monthOf } from '@/lib/dates'

export interface Span {
  from: string
  to: string
}

/** How many days a span holds, both ends in. */
export const daysIn = ({ from, to }: Span) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1

const DAY = /^\d{4}-\d{2}-\d{2}$/
/** Whether a string is a real day: "2026-02-31" is not. */
export const isDay = (s: string | null | undefined): s is string =>
  !!s && DAY.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && addDays(s, 0) === s

/** The last day of the month that holds a day. */
export const monthEnd = (day: string) => {
  const { year, month } = monthOf(day)
  return addDays(firstOf(year, month + 1), -1)
}

/** The same day, months away; the month's last day where it has no such day. */
export function addMonths(day: string, n: number): string {
  const { year, month } = monthOf(day)
  const first = firstOf(year, month + n)
  const same = addDays(first, Number(day.slice(8)) - 1)
  const end = monthEnd(first)
  return same > end ? end : same
}

// ── The period ───────────────────────────────────────────────────────────────────────────────

export type By = 'day' | 'week' | 'month' | 'custom'
export const STEPS: ReadonlyArray<{ value: Exclude<By, 'custom'>; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
]

/** The core answers for at most this many days. */
const REACH = 800
/** The oldest day a person may choose. */
export const oldest = (today: string) => addDays(today, 1 - REACH)

/** The whole day, week or month that holds a day. */
export function spanAt(by: Exclude<By, 'custom'>, day: string): Span {
  if (by === 'day') return { from: day, to: day }
  if (by === 'week') return { from: mondayOf(day), to: addDays(mondayOf(day), 6) }
  const { year, month } = monthOf(day)
  return { from: firstOf(year, month), to: monthEnd(day) }
}

/** The span as long as this one, `n` of them later (or earlier). */
export function shift(by: By, s: Span, n: number): Span {
  if (by === 'custom') {
    const len = daysIn(s)
    return { from: addDays(s.from, n * len), to: addDays(s.to, n * len) }
  }
  if (by === 'month') return spanAt(by, addMonths(s.from, n))
  return spanAt(by, addDays(s.from, n * (by === 'week' ? 7 : 1)))
}

/** How many periods stand side by side in the chart. */
export const BARS = 12

/**
 * The period with those around it, oldest first: they end with the latest, or with the period
 * itself where that is further back than the chart is long.
 */
export function row(by: By, period: Span, today: string): Span[] {
  let last = period
  if (by !== 'custom')
    for (let i = 1; i < BARS; i++) {
      const next = shift(by, period, i)
      if (next.from > today) break
      last = i === BARS - 1 && shift(by, next, 1).from <= today ? period : next
    }
  return Array.from({ length: BARS }, (_, i) => shift(by, last, i - BARS + 1)).filter(
    (s) => s.to >= oldest(today),
  )
}

/** The part of a span that has passed. */
export const soFar = (s: Span, today: string): Span => (s.to > today ? { ...s, to: today } : s)

/** The part of a span that can be known: not older than the core answers for, nor still to come. */
export function reachable(s: Span, today: string): Span | undefined {
  const floor = oldest(today)
  const { from, to } = soFar(s.from < floor ? { ...s, from: floor } : s, today)
  return from > to ? undefined : { from, to }
}

/**
 * The first day to ask the core for, so that all from `need` on is there: the start of a month half
 * a year, a year and a half, or as long as there is, ago. A step to the period before then seldom
 * asks for anything new.
 */
export function askFrom(need: string, today: string): string {
  const { year, month } = monthOf(today)
  const floor = oldest(today)
  return (
    [firstOf(year, month - 5), firstOf(year, month - 17)].find((d) => d <= need && d > floor) ??
    floor
  )
}

/** The day, week or month to show in place of a period: the last one inside what was on screen. */
export function switchTo(by: Exclude<By, 'custom'>, period: Span, today: string) {
  const next = spanAt(by, soFar(period, today).to)
  return { by, span: undefined, at: next.to >= today ? undefined : next.from }
}

/** Dates chosen on the calendar, as the month, week or day they are, where they are one. */
export function asPeriod(s: Span, today: string): { by: By; at?: string; span?: Span } {
  const by = (s.from === s.to ? (['day'] as const) : (['month', 'week'] as const)).find((b) => {
    const all = spanAt(b, s.from)
    const past = soFar(all, today)
    return past.from === s.from && past.to === s.to
  })
  if (!by) return { by: 'custom', at: undefined, span: s }
  return { by, at: s.to === today ? undefined : s.from, span: undefined }
}

// ── What it is compared with ─────────────────────────────────────────────────────────────────

/** The twelve months before the period, any dates a person chose, or nothing at all. */
export type Versus = 'year' | 'none' | Span

/** Undefined where all of it is out of reach, or nothing is compared. */
export const versusSpan = (v: Versus, period: Span, today: string): Span | undefined =>
  v === 'none'
    ? undefined
    : reachable(
        v === 'year' ? { from: addMonths(period.from, -12), to: addDays(period.from, -1) } : v,
        today,
      )

/** What it is called: "12 months before", "Jan – Dec 2025", "14 Jan – 9 Dec 2025". */
export const versusName = (v: Versus, today: string) =>
  v === 'year' ? '12 months before' : v === 'none' ? 'nothing' : spanName(v, today)

// ── Words ────────────────────────────────────────────────────────────────────────────────────

/** "6 Oct", "28 Sep – 4 Oct", "1 Nov 2025 – 6 Oct 2026". */
export function spanLabel({ from, to }: Span): string {
  const a = monthOf(from)
  const b = monthOf(to)
  const day = (d: string, year: boolean) => {
    const m = monthOf(d)
    return `${dayNumber(d)} ${MONTH_SHORT[m.month]}${year ? ` ${m.year}` : ''}`
  }
  if (from === to) return day(from, false)
  if (a.year !== b.year) return `${day(from, true)} – ${day(to, true)}`
  if (a.month === b.month) return `${dayNumber(from)} – ${day(to, false)}`
  return `${day(from, false)} – ${day(to, false)}`
}

const LONG = 'January February March April May June July August September October November December'
export const MONTH_LONG = LONG.split(' ')

/**
 * A span by its plain name: "September 2026", "Jan – Aug 2026", "Tue 6 Oct", "28 Sep – 4 Oct",
 * with the year where it is not this one.
 */
export function spanName(s: Span, today: string): string {
  const a = monthOf(s.from)
  const b = monthOf(s.to)
  const one = a.year === b.year && a.month === b.month
  // Months up to today are named as months; the first days of one month are just days.
  const whole = s.from.endsWith('-01') && (s.to === monthEnd(s.to) || (s.to === today && !one))
  if (whole) {
    if (one) return `${MONTH_LONG[a.month]} ${a.year}`
    const first = `${MONTH_SHORT[a.month]}${a.year === b.year ? '' : ` ${a.year}`}`
    return `${first} – ${MONTH_SHORT[b.month]} ${b.year}`
  }
  const year = a.year === b.year && a.year !== monthOf(today).year ? ` ${a.year}` : ''
  return `${s.from === s.to ? dayLabel(s.from) : spanLabel(s)}${year}`
}

/** "3 Oct", with its year where that is not the year it is now: "5 Nov 2025". */
export const startLabel = (day: string, today: string) =>
  spanLabel({ from: day, to: day }) +
  (day.slice(0, 4) === today.slice(0, 4) ? '' : ` ${day.slice(0, 4)}`)
