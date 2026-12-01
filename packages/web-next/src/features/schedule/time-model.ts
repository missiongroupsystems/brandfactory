/**
 * The rules of an event's hours, apart from React: the times a picker offers, what a new start
 * does to the end, which ends fit, and the three looks of the Time field (`?look=a|b|c`) until the
 * owner picks one. A time is "HH:MM", 24 hours; `null` is all day for a start, no end for an end.
 */

export type TimeLook = 'a' | 'b' | 'c'

/** The look `?look=` asks for, or `null` for the field as it was (a select). */
export function timeLookOf(search: string): TimeLook | null {
  const look = new URLSearchParams(search).get('look')
  return look === 'a' || look === 'b' || look === 'c' ? look : null
}

export const minutesOf = (t: string) => {
  const [h, m] = t.split(':').map(Number) as [number, number]
  return h * 60 + m
}
/** Minutes after midnight as "HH:MM", kept inside the day (00:00 to 23:59). */
export const clockOf = (min: number) => {
  const m = Math.min(Math.max(Math.round(min), 0), 23 * 60 + 59)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** Every `step` minutes of the day, from 00:00. */
export const timesEvery = (step: number) =>
  Array.from({ length: Math.ceil((24 * 60) / step) }, (_, i) => clockOf(i * step))

/** The times an event starts or ends at in the select: every half hour of the day. */
export const TIMES = timesEvery(30)

/** An hour after a time, "HH:MM", at most 23:59: on any minute, not only the half hours. */
export const hourAfter = (t: string) => clockOf(minutesOf(t) + 60)

/**
 * The end a start takes when it has none that fits: an hour after it, or none at 23:59, where no
 * end on the same day comes after it (the server refuses an end at the start).
 */
export const endAfter = (start: string): string | null => {
  const end = hourAfter(start)
  return end > start ? end : null
}

/**
 * A new start, and the end it leaves: none for all day; none where the event had a start and the
 * person cleared its end ("No end"); the end the event has where it is after the start, or where
 * the event runs over a night (`overnight`, it may be earlier); else an hour after the start.
 */
export function withStart(
  was: { start: string | null; end: string | null },
  start: string | null,
  overnight: boolean,
): { start: string | null; end: string | null } {
  if (!start) return { start: null, end: null }
  // A start at 23:59 has no end because none fits, not because the person cleared it.
  if (was.start && !was.end && (overnight || endAfter(was.start))) return { start, end: null }
  const end = was.end
  return { start, end: end && (end > start || overnight) ? end : endAfter(start) }
}

/**
 * The ends a list offers: the times after the start (all of them overnight), the event's own, and
 * the end a start takes (23:59 after 23:30), so a late start that lost its end can have one again.
 */
export function endChoices(
  times: string[],
  start: string,
  end: string | null,
  overnight: boolean,
): string[] {
  const after = endAfter(start)
  return [...new Set([...times, ...(end ? [end] : []), ...(after ? [after] : [])])]
    .sort()
    .filter((t) => t > start || overnight)
}

/** A list of times with the event's own among them, even off the steps. */
export const withOwn = (times: string[], own: string | null) =>
  [...new Set([...times, ...(own ? [own] : [])])].sort()

/**
 * Where a list opens, and what Set time starts at, when the field has no time yet: the next full
 * hour from now (14:10 opens at 15:00); after 23:00, the last quarter hour, 23:45.
 */
export const nextHour = (now: Date) =>
  clockOf(now.getHours() < 23 ? (now.getHours() + 1) * 60 : 23 * 60 + 45)

/** Look A: the time in `times` nearest to `t`, the row a list scrolls to; `t` for no times. */
export function nearest(times: string[], t: string): string {
  const at = minutesOf(t)
  return times.reduce(
    (best, x) => (Math.abs(minutesOf(x) - at) < Math.abs(minutesOf(best) - at) ? x : best),
    times[0] ?? t,
  )
}

/**
 * Look B: a time typed as a person says it, as "HH:MM", or `null` when it is no time. "9" is
 * 09:00, "930" and "9.30" are 09:30, "1930" is 19:30, "9pm" and "9:30 pm" are 21:00 and 21:30,
 * "12am" is 00:00 and "12pm" is noon. Minutes are 00 to 59, hours 0 to 23 (1 to 12 with am or pm).
 */
export function parseTime(text: string): string | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, '')
  const m = /^(\d{1,4})(?:[:.h](\d{2}))?(am|pm|a|p)?$/.exec(s)
  if (!m) return null
  let digits = m[1]!
  let mins = m[2]
  if (mins !== undefined && digits.length > 2) return null
  if (mins === undefined && digits.length > 2) {
    mins = digits.slice(-2)
    digits = digits.slice(0, -2)
  }
  let h = Number(digits)
  const min = Number(mins ?? 0)
  if (min > 59) return null
  const half = m[3]?.[0]
  if (half) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (half === 'p' ? 12 : 0)
  } else if (h > 23) return null
  return clockOf(h * 60 + min)
}

/**
 * Look B: text a time may still become as the person types on: "21:", "9:3", "930p". Such text
 * is not shown as an error while the field has the focus.
 */
export const mayBeTime = (text: string) =>
  /^\d{1,4}(?:[:.h]\d{0,2})?\s*(?:a|p|am|pm)?$/i.test(text.trim())

/**
 * Look B: text a person has typed in full, not on the way to more: four digits, or minutes after
 * a colon, or am or pm ("1930", "9:30", "8am"). Three digits are whole too, but "930" may still
 * become "930pm", so they are not.
 */
export const looksWhole = (text: string) =>
  /^\d{4}$|[:.h]\d{2}|(?:am|pm)$/i.test(text.trim().replace(/\s+/g, ''))

/** Look B: the arrow keys move a typed time by 15 minutes, onto the quarter hours, inside the day. */
export function stepTime(t: string, dir: 1 | -1): string {
  const at = minutesOf(t)
  const next = dir > 0 ? Math.floor(at / 15) * 15 + 15 : Math.ceil(at / 15) * 15 - 15
  // Past the last quarter hour (23:45) or before 00:00, the time stays where it is.
  return next < 0 || next > 23 * 60 + 45 ? t : clockOf(next)
}

/** Look B: the chips under the field, the starts most events take. */
export const QUICK_STARTS = ['09:00', '12:00', '19:00'] as const

/** Look C: a time as its hour and minute. */
export const splitTime = (t: string) => {
  const at = minutesOf(t)
  return { hour: Math.floor(at / 60), minute: at % 60 }
}
/** Look C: an hour and a minute as "HH:MM". */
export const joinTime = (hour: number, minute: number) => clockOf(hour * 60 + minute)
/** Look C: the minutes a picker offers. */
export const MINUTES = [0, 15, 30, 45] as const

/**
 * Look B: a typed start as the field takes it: empty is all day, a time is the start, anything
 * else is refused (`ok` false) and the field goes back to what it held.
 */
export function typedStart(text: string): { ok: boolean; start: string | null } {
  if (text.trim() === '') return { ok: true, start: null }
  const start = parseTime(text)
  return start ? { ok: true, start } : { ok: false, start: null }
}

/**
 * Look B: a typed end: empty is no end; a time must come after the start, unless the event runs
 * over a night.
 */
export function typedEnd(
  text: string,
  start: string,
  overnight: boolean,
): { ok: boolean; end: string | null } {
  if (text.trim() === '') return { ok: true, end: null }
  const end = parseTime(text)
  return end && (end > start || overnight) ? { ok: true, end } : { ok: false, end: null }
}

/**
 * Look C: the end an hour picked in the end picker gives. The minute the end has stays where it
 * still comes after the start; else the first quarter hour that does. `null` when none does.
 */
export function endInHour(
  hour: number,
  minute: number,
  start: string,
  overnight: boolean,
): string | null {
  const fits = (m: number) => overnight || joinTime(hour, m) > start
  if (fits(minute)) return joinTime(hour, minute)
  const m = MINUTES.find(fits)
  return m === undefined ? null : joinTime(hour, m)
}

/** "09:00–10:00", "09:00", or "All day": what a closed field shows. */
export const rangeText = (start: string | null, end: string | null) =>
  start ? (end ? `${start}–${end}` : start) : 'All day'
