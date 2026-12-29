'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { PlatformLogo } from '@/components/platform-logos'
import { Dropdown } from '@/features/brand/replies/dropdown'
import { BrandScope } from '@/features/schedule/posts-store'
import { MONTH_SHORT, dayLabel, dayNumber, monthOf, todayDate } from '@/lib/dates'

import {
  accountRows,
  brief,
  against,
  answer,
  ranked,
  judged,
  ratioWords,
  read,
  stand,
  tagRows,
  type Against,
  type Board,
  type Gauge,
  type GaugeId,
  type Order,
} from './board'
import { COUNTS, Detail } from './detail'
import {
  engagementsOf,
  metric,
  short,
  total,
  within,
  type InsightLabel,
  type InsightPost,
} from './model'
import { CHANNEL_NAME, Cover, radioKeys, tagName, titleOf } from './parts'
import { row, soFar, spanLabel, spanName, startLabel, type Span } from './periods'

export const CARD = 'rounded-[18px] border border-line bg-page p-6'
export const HEAD = 'font-display text-[21px] leading-tight tracking-[-0.02em]'

export const TONE = { good: 'text-(--insight-6)', bad: 'text-fail-ink', even: 'text-ink-3' }

/** Which way a number stands from the average, by shape and by colour. */
export function Mark({ a }: { a?: Against }) {
  if (!a || a.side === 'same') return null
  return (
    <svg
      width="9"
      height="9"
      viewBox="0 0 8 8"
      role="img"
      aria-label={`${a.side === 'above' ? 'Above' : 'Below'} average`}
      className={`shrink-0 ${TONE[a.tone]}`}
    >
      <path
        d={a.side === 'above' ? 'M4 1L7.2 6.6H0.8z' : 'M4 7L0.8 1.4h6.4z'}
        fill="currentColor"
      />
    </svg>
  )
}

const ONE = { posts: 'post', reels: 'reel', stories: 'story' } as const
export const things = (n: number, show: Board['show']) =>
  `${n.toLocaleString('en-SG')} ${n === 1 ? ONE[show] : show}`

// ── Are we doing better than average? ────────────────────────────────────────────────────────

/**
 * The answer in words, the numbers it rests on, and the period beside the ones around it with the
 * average drawn across. A press on a number reads the whole page by it; a press on a bar goes there.
 */
export function Verdict({
  board,
  whole,
  gauges,
  gauge,
  tagLabel,
  onClear,
  onGauge,
  onSpan,
}: {
  board: Board
  /** The period to its end, whether or not that has passed. */
  whole: Span
  gauges: Gauge[]
  gauge: Gauge
  /** The one tag shown, by name. */
  tagLabel?: string
  onClear: () => void
  onGauge: (id: GaugeId) => void
  onSpan: (s: Span) => void
}) {
  const { usual } = stand(gauge, board)
  return (
    <section aria-label="Overview" className="flex flex-col gap-5">
      <div className="flex min-h-8 items-center gap-3">
        <h2 className={HEAD}>{verdictOf(board, gauge)}</h2>
        {tagLabel && <TagChip label={tagLabel} onClear={onClear} />}
      </div>
      <div className="grid grid-cols-[232px_minmax(0,1fr)] gap-x-10 gap-y-5">
        <div role="radiogroup" aria-label="Read the page by" className="-mx-3 flex flex-col">
          {gauges.map((g) => {
            const { now: n, a: at } = stand(g, board)
            const chosen = g.id === gauge.id
            return (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen ? 0 : -1}
                onKeyDown={radioKeys}
                onClick={() => onGauge(g.id)}
                className={`flex h-11 items-center gap-2 rounded-[12px] px-3 text-left transition-colors ${chosen ? 'bg-surface' : 'hover:bg-surface-2'}`}
              >
                <span
                  className={`flex-1 text-[13.5px] whitespace-nowrap ${chosen ? 'text-ink' : 'text-ink-3'}`}
                >
                  {g.label}
                </span>
                <span className="text-[15px] font-medium tabular-nums">
                  {n === undefined ? '–' : g.say(n)}
                </span>
                {/* The marks stand under each other, and the numbers end in one line. */}
                {!board.alone && (
                  <span className="flex w-[9px] justify-center">
                    <Mark a={at} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
        <Bars board={board} whole={whole} gauge={gauge} usual={usual} onSpan={onSpan} />
      </div>
    </section>
  )
}

/** The answer in words. */
export function verdictOf(board: Board, gauge: Gauge) {
  if (board.posts.length === 0)
    return `No ${ONE[board.show]} ${board.by === 'day' ? 'on this day' : 'in these dates'}`
  const { a } = stand(gauge, board)
  return a ? answer(gauge, a) : gauge.label
}

/** The one tag the page shows; a press shows all of them again. */
export function TagChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      aria-label={`Only ${label}: show all tags`}
      className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12.5px] font-medium text-page"
    >
      {label}
      <span aria-hidden="true">×</span>
    </button>
  )
}

/** Why some of the posts are not in the answer. */
export function leftWords(board: Board, today: string) {
  return board.left
    .map(
      (c) =>
        `${CHANNEL_NAME[c]} is left out: its numbers start on ${startLabel(board.since[c]!, today)}.`,
    )
    .join(' ')
}

/** Why there is no average, where there is none; nothing where a person wants none. */
export function whyNone(board: Board, gauge: Gauge) {
  if (board.alone) return ''
  const v = board.versus
  if (!v) return 'Nothing earlier to compare with yet'
  return board.usual.length === 0
    ? `No ${ONE[board.show]} to compare with in ${spanLabel(v)}`
    : !gauge.of && brief(board, v)
      ? 'Too few days to compare with'
      : `Nothing to compare with in ${spanLabel(v)}`
}

/** A bar's name under it: "Sep", "28 Sep", "6". */
function tick(s: Span, by: Board['by']) {
  const month = MONTH_SHORT[monthOf(s.from).month]!
  return by === 'month' ? month : by === 'day' ? dayNumber(s.from) : `${dayNumber(s.from)} ${month}`
}

/** The chart's periods, each with its number, and what the full height stands for. */
export function barsOf(board: Board, whole: Span, gauge: Gauge, usual?: number) {
  const today = todayDate()
  const bars = row(board.by, whole, today)
    .map((span) => {
      const past = soFar(span, today)
      const posts = within(board.all, past)
      const n = read(gauge, board, posts, past)
      return { span, n, unknown: !board.first || board.first > past.to }
    })
    .filter((b) => !b.unknown || b.span.from === whole.from)
  return { bars, top: Math.max(usual ?? 0, ...bars.map((b) => b.n ?? 0)) * 1.12 || 1 }
}

/** The least height the chart's bars have, in pixels. */
const PLOT = 160

function Bars({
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
  const v = board.versus
  /** Whether a bar, so many from the last, has its name under it: long ones have no room for all. */
  const named = (back: number) =>
    board.by === 'week' || board.by === 'custom' ? back % 3 === 0 : true
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="relative flex min-h-[200px] flex-1 items-stretch gap-[3px]">
        {usual !== undefined && (
          <span
            aria-hidden="true"
            style={{ bottom: `calc(22px + (100% - 40px) * ${usual / top})` }}
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-ink-3"
          />
        )}
        {bars.map(({ span, n }, i) => {
          const chosen = span.from === whole.from && span.to === whole.to
          const inside = !!v && span.to >= v.from && span.from <= v.to
          const name = spanName(span, today)
          // Over its own bar, so that it is never read as the average's; in it where the average's
          // line is just above. A bar too low for that has it over the line, which stops behind it.
          const under = usual !== undefined && n !== undefined && n < usual
          const within = under && ((usual - n) / top) * PLOT < 20 && (n / top) * PLOT >= 24
          return (
            <button
              key={span.from}
              type="button"
              aria-current={chosen || undefined}
              aria-label={`${name}: ${n === undefined ? `no ${board.show}` : gauge.say(n)}`}
              onClick={() => onSpan(span)}
              className="group/bar flex min-w-0 flex-1 flex-col items-center justify-end"
            >
              <span className="relative flex min-h-0 w-full flex-1 flex-col items-center justify-end">
                <span
                  style={{
                    bottom: `calc((100% - 18px) * ${(n ?? 0) / top} ${within ? '- 18px' : '+ 3px'})`,
                  }}
                  className={`absolute z-20 text-[12px] leading-none font-medium whitespace-nowrap tabular-nums transition-opacity ${within && chosen ? 'rounded-[3px] bg-ink px-[3px] text-page' : under && !within ? 'bg-page px-[3px]' : ''} ${chosen ? '' : 'opacity-0 group-hover/bar:opacity-100 group-focus-visible/bar:opacity-100'}`}
                >
                  {n === undefined ? '' : gauge.say(n)}
                </span>
                <span
                  style={{ height: n ? `calc((100% - 18px) * ${n / top})` : 2 }}
                  className={`w-full max-w-[38px] rounded-t-[5px] transition-colors ${chosen ? 'bg-ink' : inside ? 'bg-(--bar)/55 group-hover/bar:bg-(--bar)' : 'bg-(--bar-far) group-hover/bar:bg-(--bar)'}`}
                />
              </span>
              <span
                className={`flex h-[22px] items-end text-[11.5px] whitespace-nowrap ${chosen ? 'font-medium text-ink' : 'text-ink-4'} ${named(bars.length - 1 - i) ? '' : 'invisible'}`}
              >
                {tick(span, board.by)}
              </span>
            </button>
          )
        })}
      </div>
      <div className="flex flex-col gap-1 text-[12.5px] text-ink-3">
        <p className="flex items-center gap-2">
          {usual !== undefined && v ? (
            <>
              <svg width="18" height="2" aria-hidden="true" className="shrink-0">
                <path d="M0 1h18" stroke="currentColor" strokeWidth="1" strokeDasharray="3 3" />
              </svg>
              <span>
                Average {gauge.say(usual)}, of{' '}
                {things(judged(board, board.usual).length, board.show)}, {spanLabel(v)}
                {monthOf(v.from).year === monthOf(v.to).year && ` ${monthOf(v.to).year}`}
              </span>
            </>
          ) : (
            whyNone(board, gauge)
          )}
        </p>
        {board.left.length > 0 && <p>{leftWords(board, today)}</p>}
      </div>
    </div>
  )
}

// ── Which posts did it? ──────────────────────────────────────────────────────────────────────

const LEAD = 4

/** The four best as large pictures with their numbers under them, and all the others on a press. */
export function BestPosts({
  posts,
  every = posts,
  show,
  usualOf,
  labelsOf,
  gauge,
  gauges,
  onGauge,
  named,
  tagLabel,
  onClear,
  brandOf,
}: {
  posts: InsightPost[]
  /** The same before the tag filter: an open post stays though its tag goes. */
  every?: InsightPost[]
  show: Board['show']
  /** The posts a post's average is taken over: its own brand's. */
  usualOf: (p: InsightPost) => InsightPost[]
  labelsOf: (p: InsightPost) => InsightLabel[]
  /** What the best is told by; how often the brand posts says nothing of one post. */
  gauge: Gauge
  gauges: Gauge[]
  onGauge: (id: GaugeId) => void
  /** Whether a post's channel is said. */
  named: boolean
  tagLabel?: string
  onClear?: () => void
  /** On All brands: whose post it is. */
  brandOf?: (p: InsightPost) => { id: string; name: string } | undefined
}) {
  const [all, setAll] = React.useState(false)
  const [order, setOrder] = React.useState<Order>('best')
  const [open, setOpen] = React.useState<InsightPost | null>(null)
  const rows = ranked(posts, gauge, all ? order : 'best')
  const cards = all ? rows : rows.slice(0, LEAD)
  // A tag set in the detail changes the post: the one on show is read again from the list.
  const shown =
    open && (every.find((p) => p.key === open.key && p.channel === open.channel) ?? open)
  return (
    <section
      aria-label={`${show[0]!.toUpperCase()}${show.slice(1)}`}
      className="flex flex-col gap-5"
    >
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h2 className={HEAD}>{all ? `All ${things(posts.length, show)}` : `Best ${show}`}</h2>
        {tagLabel && onClear && (
          <span className="mr-auto">
            <TagChip label={tagLabel} onClear={onClear} />
          </span>
        )}
        {posts.length > 0 && (
          <SortBy
            gauge={gauge}
            gauges={gauges}
            onGauge={onGauge}
            order={all ? order : undefined}
            onOrder={setOrder}
          />
        )}
      </div>
      {posts.length > 0 && <Totals posts={posts} show={show} counted={all} />}
      {posts.length === 0 ? (
        <p className="pb-2 text-[14px] text-ink-3">No {ONE[show]} went out in these dates.</p>
      ) : (
        <ul className="grid grid-cols-4 gap-x-5 gap-y-8 max-lg:gap-x-4">
          {cards.map((p) => (
            <li key={`${p.channel} ${p.key}`} className="min-w-0">
              <PostCard
                post={p}
                show={show}
                usual={usualOf(p)}
                gauge={gauge}
                named={named}
                beside={cards}
                brand={brandOf?.(p)}
                onOpen={() => setOpen(p)}
              />
            </li>
          ))}
        </ul>
      )}
      {posts.length > LEAD && (
        <button
          type="button"
          onClick={() => setAll(!all)}
          className="h-10 self-center rounded-full bg-surface px-5 text-[13.5px] font-medium transition-colors hover:bg-track"
        >
          {all ? `Show the best ${LEAD}` : `See all ${things(posts.length, show)}`}
        </button>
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

/** What the posts are put in order by, and, with all of them shown, which way. */
export function SortBy({
  gauge,
  gauges,
  onGauge,
  order,
  onOrder,
}: {
  gauge: Gauge
  gauges: Gauge[]
  onGauge: (id: GaugeId) => void
  /** Absent where only the best are shown. */
  order?: Order
  onOrder: (o: Order) => void
}) {
  return (
    <div className="flex items-center gap-2">
      {order && (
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
          onChange={onOrder}
        />
      )}
      {order !== 'newest' && (
        <Dropdown
          size="sm"
          align="right"
          label="Sort by"
          prefix="By"
          value={gauge.id}
          choices={gauges.filter((g) => g.of).map((g) => ({ value: g.id, label: g.one }))}
          onChange={onGauge}
        />
      )}
    </div>
  )
}

/** What all the posts shown add up to. */
const SUMS = {
  posts: [
    ['views', metric('views')],
    ['engagements', engagementsOf],
    ['likes', metric('likes')],
    ['comments', metric('comments')],
    ['shares', metric('shares')],
    ['saves', metric('saves')],
  ],
  stories: [
    ['views', metric('views')],
    ['replies', metric('replies')],
    ['exits', metric('exits')],
    ['shares', metric('shares')],
    ['link taps', metric('link_clicks')],
  ],
} as const
export const sumsOf = (posts: InsightPost[], show: Board['show']) =>
  SUMS[show === 'stories' ? 'stories' : 'posts'].flatMap(([name, of]) => {
    const n = total(posts, of)
    return n === undefined ? [] : [{ name, n }]
  })

/** One quiet line: "12 posts in total: 16.3k views, 405 engagements". Reach does not add up. */
export function Totals({
  posts,
  show,
  counted,
}: {
  posts: InsightPost[]
  show: Board['show']
  /** The title over it already says how many posts. */
  counted: boolean
}) {
  const sums = sumsOf(posts, show)
  if (sums.length === 0) return null
  return (
    <p
      aria-label="In total"
      className="-mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px] text-ink-3 tabular-nums"
    >
      {[
        ...(counted ? [] : [{ name: posts.length === 1 ? ONE[show] : show, n: posts.length }]),
        ...sums,
      ].map((s) => (
        <span key={s.name}>
          <span className="font-medium text-ink">{short(s.n)}</span> {s.name}
        </span>
      ))}
    </p>
  )
}

/** The open post, in its own brand: on All brands its tags are saved there. */
export function Opened({
  brandId,
  ...post
}: React.ComponentProps<typeof Detail> & { brandId?: string }) {
  const detail = <Detail {...post} />
  return brandId ? <BrandScope brandId={brandId}>{detail}</BrandScope> : detail
}

function PostCard({
  post,
  show,
  usual,
  gauge,
  named,
  beside,
  brand,
  onOpen,
}: {
  post: InsightPost
  show: Board['show']
  usual: InsightPost[]
  gauge: Gauge
  named: boolean
  /** Every card shown: one row of them has one height and the same numbers. */
  beside: InsightPost[]
  brand?: { id: string; name: string }
  onOpen: () => void
}) {
  const a = against(gauge, gauge.of?.([post]), gauge.of?.(usual))
  const story = show === 'stories'
  // With no picture on any of them, no tall box stands empty.
  const pictured = beside.some((p) => p.cover)
  const words = story ? '' : titleOf(post)
  return (
    <button type="button" onClick={onOpen} className="group/post flex w-full flex-col text-left">
      <span
        className={`relative w-full overflow-hidden rounded-[14px] bg-tile ${!pictured ? 'aspect-[3/2]' : story ? 'aspect-[3/4]' : 'aspect-[4/5]'}`}
      >
        <span className="absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover/post:scale-[1.03]">
          <Cover post={post} sizes="260px" tall={pictured} lit={beside.length <= LEAD} />
        </span>
        {a && (
          <span
            className={`absolute bottom-2.5 left-2.5 rounded-full bg-page px-2.5 py-1 text-[12px] font-medium whitespace-nowrap tabular-nums shadow-soft ${TONE[a.tone]}`}
          >
            {ratioWords(a)}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5 pt-3 pb-2.5">
        {words && <span className="truncate text-[14.5px] font-medium">{words}</span>}
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-4">
          {brand && <BrandMark brandId={brand.id} size={16} />}
          {named && (
            <span title={CHANNEL_NAME[post.channel]}>
              <PlatformLogo platform={post.channel} size={12} />
            </span>
          )}
          <span className="truncate">
            {brand ? `${brand.name}, ` : ''}
            {dayLabel(post.day)}
            {story && !brand && `, ${post.time}`}
          </span>
        </span>
      </span>
      <span className="flex flex-col">
        {COUNTS[story ? 'stories' : 'posts'].card.map((c) => {
          const n = c.of([post])
          // A number none of them has is no row at all.
          if (n === undefined && beside.every((p) => c.of([p]) === undefined)) return null
          const lead = c.label === gauge.one
          return (
            <span
              key={c.label}
              className="flex h-[29px] items-center justify-between gap-2 border-t border-(--cal-line) text-[13px] tabular-nums"
            >
              <span className={`truncate ${lead ? '' : 'text-ink-3'}`}>{c.label}</span>
              <span className={lead ? 'font-semibold' : ''}>
                {n === undefined ? '–' : c.say(n)}
              </span>
            </span>
          )
        })}
      </span>
    </button>
  )
}

/** A number as a bar, with the average as a line across it. */
export function Bar({
  now,
  usual,
  top,
  a,
}: {
  now?: number
  usual?: number
  /** What the whole width stands for. */
  top: number
  a?: Against
}) {
  return (
    <span aria-hidden="true" className="relative flex h-7 items-center">
      <span
        style={{ width: `${((now ?? 0) / top) * 100}%` }}
        className={`h-3.5 min-w-[3px] rounded-r-[4px] max-md:rounded-full ${a?.tone === 'good' ? 'bg-(--insight-4)' : 'bg-(--bar)/55'}`}
      />
      {usual !== undefined && (
        <span
          style={{ left: `${(usual / top) * 100}%` }}
          className="absolute inset-y-0 border-l border-dashed border-ink-3"
        />
      )}
    </span>
  )
}

// ── Which topics work? ───────────────────────────────────────────────────────────────────────

const ROWS = 6

/** Whether anything here has a tag to tell topics by. */
export const tagged = (board: Board, gauge: Gauge) => tagRows(board, gauge).some((r) => r.label)

export function topicsSay(board: Board, gauge: Gauge) {
  const named = tagRows(board, gauge).filter((r) => r.label)
  // The first row or none: one lucky post is no pattern, and what stands under it is not the best.
  const [first] = named
  const best = first && first.over > 1 && first.value !== undefined ? first : undefined
  // Nor is a topic the best when another reads the same, or none has a number to compare.
  const others = named.flatMap((r) =>
    r === best || r.value === undefined ? [] : gauge.say(r.value),
  )
  return best && others.length > 0 && !others.includes(gauge.say(best.value!))
    ? `Best topic: ${tagName(best.label!, board.labels)}`
    : 'Topics'
}

/** Each tag's bar against the average line. A press shows that tag alone, all over the page. */
export function Topics({
  board,
  gauge,
  tag,
  onTag,
  plain = false,
}: {
  /** Without its heading: something else says it. */
  plain?: boolean
  board: Board
  gauge: Gauge
  tag: string | null
  onTag: (id: string | null) => void
}) {
  const [all, setAll] = React.useState(false)
  const found = tagRows(board, gauge)
  // The tag in use keeps its line where nothing has it, so a press can let it go.
  const chosen = board.labels.find((l) => l.id === tag)
  const rows =
    tag && !found.some((r) => r.id === tag)
      ? [...found, { label: chosen ?? null, id: tag, count: 0, over: 0, value: undefined }]
      : found
  const named = rows.filter((r) => r.label)
  const usual = gauge.of?.(judged(board, board.usualEveryTag))
  const top = Math.max(usual ?? 0, ...rows.map((r) => r.value ?? 0)) * 1.05 || 1
  const nameOf = (l: InsightLabel | null) => (l ? tagName(l, board.labels) : 'No tag')
  const kept = all ? rows : rows.filter((r, i) => i < ROWS || r.id === tag)
  return (
    <section aria-label="Topics" className="flex flex-col gap-5">
      {!plain && <h2 className={HEAD}>{topicsSay(board, gauge)}</h2>}
      {named.length === 0 ? (
        <p className="text-[14px] leading-relaxed text-ink-3">
          Open a {ONE[board.show]} and add a tag, such as Food, to see which topics work.
        </p>
      ) : (
        <div className="flex flex-col">
          {kept.map((r) => {
            const a = against(gauge, r.value, usual)
            const on = tag === r.id
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() => onTag(on ? null : r.id)}
                className={`-mx-2 grid grid-cols-[88px_minmax(0,1fr)_50px] items-center gap-3 rounded-[10px] px-2 text-left transition-colors ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
              >
                <span className="flex min-w-0 flex-col py-2">
                  <span
                    className={`truncate text-[14px] ${r.label ? 'font-medium' : 'text-ink-3'}`}
                  >
                    {nameOf(r.label)}
                  </span>
                  <span className="text-[12px] text-ink-4">{things(r.count, board.show)}</span>
                </span>
                <Bar now={r.value} usual={usual} top={top} a={a} />
                <span className="text-right text-[14px] font-medium tabular-nums">
                  {r.value === undefined ? '–' : gauge.say(r.value)}
                </span>
              </button>
            )
          })}
          <div className="flex items-center justify-between gap-4 pt-3 text-[12.5px] text-ink-3">
            <span>
              {gauge.label}
              {usual !== undefined && `, average ${gauge.say(usual)}`}
            </span>
            {rows.length > ROWS && (
              <button
                type="button"
                onClick={() => setAll(!all)}
                className="min-h-8 font-medium whitespace-nowrap text-ink-2 hover:text-ink"
              >
                {all ? 'Show fewer' : `Show all ${rows.length}`}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

// ── Which account does best? ─────────────────────────────────────────────────────────────────

export function accountsSay(board: Board, gauge: Gauge) {
  const rows = accountRows(board, gauge)
  const good = rows.filter((r) => r.a?.tone === 'good')
  const bad = rows.filter((r) => r.a?.tone === 'bad')
  const only = good.length === 1 ? good[0]! : undefined
  return good.length === rows.length
    ? 'Every account is doing better'
    : bad.length === rows.length
      ? 'Every account is behind'
      : only
        ? `${CHANNEL_NAME[only.channel]} is doing better`
        : bad.length === 1
          ? `${CHANNEL_NAME[bad[0]!.channel]} is behind`
          : 'Accounts'
}

/** Each account against its own average: Facebook is not asked to do what Instagram does. */
export function Accounts({
  board,
  gauge,
  plain = false,
}: {
  board: Board
  gauge: Gauge
  /** Without its heading: something else says it. */
  plain?: boolean
}) {
  const rows = accountRows(board, gauge)
  const top = Math.max(...rows.map((r) => Math.max(r.now ?? 0, r.usual ?? 0))) * 1.05 || 1
  return (
    <section aria-label="Accounts" className="flex h-full flex-col gap-5">
      {!plain && <h2 className={HEAD}>{accountsSay(board, gauge)}</h2>}
      <ul className="flex flex-1 flex-col">
        {rows.map((r) => (
          <li
            key={r.channel}
            className="flex flex-1 flex-col justify-center gap-3 border-t border-(--cal-line) py-4 first:border-t-0"
          >
            <span className="flex items-center gap-3.5">
              <PlatformLogo platform={r.channel} size={24} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[14.5px] font-medium">{CHANNEL_NAME[r.channel]}</span>
                {r.followers !== undefined && (
                  <span className="text-[12.5px] text-ink-4">{short(r.followers)} followers</span>
                )}
              </span>
              <span className="flex flex-col items-end">
                <span className="flex items-center gap-1.5 text-[17px] font-medium tabular-nums">
                  {r.now === undefined ? '–' : gauge.say(r.now)}
                  <Mark a={r.a} />
                </span>
                {r.usual !== undefined && (
                  <span className="text-[12.5px] text-ink-4 tabular-nums">
                    average {gauge.say(r.usual)}
                  </span>
                )}
              </span>
            </span>
            <Bar now={r.now} usual={r.usual} top={top} a={r.a} />
          </li>
        ))}
      </ul>
      <p className="flex min-h-8 items-center text-[12.5px] text-ink-3">
        {gauge.label}
        {!board.alone && ', each beside its own average'}
      </p>
    </section>
  )
}
