'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { Segmented } from '@/components/controls'
import { CheckIcon } from '@/components/icons'
import { Popover, anchorOf, type Anchor } from '@/features/brand/popover'
import { dayLabel, todayDate } from '@/lib/dates'

import { judged, ranked, type Gauge } from './board'
import { leftWords, things } from './cards'
import type { Count } from './detail'
import { NO_TAG, tagged, showsSay, total, type InsightPost, type Show } from './model'
import { CHANNEL_NAME, KIND_NAME, firstLine, tagName } from './parts'
import { spanLabel, spanName, type Span } from './periods'
import { countsIn, fileName, sheetOf, type Part } from './report-model'

/**
 * Export: a report as a PDF, or every post as a spreadsheet, with the parts and the numbers a
 * person picks. It is about what the page is about: its brand, dates, platform and kind of post.
 */

type As = 'pdf' | 'sheet'
const PARTS = [
  { value: 'summary', label: 'Summary' },
  { value: 'best', label: 'Best posts' },
  { value: 'topics', label: 'Topics' },
  { value: 'accounts', label: 'Accounts' },
  { value: 'every', label: 'Every post' },
] as const
type PartId = (typeof PARTS)[number]['value']

/** What a person leaves out, kept for the next time: a number that is new to them is in. */
interface Choice {
  as: As
  without: string[]
}
const KEY = 'bb-insights-report'
function kept(): Choice {
  try {
    const c = JSON.parse(window.localStorage.getItem(KEY) ?? '') as Partial<Choice>
    return {
      as: c.as === 'sheet' ? 'sheet' : 'pdf',
      without: Array.isArray(c.without) ? c.without.map(String) : [],
    }
  } catch {
    return { as: 'pdf', without: [] }
  }
}
function keep(c: Choice) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(c))
  } catch {
    // It stands for this time.
  }
}

export function ExportButton({
  parts,
  period,
  whole,
  show,
  gauge,
  onPrint,
  className,
}: {
  /** Each brand on the page with its posts; empty while they load. */
  parts: Part[]
  period: Span
  whole: Span
  /** Which of posts, reels and stories the page shows. */
  show: Show[]
  /** What the best posts are told by. */
  gauge: Gauge
  /** Takes the report to print, and nothing once it is done. */
  onPrint: (report: React.ReactNode) => void
  className: string
}) {
  const [at, setAt] = React.useState<Anchor | null>(null)
  const [choice, setChoice] = React.useState<Choice>({ as: 'pdf', without: [] })
  const counts = countsIn(parts)
  const word = parts[0]?.board.show ?? 'posts'
  const posts = parts.flatMap((p) => p.board.posts)
  const one = parts.length === 1 ? parts[0]! : undefined
  const today = todayDate()
  const when = spanName(whole, today)
  const who = one ? one.brand.name : 'All brands'
  const what = [
    one?.board.on && CHANNEL_NAME[one.board.on],
    one?.topic && `“${one.topic}”`,
    showsSay(show),
  ]
    .filter(Boolean)
    .join(' ')
  const there = PARTS.filter(
    ({ value }) =>
      (value !== 'topics' ||
        (one && !one.topic && one.board.posts.some((p) => p.labels.length > 0))) &&
      (value !== 'accounts' || (one && !one.board.on && one.board.channels.length > 1)),
  )
  const isIn = (id: string) => !choice.without.includes(id)
  const picked = counts.filter((c) => isIn(c.label))
  const pages = there.filter((p) => isIn(p.value)).map((p) => p.value)
  const change = (next: Partial<Choice>) => {
    const c = { ...choice, ...next }
    setChoice(c)
    keep(c)
  }
  const toggle = (id: string) =>
    change({
      without: isIn(id) ? [...choice.without, id] : choice.without.filter((x) => x !== id),
    })
  const go = () => {
    setAt(null)
    const name = fileName(who, what, when)
    if (choice.as === 'sheet') return save(`${name}.csv`, sheetOf(parts, picked))
    onPrint(
      <Report
        name={name}
        what={what}
        parts={parts}
        pages={pages}
        counts={picked}
        gauge={gauge}
        when={when}
        period={period}
        today={today}
        onDone={() => onPrint(null)}
      />,
    )
  }
  const chips = (name: string, all: ReadonlyArray<{ value: string; label: string }>) => (
    <div role="group" aria-label={name} className="flex flex-col gap-2.5">
      <span className="text-[13px] text-ink-3">{name}</span>
      <div className="flex flex-wrap gap-1.5">
        {all.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={isIn(c.value)}
            onClick={() => toggle(c.value)}
            className={`flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors max-md:h-10 ${isIn(c.value) ? 'bg-surface text-ink' : 'text-ink-4 hover:text-ink'}`}
          >
            {isIn(c.value) && <CheckIcon size={10} />}
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={at !== null}
        disabled={posts.length === 0}
        onClick={(e) => {
          setChoice(kept())
          onPrint(null)
          const a = anchorOf(e.currentTarget)
          setAt({ ...a, left: Math.max(16, a.left + a.width - WIDE) })
        }}
        className={className}
      >
        Export
      </button>
      {at && (
        <Popover
          anchor={at}
          label="Export"
          width={WIDE}
          height={420}
          plain
          soft
          onClose={() => setAt(null)}
        >
          <div className="flex flex-col gap-5 md:p-5 max-md:pt-2">
            <div className="flex flex-col gap-0.5">
              <p className="text-[16px] font-medium">Export</p>
              <p className="text-[13.5px] text-ink-3">
                {who} {what}, {when}
              </p>
            </div>
            <Segmented<As>
              pill
              label="Export as"
              options={[
                { value: 'pdf', label: 'PDF report' },
                { value: 'sheet', label: 'Spreadsheet' },
              ]}
              value={choice.as}
              onChange={(as) => change({ as })}
            />
            {choice.as === 'pdf' &&
              chips(
                'Parts',
                there.map((p) =>
                  p.value === 'every' ? { ...p, label: `All ${things(posts.length, word)}` } : p,
                ),
              )}
            {chips(
              'Numbers',
              counts.map((c) => ({ value: c.label, label: c.label })),
            )}
            <button
              type="button"
              disabled={picked.length === 0 || (choice.as === 'pdf' && pages.length === 0)}
              onClick={go}
              className="h-11 rounded-full bg-ink text-[14px] font-medium text-page transition-opacity disabled:opacity-25"
            >
              Export
            </button>
          </div>
        </Popover>
      )}
    </>
  )
}
const WIDE = 400

const capital = (s: string) => `${s[0]!.toUpperCase()}${s.slice(1)}`

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// ── On paper ─────────────────────────────────────────────────────────────────────────────────

/** How long the pictures are waited for before the report goes without the late ones. */
const PICTURES_MS = 8_000
const TOUCHES = ['pointerdown', 'keydown']
/** Past this many, a list of every post has no pictures: a year of stories would take minutes. */
const PICTURED = 120

/** The report, off the screen until the browser prints it; the browser keeps it as a PDF. */
function Report({
  name,
  what,
  parts,
  pages,
  counts,
  gauge,
  when,
  period,
  today,
  onDone,
}: {
  name: string
  what: string
  parts: Part[]
  pages: PartId[]
  counts: Count[]
  gauge: Gauge
  when: string
  period: Span
  today: string
  onDone: () => void
}) {
  const root = React.useRef<HTMLDivElement>(null)
  const done = React.useEffectEvent(onDone)
  React.useEffect(() => {
    let gone = false
    const title = document.title
    // The browser names the file by the page's title.
    const back = () => {
      if (document.title === name) document.title = title
      if (!gone) done()
    }
    // A phone can say that it printed while its preview is still being drawn, and some browsers
    // never say it: there the report goes with the next touch of the page.
    const over = window.matchMedia?.('(pointer: coarse)').matches
      ? TOUCHES
      : [...TOUCHES, 'afterprint']
    const pictures = [...root.current!.querySelectorAll('img')].map((i) =>
      i.decode().catch(() => undefined),
    )
    const late = new Promise((r) => window.setTimeout(r, PICTURES_MS))
    void Promise.race([Promise.all(pictures), late]).then(() => {
      if (gone) return
      document.title = name
      for (const e of over) window.addEventListener(e, back, true)
      window.print()
    })
    return () => {
      gone = true
      for (const e of over) window.removeEventListener(e, back, true)
      if (document.title === name) document.title = title
    }
  }, [name])
  const one = parts.length === 1 ? parts[0]! : undefined
  const all = parts.flatMap(({ brand, board }) => board.posts.map((p) => ({ brand, board, p })))
  const posts = all.map((x) => x.p)
  const show = parts[0]!.board.show
  /** As the page judges: an account whose numbers start later is left out, and a line says so. */
  const fair = one ? judged(one.board, posts) : posts
  const left = parts
    .filter((x) => x.board.left.length > 0)
    .map((x) => `${one ? '' : `${x.brand.name}: `}${leftWords(x.board, today)}`)
  const known = (c: Count) => fair.filter((p) => c.of([p]) !== undefined).length
  const partial = counts.some((c) => known(c) < posts.length)
  const homeOf = new Map(all.map((x) => [x.p, x]))
  const versus = one?.board.versus
  const groups = (rows: { name: string; posts: InsightPost[] }[], first: string) => (
    <>
      <Table
        head={[first, capital(show), ...counts.map((c) => c.label)]}
        rows={rows
          .filter((r) => r.posts.length > 0)
          .map((r) => [r.name, String(r.posts.length), ...counts.map((c) => said(c, r.posts))])}
      />
      <p className="pt-1.5 text-[10px] text-ink-3">{`Each number is per ${things(1, show).slice(2)}.`}</p>
    </>
  )
  return createPortal(
    <div ref={root} aria-hidden="true" className="bb-report">
      <header className="flex items-center gap-3">
        {one && <BrandMark brandId={one.brand.id} size={44} />}
        <div>
          <p className="font-display text-[26px] leading-tight tracking-[-0.02em]">
            {one ? one.brand.name : 'All brands'}
          </p>
          <p className="text-[12px] text-ink-3">
            {[
              when.includes(spanLabel(period)) ? when : `${when} (${spanLabel(period)})`,
              posts.length === 1
                ? things(1, show)
                : `${posts.length.toLocaleString('en-SG')} ${what}`,
            ].join(', ')}
          </p>
        </div>
      </header>
      {pages.includes('summary') && (
        <Section title="Summary">
          {one ? (
            <Table
              head={[
                'Number',
                `Per ${things(1, show).slice(2)}`,
                ...(versus ? [`Average, ${spanName(versus, today)}`] : []),
                ...(partial ? [`From`] : []),
                'In total',
              ]}
              rows={counts.map((c) => [
                c.label,
                said(c, fair),
                ...(versus ? [said(c, judged(one.board, one.board.usual))] : []),
                ...(partial ? [`${known(c)} of ${things(posts.length, show)}`] : []),
                // The same person may be reached by two posts, and a rate is no count.
                c.rate || c.label === 'Reach'
                  ? '–'
                  : (total(fair, (p) => c.of([p])) ?? 0).toLocaleString('en-SG'),
              ])}
            />
          ) : (
            groups(
              parts.map((x) => ({ name: x.brand.name, posts: judged(x.board, x.board.posts) })),
              'Brand',
            )
          )}
          {left.map((l) => (
            <p key={l} className="pt-1.5 text-[10px] text-ink-3">
              {l}
            </p>
          ))}
        </Section>
      )}
      {pages.includes('best') && (
        <Section title={`Best ${show} by ${gauge.one.toLowerCase()}`}>
          <div className="grid grid-cols-4 gap-4">
            {ranked(posts, gauge)
              .slice(0, 4)
              .map((p) => (
                <div key={`${p.channel} ${p.key}`} className="min-w-0 break-inside-avoid">
                  <Picture post={p} className="aspect-[4/5] w-full rounded-[8px]" />
                  <p className="line-clamp-2 pt-2 text-[11px] leading-snug font-medium">
                    {firstLine(p) || KIND_NAME[p.kind]}
                  </p>
                  <p className="pb-1.5 text-[10px] text-ink-3">
                    {!one && `${homeOf.get(p)!.brand.name}, `}
                    {dayLabel(p.day)}
                  </p>
                  {counts.map(
                    (c) =>
                      c.of([p]) !== undefined && (
                        <p
                          key={c.label}
                          className="flex justify-between border-t border-(--cal-line) py-1 text-[10px] tabular-nums"
                        >
                          <span className="text-ink-3">{c.label}</span>
                          <span>{said(c, [p])}</span>
                        </p>
                      ),
                  )}
                </div>
              ))}
          </div>
        </Section>
      )}
      {one && pages.includes('topics') && (
        <Section title="Topics">
          {groups(
            [
              ...one.board.labels.map((l) => ({
                name: tagName(l, one.board.labels),
                posts: tagged(fair, l.id, one.board.labels),
              })),
              { name: 'No tag', posts: tagged(fair, NO_TAG, one.board.labels) },
            ],
            'Topic',
          )}
        </Section>
      )}
      {one && pages.includes('accounts') && (
        <Section title="Accounts">
          {groups(
            one.board.channels.map((c) => ({
              name: CHANNEL_NAME[c],
              posts: posts.filter((p) => p.channel === c),
            })),
            'Account',
          )}
        </Section>
      )}
      {pages.includes('every') && (
        <Section title={`Every ${things(1, show).slice(2)}`} flows>
          <Table
            head={['', ...counts.map((c) => c.label)]}
            rows={ranked(posts, gauge).map((p) => [
              <span key="p" className="flex items-center gap-2.5">
                {posts.length <= PICTURED && (
                  <Picture post={p} className="size-9 shrink-0 rounded-[5px]" />
                )}
                <span className="min-w-0">
                  <span className="line-clamp-1 font-medium break-all">
                    {firstLine(p) || KIND_NAME[p.kind]}
                  </span>
                  <span className="block text-ink-3">
                    {!one && `${homeOf.get(p)!.brand.name}, `}
                    {CHANNEL_NAME[p.channel]} {KIND_NAME[p.kind].toLowerCase()}, {dayLabel(p.day)}{' '}
                    {p.time}
                  </span>
                </span>
              </span>,
              ...counts.map((c) => said(c, [p])),
            ])}
          />
        </Section>
      )}
      <p className="pt-6 text-[10px] text-ink-4">
        {counts.some((c) => c.label === 'Engagement rate') &&
          'Engagement rate is engagements, reposts included, ÷ accounts reached, over the posts with both. '}
        Exported {dayLabel(today)} {today.slice(0, 4)}.
      </p>
    </div>,
    document.body,
  )
}

const said = (c: Count, posts: InsightPost[]) => {
  const n = c.of(posts)
  return n === undefined ? '–' : c.say(n)
}

function Section({
  title,
  flows = false,
  children,
}: {
  title: string
  /** Long: it may go over a page's end. */
  flows?: boolean
  children: React.ReactNode
}) {
  return (
    <section className={`pt-7 ${flows ? '' : 'break-inside-avoid'}`}>
      <h2 className="pb-2.5 font-display text-[17px] break-after-avoid">{title}</h2>
      {children}
    </section>
  )
}

/** The first column is words, all the others are numbers. */
function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <table className="w-full border-collapse text-[10.5px] tabular-nums">
      <thead>
        <tr className="text-ink-3">
          {head.map((h, i) => (
            <th
              key={i}
              className={`pb-1.5 align-bottom font-normal ${i === 0 ? 'text-left' : 'pl-3 text-right'}`}
            >
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i} className="break-inside-avoid border-t border-(--cal-line)">
            {r.map((c, j) => (
              <td
                key={j}
                className={`py-1.5 ${j === 0 ? '' : 'pl-3 text-right whitespace-nowrap'}`}
              >
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Picture({ post, className }: { post: InsightPost; className: string }) {
  const src = post.cover && !post.cover.endsWith('#video') ? post.cover : undefined
  return (
    <span className={`block overflow-hidden bg-surface ${className}`}>
      {src && (
        // Not next/image, which waits for the picture to come on screen: this never does.
        <img src={src} alt="" className="size-full object-cover" />
      )}
    </span>
  )
}
