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
import { setCalendarPlace, type CalendarMode } from './calendar-view'
import { monthView } from './month'
import { useBrand } from './posts-store'
import { openTeamEvent, useAllTeamEvents, withTeamEvents } from './team-events'

/**
 * Every brand on one calendar: each item carries its brand's logo, and a row of the brands above
 * filters them. The stage filter and the layers apply as on one brand's calendar. City events
 * and holidays are the same for every brand, so they show once, with no brand.
 *
 * Three layouts, behind `?look=`: a grid of days (a), a list by day (b) and a row per brand (c).
 */
export type Look = 'a' | 'b' | 'c'

/** The look the page opens on without a `?look=`. */
export const DEFAULT_LOOK: Look = 'a'

function lookOf(search: string): Look {
  const v = new URLSearchParams(search).get('look')
  return v === 'a' || v === 'b' || v === 'c' ? v : DEFAULT_LOOK
}

/** The look the address asks for. Read in the browser, so the page needs no Suspense. */
export function useLook(): Look {
  return React.useSyncExternalStore(
    (l) => {
      window.addEventListener('popstate', l)
      return () => window.removeEventListener('popstate', l)
    },
    () => lookOf(window.location.search),
    () => DEFAULT_LOOK,
  )
}

export interface Item {
  key: string
  brandId: string
  kind: 'post' | 'idea' | 'shoot' | 'event'
  /** "18:00"; none for an all-day event or an idea. */
  time?: string
  title: string
  /** The post's stage, or `idea`, for its mark. */
  stage?: StageKey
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
function useBrandWeeks(brands: Brand[], dates: string[]): Record<string, Week[]> {
  const { weeksOf } = useBrand()
  const shoots = useAllShoots()
  const team = useAllTeamEvents()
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
          return [
            b.id,
            withTeamEvents(withShoots([...own, ...drawn], shoots[b.id] ?? []), team[b.id] ?? []),
          ]
        }),
      ),
    // weeksOf changes with every brand's weeks.
    [brands, weeksOf, shoots, team, dates],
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
 * Each brand's items on each date shown, and the city's events by date: what every look draws.
 * Items keep their brand's order, then come by time; all-day events first.
 */
function useItems(dates: string[], stages: StageFilter, layers: Record<LayerKey, boolean>) {
  const router = useRouter()
  const { brands, byId, setBrandId } = useBrand()
  const shoots = useAllShoots()
  const team = useAllTeamEvents()
  const weeks = useBrandWeeks(brands, dates)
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
        for (const [n, e] of here.events.entries()) {
          if (!layers[e.layer] || (e.layer !== 'ours' && e.layer !== 'shoot')) continue
          if (e.shootId) {
            const s = (shoots[b.id] ?? []).find((x) => x.id === e.shootId)
            list.push({
              key: `shoot-${e.shootId}`,
              brandId: b.id,
              kind: 'shoot',
              time: s?.start,
              title: `Shoot · ${s?.title ?? e.text}`,
              open: open(b.id, `/shoot/${e.shootId}`),
            })
          } else {
            const teamId = e.teamId
            const own = teamId ? (team[b.id] ?? []).find((x) => x.id === teamId) : undefined
            list.push({
              key: `event-${teamId ?? e.eventId ?? `${n}-${e.text}`}`,
              brandId: b.id,
              kind: 'event',
              // The team's event sorts by its start, which then leads the line, not its name.
              ...(own?.start && { time: own.start }),
              title: own ? own.name : e.text,
              ...(teamId && { open: () => openTeamEvent({ brandId: b.id, id: teamId }) }),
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
  }, [brands, weeks, dates, stages, layers, byId, shoots, team, router, setBrandId])
}

const DAY_NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const GRID = 'grid grid-cols-[repeat(7,minmax(0,1fr))]'
const dayWords = (date: string) =>
  `${WEEKDAY[weekdayOf(date)]} ${dayNumber(date)} ${MONTH_SHORT[monthOf(date).month]}`

export function AllBrands({
  look,
  view,
  rows,
  stages,
  layers,
  hidden,
  onOpenDay,
}: {
  look: Look
  view: CalendarMode
  /** The weeks shown: a month's rows, one week, or the week of the day shown. */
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
  const items = React.useMemo(() => {
    const keep = new Set<string>(shown.map((b) => b.id))
    return new Map([...all].map(([d, list]) => [d, list.filter((i) => keep.has(i.brandId))]))
  }, [all, shown])

  return (
    <div className="mx-auto w-full max-w-[1440px] px-10 pb-24">
      <BrandFilter hidden={hidden} />
      {look === 'c' ? (
        <Lanes
          brands={shown}
          days={days}
          view={view}
          items={items}
          shared={shared}
          onOpenDay={onOpenDay}
        />
      ) : look === 'b' || view === 'day' ? (
        <Agenda days={days} items={items} shared={shared} view={view} />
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
    <div role="group" aria-label="Brands" className="-ml-1 flex flex-wrap gap-1.5 pb-5">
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
            className={`flex h-8 items-center gap-2 rounded-full pr-3 pl-1 text-[13px] transition-[background-color,color,opacity] ${on ? 'bg-surface text-ink hover:bg-paper' : 'text-ink-4 opacity-60 hover:opacity-100'}`}
          >
            <span className={on ? '' : 'grayscale'}>
              <BrandMark brandId={b.id} size={22} />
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
  bare = false,
}: {
  item: Item
  brandName?: string
  /** In the brand's own row: no logo. */
  bare?: boolean
}) {
  const inner = (
    <>
      {!bare && <BrandMark brandId={item.brandId} size={16} />}
      {item.time && (
        <span className="shrink-0 font-mono text-[10.5px] text-ink-4 tabular-nums">
          {item.time}
        </span>
      )}
      <KindMark item={item} />
      <span className={`truncate ${item.kind === 'idea' ? 'text-ink-4' : ''}`}>{item.title}</span>
      {brandName && <span className="ml-auto shrink-0 pl-2 text-ink-5">{brandName}</span>}
    </>
  )
  const cls =
    'flex h-6 w-full min-w-0 items-center gap-1.5 rounded-[6px] px-1 text-left text-[11.5px] leading-none'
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

/** Look A: the month or the week as a grid of days, each day its items as lines. */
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
                    className={`flex min-w-0 flex-col gap-1.5 px-1.5 pt-2.5 pb-4 ${i === 0 ? '' : 'border-l border-(--cal-line)'} ${view === 'month' ? 'min-h-[148px]' : 'min-h-[420px]'} ${day.outside ? 'opacity-30' : ''}`}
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
                            <ItemLine key={`${item.brandId}-${item.key}`} item={item} />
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

/** Look B: a list by day, each item a row with its time, its brand and its name. */
function Agenda({
  days,
  items,
  shared,
  view,
}: {
  days: Day[]
  items: Map<string, Item[]>
  shared: Map<string, CalendarEvent[]>
  view: CalendarMode
}) {
  const { brands } = useBrand()
  const nameOf = (id: string) => brands.find((b) => b.id === id)?.name ?? ''
  // A month lists its busy days only; a week and a day list every day.
  const listed =
    view === 'month'
      ? days.filter((d) => (items.get(d.date)?.length ?? 0) + (shared.get(d.date)?.length ?? 0))
      : days
  if (listed.length === 0) {
    return <p className="py-16 text-center text-[13px] text-ink-4">Nothing on the calendar.</p>
  }
  return (
    <div className="mx-auto flex max-w-[960px] flex-col">
      {listed.map((day) => {
        const list = items.get(day.date) ?? []
        return (
          <section
            key={day.date}
            aria-label={dayWords(day.date)}
            className={`grid grid-cols-[120px_minmax(0,1fr)] gap-x-6 border-t border-(--cal-line) py-3.5 ${day.past ? 'opacity-60' : ''}`}
          >
            <div className="flex items-center gap-2 self-start pt-0.5">
              <DayNumber day={day} />
              <span className="text-[12.5px] text-ink-3">{WEEKDAY[weekdayOf(day.date)]}</span>
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <SharedEvents events={shared.get(day.date) ?? []} className="max-w-[320px]" />
              {list.length === 0 ? (
                <span className="flex h-6 items-center text-[12px] text-ink-5">Nothing yet</span>
              ) : (
                list.map((item) => (
                  <ItemLine
                    key={`${item.brandId}-${item.key}`}
                    item={item}
                    brandName={nameOf(item.brandId)}
                  />
                ))
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/**
 * Look C: one row per brand. A week or a day shows each brand's items under each day; a month
 * shows a dot per item, so the busy days and brands stand out at a glance.
 */
function Lanes({
  brands,
  days,
  view,
  items,
  shared,
  onOpenDay,
}: {
  brands: Brand[]
  days: Day[]
  view: CalendarMode
  items: Map<string, Item[]>
  shared: Map<string, CalendarEvent[]>
  onOpenDay: (date: string) => void
}) {
  const month = view === 'month'
  const cols = `160px repeat(${days.length}, minmax(0, 1fr))`
  const sharedAny = days.some((d) => (shared.get(d.date)?.length ?? 0) > 0)
  return (
    <div className="overflow-x-auto">
      <div className={`flex flex-col ${month ? 'min-w-[1100px]' : 'min-w-[760px]'}`}>
        <div
          className={`grid pb-2 ${view === 'day' ? 'hidden' : ''}`}
          style={{ gridTemplateColumns: cols }}
        >
          <span />
          {days.map((d) => (
            <button
              key={d.date}
              type="button"
              onClick={() => onOpenDay(d.date)}
              aria-label={`Open ${dayWords(d.date)}`}
              className={`flex items-center gap-1.5 ${month ? 'flex-col justify-center gap-0.5' : 'px-2'}`}
            >
              {month ? (
                <span className="font-mono text-[9px] text-ink-5">
                  {DAY_NAMES[weekdayOf(d.date)]![0]}
                </span>
              ) : (
                <span className="font-mono text-[10px] tracking-[0.08em] text-ink-5">
                  {DAY_NAMES[weekdayOf(d.date)]}
                </span>
              )}
              <DayNumber day={d} />
            </button>
          ))}
        </div>
        {sharedAny && !month && (
          <div
            className="grid border-t border-(--cal-line) py-1.5"
            style={{ gridTemplateColumns: cols }}
          >
            <span />
            {days.map((d) => (
              <div key={d.date} className="min-w-0 px-1">
                <SharedEvents events={shared.get(d.date) ?? []} />
              </div>
            ))}
          </div>
        )}
        <div className="border-b border-(--cal-line)">
          {brands.map((b) => (
            <div
              key={b.id}
              className="grid border-t border-(--cal-line)"
              style={{ gridTemplateColumns: cols }}
            >
              <div className="flex min-w-0 items-start gap-2 py-3 pr-3">
                <BrandMark brandId={b.id} size={22} />
                <span className="truncate pt-0.5 text-[13px] font-medium">{b.name}</span>
              </div>
              {days.map((d) => {
                const list = (items.get(d.date) ?? []).filter((i) => i.brandId === b.id)
                return month ? (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => onOpenDay(d.date)}
                    aria-label={`${b.name}, ${dayWords(d.date)}: ${list.length} on the calendar`}
                    title={list.map((i) => i.title).join('\n')}
                    className={`flex min-h-[52px] flex-wrap content-center justify-center gap-[3px] border-l border-(--cal-line) px-0.5 transition-colors hover:bg-(--cal-hover) ${d.past ? 'opacity-50' : ''} ${d.today ? 'bg-surface' : ''}`}
                  >
                    {list.slice(0, 6).map((i) => (
                      <KindMark key={i.key} item={i} />
                    ))}
                  </button>
                ) : (
                  <div
                    key={d.date}
                    className={`flex min-h-[64px] min-w-0 flex-col border-l border-(--cal-line) px-1 py-2 ${d.past ? 'opacity-60' : ''}`}
                  >
                    {list.map((item) => (
                      <ItemLine key={item.key} item={item} bare />
                    ))}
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
