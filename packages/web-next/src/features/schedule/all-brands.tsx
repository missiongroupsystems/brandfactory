'use client'

import { useRouter } from 'next/navigation'
import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import type { Brand, BrandId } from '@/data/brands'
import type { CalendarEvent, Day, LayerKey, Week } from '@/data/demo'
import { withShoots } from '@/features/shoot/model'
import { useAllShoots } from '@/features/shoot/shoots-store'
import { dayNumber, mondayOf, MONTH_SHORT, monthOf, WEEKDAY, weekdayOf } from '@/lib/dates'

import { itemsOf, postTime, STAGES, type StageFilter, type StageKey } from './calendar-items'
import { type Source, SOURCE_NAME, SourceLegend, SourceMark, sourceOf } from './calendar-look'
import { googleOf, missionOf, openDetail, useAllSources, withSources } from './calendar-sources'
import { setCalendarPlace, type CalendarMode } from './calendar-view'
import { monthView } from './month'
import { WEEK_DAY_MIN } from './week-grid'
import { useBrand } from './posts-store'
import { openTeamEvent, useAllTeamEvents, withTeamEvents } from './team-events'

/**
 * Every brand on one calendar: each item carries its brand's logo, and a row of the brands above
 * filters them. The stage filter and the layers apply as on one brand's calendar. City events
 * and holidays are the same for every brand, so they show once, with no brand.
 *
 * A week or a month is a grid of days, each day its items as lines; a day is one list.
 */
export interface Item {
  key: string
  brandId: string
  kind: 'post' | 'idea' | 'shoot' | 'event'
  /** "18:00"; none for an all-day event or an idea. */
  time?: string
  title: string
  /** The post's stage, or `idea`, for its mark. */
  stage?: StageKey
  /** An event's source (Mission, the team's, Google), for its mark. */
  source?: Source
  /** An event's hover text: its name, where it comes from and its brand. */
  hover?: string
  open?: () => void
}

const STAGE_COLOUR: Record<string, string> = {
  ...Object.fromEntries(STAGES.map((s) => [s.key, s.colour])),
  failed: 'var(--fail)',
}

/**
 * The weeks a brand's calendar draws: its posts and ideas, its shoots and its own events. A month
 * shown that the brand's run of weeks does not reach is drawn on its own, as the one-brand
 * calendar draws it (`monthView`).
 */
function useBrandWeeks(
  brands: Brand[],
  dates: string[],
  missionShown: boolean,
): Record<string, Week[]> {
  const { weeksOf } = useBrand()
  const shoots = useAllShoots()
  const team = useAllTeamEvents()
  const sources = useAllSources()
  return React.useMemo(
    () =>
      Object.fromEntries(
        brands.map((b) => {
          const own = weeksOf(b.id)
          const covered = new Set(own.flatMap((w) => w.days.map((d) => d.date)))
          const months = new Map<string, { year: number; month: number }>()
          for (const date of dates) {
            if (covered.has(date)) continue
            const m = monthOf(mondayOf(date))
            months.set(`${m.year}-${m.month}`, m)
          }
          const drawn = [...months.values()].flatMap(
            (m) => monthView(b.id as BrandId, m.year, m.month).weeks,
          )
          const weeks = withTeamEvents(
            withShoots([...own, ...drawn], shoots[b.id] ?? []),
            team[b.id] ?? [],
          )
          const src = sources[b.id]
          return [b.id, src ? withSources(weeks, src, missionShown) : weeks]
        }),
      ),
    // weeksOf changes with every brand's weeks.
    [brands, weeksOf, shoots, team, sources, dates, missionShown],
  )
}

/** The days of the weeks, each with the events on it, by date. */
function byDate(weeks: Week[]): Map<string, { day: Day; events: CalendarEvent[] }> {
  const out = new Map<string, { day: Day; events: CalendarEvent[] }>()
  for (const w of weeks) {
    w.days.forEach((day, i) => {
      if (day.outside) return
      const events = w.events.filter((e) => e.col - 1 <= i && i < e.col - 1 + e.span)
      out.set(day.date, { day, events })
    })
  }
  return out
}

/**
 * Each brand's items on each date shown, and the city's events by date: what the calendar draws.
 * Items keep their brand's order, then come by time; all-day events first.
 */
function useItems(dates: string[], stages: StageFilter, layers: Record<LayerKey, boolean>) {
  const router = useRouter()
  const { brands, byId, setBrandId } = useBrand()
  const shoots = useAllShoots()
  const team = useAllTeamEvents()
  const sources = useAllSources()
  const weeks = useBrandWeeks(brands, dates, layers.ours)
  return React.useMemo(() => {
    const items = new Map<string, Item[]>()
    const shared = new Map<string, CalendarEvent[]>()
    const open = (brandId: string, href: string) => () => {
      setBrandId(brandId as Brand['id'])
      router.push(href)
    }
    for (const b of brands) {
      const days = byDate(weeks[b.id] ?? [])
      for (const date of dates) {
        const here = days.get(date)
        if (!here) continue
        // The city's events are every brand's: the first brand that has the day gives them.
        if (!shared.has(date)) {
          shared.set(
            date,
            here.events.filter(
              (e) => (e.layer === 'city' || e.layer === 'holiday') && layers[e.layer],
            ),
          )
        }
        const list: Item[] = []
        const src = sources[b.id]
        for (const [n, e] of here.events.entries()) {
          if (!layers[e.layer] || e.layer === 'city' || e.layer === 'holiday') continue
          if (e.shootId) {
            const s = (shoots[b.id] ?? []).find((x) => x.id === e.shootId)
            list.push({
              key: `shoot-${e.shootId}`,
              brandId: b.id,
              kind: 'shoot',
              time: s?.start,
              title: `Shoot · ${s?.title ?? e.text}`,
              open: () => openDetail({ brandId: b.id, kind: 'shoot', id: e.shootId! }),
            })
          } else {
            const teamId = e.teamId
            const own = teamId ? (team[b.id] ?? []).find((x) => x.id === teamId) : undefined
            const google = e.googleId && src ? googleOf(src, e.googleId) : undefined
            const mission = e.eventId && src ? missionOf(src, e.eventId) : undefined
            const detail = e.eventId
              ? { kind: 'mission' as const, id: e.eventId }
              : e.googleId
                ? { kind: 'google' as const, id: e.googleId }
                : null
            list.push({
              key: `event-${teamId ?? e.eventId ?? e.googleId ?? `${n}-${e.text}`}`,
              brandId: b.id,
              kind: 'event',
              // The team's event sorts by its start, which then leads the line, not its name; so
              // does a Google event's.
              ...(own?.start && { time: own.start }),
              // A timed event's start, on its first day only.
              ...(google?.time && google.day === date && { time: google.time }),
              ...(mission?.time && mission.day === date && { time: mission.time }),
              title: own ? own.name : (google?.title ?? e.text),
              source: sourceOf(e) ?? undefined,
              hover: [
                own ? own.name : (google?.title ?? e.text),
                google
                  ? [
                      SOURCE_NAME.google,
                      src?.calendars.find((c) => c.id === google.calendar)?.name,
                      b.name,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : e.eventId
                    ? `${SOURCE_NAME.mission} · ${b.name}`
                    : b.name,
              ].join('\n'),
              ...(teamId && { open: () => openTeamEvent({ brandId: b.id, id: teamId }) }),
              ...(detail && { open: () => openDetail({ brandId: b.id, ...detail }) }),
            })
          }
        }
        const day = itemsOf(here.day, byId, stages)
        const posts = [...day.posts, ...(day.plannedStory ? [day.plannedStory] : [])]
        for (const p of posts) {
          list.push({
            key: `post-${p.id}`,
            brandId: b.id,
            kind: 'post',
            time: postTime(p),
            title: p.hook,
            stage: p.stage,
            open: open(b.id, `/post/${p.id}`),
          })
        }
        for (const [n, idea] of day.ideas.entries()) {
          list.push({
            key: `idea-${n}-${idea.hook}`,
            brandId: b.id,
            kind: 'idea',
            title: idea.hook,
            stage: 'idea',
          })
        }
        items.set(date, [...(items.get(date) ?? []), ...list])
      }
    }
    // All-day first, then by time; a brand's items stay in the brands' order within a time.
    for (const [date, list] of items) {
      items.set(
        date,
        list
          .map((item, i) => ({ item, i }))
          .sort(
            (a, b) =>
              (a.item.time ?? '').localeCompare(b.item.time ?? '') ||
              (a.item.kind === 'idea' ? 1 : 0) - (b.item.kind === 'idea' ? 1 : 0) ||
              a.i - b.i,
          )
          .map(({ item }) => item),
      )
    }
    return { items, shared }
  }, [brands, weeks, dates, stages, layers, byId, shoots, team, sources, router, setBrandId])
}

const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const GRID = 'grid grid-cols-[repeat(7,minmax(0,1fr))]'
const dayWords = (date: string) =>
  `${WEEKDAY[weekdayOf(date)]} ${dayNumber(date)} ${MONTH_SHORT[monthOf(date).month]}`

export function AllBrands({
  view,
  rows,
  stages,
  layers,
  hidden,
  onOpenDay,
}: {
  view: CalendarMode
  /** The weeks shown: a month's rows, one week, or, in the day view, the day alone. */
  rows: Day[][]
  stages: StageFilter
  layers: Record<LayerKey, boolean>
  hidden: string[]
  /** Opens a date in the day view. */
  onOpenDay: (date: string) => void
}) {
  const { brands } = useBrand()
  const shown = React.useMemo(() => brands.filter((b) => !hidden.includes(b.id)), [brands, hidden])
  const days = view === 'day' ? rows.flat().slice(0, 1) : rows.flat().filter((d) => !d.outside)
  const key = days.map((d) => d.date).join()
  const dates = React.useMemo(() => (key ? key.split(',') : []), [key])
  const { items: all, shared } = useItems(dates, stages, layers)
  // The key to the event colours: the sources of the events shown.
  const legend = React.useMemo(() => {
    const seen = new Set([...all.values()].flat().flatMap((i) => (i.source ? [i.source] : [])))
    return (['mission', 'team', 'google'] as const).filter((s) => seen.has(s))
  }, [all])
  const items = React.useMemo(() => {
    const keep = new Set<string>(shown.map((b) => b.id))
    return new Map([...all].map(([d, list]) => [d, list.filter((i) => keep.has(i.brandId))]))
  }, [all, shown])

  return (
    <div className="mx-auto w-full max-w-[1440px] px-10 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <BrandFilter hidden={hidden} />
        <SourceLegend sources={legend} brandIds={shown.map((b) => b.id)} className="pt-1.5" />
      </div>
      {view === 'day' ? (
        <DayList day={days[0]} items={items} shared={shared} />
      ) : (
        <Grid rows={rows} view={view} items={items} shared={shared} onOpenDay={onOpenDay} />
      )}
    </div>
  )
}

/** The brands as toggles: a press hides or shows one brand's items. */
function BrandFilter({ hidden }: { hidden: string[] }) {
  const { brands } = useBrand()
  return (
    <div role="group" aria-label="Brands" className="flex flex-wrap gap-x-5 gap-y-1 pb-4">
      {brands.map((b) => {
        const on = !hidden.includes(b.id)
        return (
          <button
            key={b.id}
            type="button"
            aria-pressed={on}
            onClick={() =>
              setCalendarPlace({
                hidden: on ? [...hidden, b.id] : hidden.filter((id) => id !== b.id),
              })
            }
            className={`flex h-7 items-center gap-2 text-[13px] transition-[color,opacity] ${on ? 'text-ink-2 hover:text-ink' : 'text-ink-4 opacity-60 hover:opacity-100'}`}
          >
            <span className={on ? '' : 'grayscale'}>
              <BrandMark brandId={b.id} size={18} />
            </span>
            {b.name}
          </button>
        )
      })}
    </div>
  )
}

/** A post's stage dot, an idea's dashed square, a shoot's or an event's layer bar. */
function KindMark({ item }: { item: Item }) {
  // The team's own event is marked by its brand's logo, which already leads every row here.
  if (item.kind === 'event' && item.source === 'team') return null
  if (item.kind === 'event' && item.source) {
    return <SourceMark source={item.source} size={14} />
  }
  if (item.kind === 'shoot' || item.kind === 'event') {
    return (
      <span
        aria-hidden="true"
        className="h-3 w-[3px] shrink-0 rounded-full"
        style={{ background: `var(--layer-${item.kind === 'shoot' ? 'shoot' : 'ours'}-ink)` }}
      />
    )
  }
  if (item.kind === 'idea') {
    return (
      <span
        aria-hidden="true"
        className="size-2 shrink-0 rounded-[2px] border border-dashed border-ink-4"
      />
    )
  }
  return (
    <span
      aria-hidden="true"
      className="size-1.5 shrink-0 rounded-full"
      style={{ background: STAGE_COLOUR[item.stage ?? 'draft'] }}
    />
  )
}

/** One item as a line: the brand's logo, the time, a mark of what it is, and its name. */
function ItemLine({
  item,
  brandName,
  wrap = false,
  large = false,
}: {
  item: Item
  brandName?: string
  /** A week's day: the name takes two lines, so most read in full. */
  wrap?: boolean
  /** The day view's list: a size up, as the one-brand day view reads. */
  large?: boolean
}) {
  if (item.kind === 'event' && item.source && !large) return <EventLine item={item} />
  const inner = (
    <>
      <span className={`flex shrink-0 items-center gap-1.5 ${wrap ? 'h-4' : ''}`}>
        <BrandMark brandId={item.brandId} size={large ? 22 : 16} />
        {item.time && (
          <span
            className={`font-mono text-ink-4 tabular-nums ${large ? 'w-11 text-[12px]' : 'text-[10.5px]'}`}
          >
            {item.time}
          </span>
        )}
        <KindMark item={item} />
      </span>
      <span
        className={`min-w-0 ${wrap ? 'line-clamp-2 leading-[16px] break-words' : 'truncate'} ${item.kind === 'idea' ? 'text-ink-4' : ''}`}
      >
        {item.title}
      </span>
      {brandName && (
        <span className="ml-auto shrink-0 pl-2 text-[12.5px] text-ink-4">{brandName}</span>
      )}
    </>
  )
  const cls = `flex w-full min-w-0 rounded-[6px] text-left ${large ? 'h-11 items-center gap-2.5 px-2 text-[14px]' : `gap-1.5 px-1 text-[11.5px] ${wrap ? 'items-start py-1' : 'h-6 items-center leading-none'}`}`
  return item.open ? (
    <button
      type="button"
      onClick={item.open}
      title={item.title}
      className={`${cls} transition-colors hover:bg-surface`}
    >
      {inner}
    </button>
  ) : (
    <span title={item.title} className={cls}>
      {inner}
    </span>
  )
}

/**
 * An event on All brands' grid, as the one-brand calendar draws it: a white chip on one line, led
 * by its mark (the brand's logo for the team's own event, Mission's M, Google's G). The hover
 * names its source and its brand.
 */
function EventLine({ item }: { item: Item }) {
  const cls =
    'mb-1 flex h-[22px] w-full min-w-0 items-center gap-1.5 rounded-[5px] bg-page px-1.5 text-left text-[11.5px] leading-none font-medium text-ink shadow-[inset_0_0_0_1px_var(--line-strong)]'
  const inner = (
    <>
      <SourceMark source={item.source ?? null} brandId={item.brandId} size={12} />
      {item.time && (
        <span className="shrink-0 font-mono text-[10px] font-normal text-ink-4 tabular-nums">
          {item.time}
        </span>
      )}
      <span className="min-w-0 truncate">{item.title}</span>
    </>
  )
  return item.open ? (
    <button
      type="button"
      onClick={item.open}
      title={item.hover}
      className={`${cls} transition-[filter] hover:brightness-95`}
    >
      {inner}
    </button>
  ) : (
    <span title={item.hover} className={cls}>
      {inner}
    </span>
  )
}

function SharedEvents({ events, className = '' }: { events: CalendarEvent[]; className?: string }) {
  if (events.length === 0) return null
  return (
    <span className={`flex min-w-0 flex-col gap-0.5 ${className}`}>
      {events.map((e) => (
        <span
          key={`${e.layer}-${e.text}`}
          title={e.text}
          className="truncate rounded-[4px] px-1.5 py-[3px] text-[10.5px] leading-none font-medium"
          style={{ background: `var(--layer-${e.layer})`, color: `var(--layer-${e.layer}-ink)` }}
        >
          {e.text}
        </span>
      ))}
    </span>
  )
}

function DayNumber({ day }: { day: Day }) {
  return (
    <span
      className={`flex size-[22px] items-center justify-center rounded-full text-[12px] font-medium tabular-nums ${day.today ? 'bg-ink text-page' : day.past ? 'text-ink-4' : 'text-ink-2'}`}
    >
      {dayNumber(day.date)}
    </span>
  )
}

/** The month or the week as a grid of days, each day its items as lines. */
function Grid({
  rows,
  view,
  items,
  shared,
  onOpenDay,
}: {
  rows: Day[][]
  view: CalendarMode
  items: Map<string, Item[]>
  shared: Map<string, CalendarEvent[]>
  onOpenDay: (date: string) => void
}) {
  // A month's day shows four lines; the rest is a count that opens the day.
  const most = view === 'month' ? 4 : Infinity
  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[760px] flex-col">
        <div className={`${GRID} pb-2`}>
          {DAY_NAMES.map((d) => (
            <span key={d} className="px-2.5 font-mono text-[10px] tracking-[0.08em] text-ink-5">
              {d}
            </span>
          ))}
        </div>
        <div className="border-b border-(--cal-line)">
          {rows.map((week) => (
            <div key={week[0]!.date} className={`${GRID} border-t border-(--cal-line)`}>
              {week.map((day, i) => {
                const list = items.get(day.date) ?? []
                const more = list.length - most
                return (
                  <div
                    key={day.date}
                    role="group"
                    aria-label={dayWords(day.date)}
                    className={`flex min-w-0 flex-col gap-1.5 px-1.5 pt-2.5 pb-4 ${i === 0 ? '' : 'border-l border-(--cal-line)'} ${view === 'month' ? 'min-h-[148px]' : WEEK_DAY_MIN} ${day.outside ? 'opacity-30' : ''}`}
                  >
                    <button
                      type="button"
                      disabled={day.outside}
                      onClick={() => onOpenDay(day.date)}
                      aria-label={`Open ${dayWords(day.date)}`}
                      className={`self-start rounded-full px-1 ${day.past ? 'opacity-60' : ''}`}
                    >
                      <DayNumber day={day} />
                    </button>
                    {!day.outside && (
                      <>
                        <SharedEvents events={shared.get(day.date) ?? []} />
                        <div className={`flex min-w-0 flex-col ${day.past ? 'opacity-60' : ''}`}>
                          {list.slice(0, most).map((item) => (
                            <ItemLine
                              key={`${item.brandId}-${item.key}`}
                              item={item}
                              wrap={view === 'week'}
                            />
                          ))}
                          {more > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenDay(day.date)}
                              className="h-6 self-start rounded-[6px] px-1 text-[11px] text-ink-4 transition-colors hover:text-ink"
                            >
                              {more} more
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/** The day view: the day's items as one list, each with its time, its brand and its name. */
function DayList({
  day,
  items,
  shared,
}: {
  day: Day | undefined
  items: Map<string, Item[]>
  shared: Map<string, CalendarEvent[]>
}) {
  const { brands } = useBrand()
  const nameOf = (id: string) => brands.find((b) => b.id === id)?.name ?? ''
  const list = day ? (items.get(day.date) ?? []) : []
  const events = day ? (shared.get(day.date) ?? []) : []
  if (list.length === 0 && events.length === 0) {
    return <p className="py-16 text-center text-[13px] text-ink-4">Nothing on the calendar.</p>
  }
  return (
    <section
      aria-label={day ? dayWords(day.date) : undefined}
      className={`mx-auto flex max-w-[760px] flex-col gap-1 border-t border-(--cal-line) pt-4 ${day?.past ? 'opacity-60' : ''}`}
    >
      {/* Each event as wide as its name: a day's list has no columns for a bar to span. */}
      <SharedEvents
        events={events}
        className="max-w-[min(320px,100%)] items-start self-start pb-1 [&>*]:max-w-full"
      />
      {list.map((item) => (
        <ItemLine
          key={`${item.brandId}-${item.key}`}
          item={item}
          brandName={nameOf(item.brandId)}
          large
        />
      ))}
    </section>
  )
}
