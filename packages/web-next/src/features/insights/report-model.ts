/**
 * What an exported report holds, with no React: the numbers a person can put in it, and the
 * spreadsheet's text.
 */
import type { Board } from './board'
import { COUNTS, type Count } from './detail'
import type { InsightPost } from './model'
import { CHANNEL_NAME, KIND_NAME, tagName } from './parts'

export interface Part {
  brand: { id: string; name: string }
  board: Board
  /** The topic the page is filtered by. */
  topic?: string
}

/** The numbers any of the posts has. */
export function countsIn(parts: Part[]): Count[] {
  const posts = parts.flatMap((p) => p.board.posts)
  const story = parts[0]?.board.show === 'stories'
  // Stories in a mix bring the numbers only they have.
  const mixed = !story && posts.some((p) => p.kind === 'story')
  const own = COUNTS[story ? 'stories' : 'posts'].all
  const more = mixed ? COUNTS.stories.all.filter((c) => !own.some((o) => o.label === c.label)) : []
  return [...own, ...more].filter((c) => c.of(posts) !== undefined)
}

/** A cell as a spreadsheet takes it: quoted where it must be, and never read as a formula. */
function cell(v: string | number | undefined): string {
  if (v === undefined) return ''
  const s = typeof v === 'number' ? String(v) : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** A number in full: 1,023 is 1023, and a rate keeps two decimals of its percent. */
const plain = (c: Count, p: InsightPost) => {
  const n = c.of([p])
  if (n === undefined) return undefined
  return c.rate ? `${(n * 100).toFixed(2)}%` : n
}

/** Every post on a line of its own, the newest first. */
export function sheetOf(parts: Part[], counts: Count[]): string {
  const head = [
    ...(parts.length > 1 ? ['Brand'] : []),
    ...['Date', 'Time', 'Platform', 'Type', 'Caption', 'Tags'],
    ...counts.map((c) => c.label),
    'Link',
  ]
  const rows = parts
    .flatMap(({ brand, board }) => board.posts.map((p) => ({ brand, board, p })))
    .sort((a, b) => Date.parse(b.p.at) - Date.parse(a.p.at))
    .map(({ brand, board, p }) => [
      ...(parts.length > 1 ? [brand.name] : []),
      p.day,
      p.time,
      CHANNEL_NAME[p.channel],
      KIND_NAME[p.kind],
      p.caption.trim(),
      board.labels
        .filter((l) => p.labels.includes(l.id))
        .map((l) => tagName(l, board.labels))
        .join(', '),
      ...counts.map((c) => plain(c, p)),
      p.permalink ?? '',
    ])
  // The mark at the start has Excel read the accents right.
  return `\ufeff${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
}

/** "Carlitos stories, November 2026", safe as a file's name. */
export const fileName = (who: string, what: string, when: string) =>
  `${who} ${what}, ${when}`.replace(/[\\/:*?"<>|]/g, '-')
