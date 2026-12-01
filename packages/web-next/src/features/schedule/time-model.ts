/**
 * The rules of an event's hours, apart from React: the times the Time field's lists offer, what a
 * new start does to the end, and which ends fit. A time is "HH:MM", 24 hours; `null` is all day
 * for a start, no end for an end.
 */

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
 * Where a list opens when the field has no time yet: the next full hour from now (14:10 opens at
 * 15:00); after 23:00, the last quarter hour, 23:45.
 */
export const nextHour = (now: Date) =>
  clockOf(now.getHours() < 23 ? (now.getHours() + 1) * 60 : 23 * 60 + 45)

/** The time in `times` nearest to `t`, the row a list scrolls to; `t` for no times. */
export function nearest(times: string[], t: string): string {
  const at = minutesOf(t)
  return times.reduce(
    (best, x) => (Math.abs(minutesOf(x) - at) < Math.abs(minutesOf(best) - at) ? x : best),
    times[0] ?? t,
  )
}

/** "09:00–10:00", "09:00", or "All day": what a closed field shows. */
export const rangeText = (start: string | null, end: string | null) =>
  start ? (end ? `${start}–${end}` : start) : 'All day'
