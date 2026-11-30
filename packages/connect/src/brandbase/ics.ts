/**
 * A person's calendar feed as iCalendar (RFC 5545), which Google Calendar and Lark subscribe to by
 * address. The pack's `calendar.feed` answers the items; this writes them as text and nothing
 * else: no item carries more than its name, its brand, its time and its place.
 */

/** One item as `calendar.feed` answers it. */
export interface FeedItem {
  uid: string
  kind: 'shoot' | 'event' | 'post'
  brand: string
  brandName: string
  title: string
  place: string | null
  /** An instant (ISO, UTC), or null for an all-day item. */
  start: string | null
  end: string | null
  /** An all-day item's first and last day, `YYYY-MM-DD`. */
  day: string | null
  lastDay: string | null
  updated: string | null
}

const KIND: Record<FeedItem['kind'], string> = { shoot: 'Shoot', event: 'Event', post: 'Post' }
/** How long a post takes on the calendar, and an event or a shoot with no sensible end. */
const POST_MS = 30 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000

/**
 * Text as a property value holds it: backslash, semicolon, comma and line breaks escaped, and
 * the other control characters, which the format does not allow, left out.
 */
export function escapeText(text: string): string {
  return (
    text
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n')
  )
}

/**
 * One content line, folded so no line is longer than 75 octets: each further line starts with a
 * space. A character is never cut in two.
 */
export function fold(line: string): string {
  const out: string[] = []
  let current = ''
  let octets = 0
  for (const ch of line) {
    const size = Buffer.byteLength(ch, 'utf8')
    // The first line holds 75 octets; each further one 74, after its leading space.
    if (octets + size > (out.length === 0 ? 75 : 74)) {
      out.push(current)
      current = ''
      octets = 0
    }
    current += ch
    octets += size
  }
  out.push(current)
  return out.join('\r\n ')
}

/** "2026-10-08T02:00:00.000Z" → "20261008T020000Z". */
const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
/** "2026-10-09" → "20261009". */
const date = (day: string) => day.replace(/-/g, '')
/** The day after, `YYYY-MM-DD`: an all-day event's end is the day after its last. */
function dayAfter(day: string): string {
  const d = new Date(`${day}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + 1)
  return d.toISOString().slice(0, 10)
}

/** The lines of one item, or none when it has no time a calendar can show. */
function eventLines(item: FeedItem, now: Date): string[] {
  const summary =
    item.kind === 'shoot'
      ? `${item.brandName} · Shoot: ${item.title}`
      : `${item.brandName} · ${item.title}`
  const lines = [
    'BEGIN:VEVENT',
    `UID:${escapeText(item.uid)}@brandbase`,
    `DTSTAMP:${stamp(item.updated ? new Date(item.updated) : now)}`,
  ]
  if (item.start) {
    const start = new Date(item.start)
    if (Number.isNaN(start.getTime())) return []
    const given = item.end ? new Date(item.end) : null
    const end =
      given && given.getTime() > start.getTime()
        ? given
        : new Date(start.getTime() + (item.kind === 'post' ? POST_MS : HOUR_MS))
    lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`)
  } else if (item.day) {
    const last = item.lastDay && item.lastDay >= item.day ? item.lastDay : item.day
    lines.push(`DTSTART;VALUE=DATE:${date(item.day)}`, `DTEND;VALUE=DATE:${date(dayAfter(last))}`)
  } else {
    return []
  }
  lines.push(`SUMMARY:${escapeText(summary)}`)
  if (item.place) lines.push(`LOCATION:${escapeText(item.place)}`)
  lines.push(`CATEGORIES:${escapeText(KIND[item.kind])}`, 'TRANSP:TRANSPARENT', 'END:VEVENT')
  return lines
}

/** The whole feed, with CRLF line ends as the format asks. */
export function icsOf(items: FeedItem[], now: Date): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Brand Base//Calendar feed//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Brand Base',
    // How often a calendar app should read it again; Google and Lark keep their own pace.
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
    ...items.flatMap((item) => eventLines(item, now)),
    'END:VCALENDAR',
  ]
  return `${lines.map(fold).join('\r\n')}\r\n`
}
