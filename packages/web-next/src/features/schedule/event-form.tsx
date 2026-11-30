'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { CloseIcon } from '@/components/icons'
import { Sheet } from '@/components/sheet'
import { usePhone } from '@/components/use-phone'
import { DayPicker } from '@/features/ideate/day-picker'
import { addDays, todayDate } from '@/lib/dates'

import { useCalendarPlace } from './calendar-view'
import { useBrand } from './posts-store'
import {
  addTeamEvent,
  dropTeamEvent,
  editTeamEvent,
  openTeamEvent,
  useEditing,
  useTeamEvents,
  type TeamEventFields,
} from './team-events'

const SELECT =
  'h-8 cursor-pointer appearance-none rounded-full bg-surface px-3 text-[12.5px] font-medium tabular-nums outline-none transition-colors hover:bg-paper focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-10 max-md:px-4 max-md:text-[16px]'
const INPUT =
  'h-9 w-full rounded-full bg-surface px-3.5 text-[13px] outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-11 max-md:text-[16px]'
/** The times an event starts or ends at: every half hour of the day. */
const TIMES = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
)
/** An hour after a time, "HH:MM", at most 23:59: on any minute, not only the half hours. */
function hourAfter(t: string): string {
  const [h, m] = t.split(':').map(Number) as [number, number]
  const at = Math.min(h * 60 + m + 60, 23 * 60 + 59)
  return `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`
}

/**
 * The editor of the team's own events, mounted once on the calendar: "+ New" opens it empty, an
 * event of the team's opens it filled. A dialog on a wide screen, a sheet on a phone.
 */
export function EventEditor() {
  const editing = useEditing()
  const phone = usePhone()
  const events = useTeamEvents(editing?.brandId ?? '')
  if (!editing) return null
  const event = editing.id ? events.find((e) => e.id === editing.id) : undefined
  // An event removed meanwhile (another person, a reload): nothing to edit.
  if (editing.id && !event) return null
  const close = () => openTeamEvent(null)
  const title = event ? 'Edit event' : 'New event'
  const form = (
    <EventForm
      key={event?.id ?? 'new'}
      brandId={editing.brandId}
      initial={
        event ?? {
          name: '',
          day: editing.date ?? todayDate(),
          lastDay: editing.date ?? todayDate(),
          start: null,
          end: null,
        }
      }
      editing={Boolean(event)}
      onSave={(fields) => {
        if (event) editTeamEvent(editing.brandId, event.id, fields)
        else addTeamEvent(editing.brandId, fields)
        close()
      }}
      onDelete={
        event
          ? () => {
              dropTeamEvent(editing.brandId, event.id)
              close()
            }
          : undefined
      }
    />
  )
  if (phone) {
    return (
      <Sheet title={title} onClose={close}>
        {form}
      </Sheet>
    )
  }
  return (
    <Dialog title={title} onClose={close} returnTo={editing.returnTo}>
      {form}
    </Dialog>
  )
}

/** A small dialog in the middle of the screen. Escape or a press outside closes it. */
export function Dialog({
  title,
  onClose,
  returnTo,
  children,
}: {
  title: string
  onClose: () => void
  /**
   * What takes the focus back on close, when what opened it (a menu's row) is gone: the menu's
   * button, as a ref, or an element.
   */
  returnTo?: React.RefObject<HTMLElement | null> | HTMLElement | null
  children: React.ReactNode
}) {
  const close = React.useEffectEvent(onClose)
  const box = React.useRef<HTMLDivElement>(null)
  const shut = React.useRef<HTMLButtonElement>(null)
  const giveBack = React.useRef(returnTo)
  React.useEffect(() => {
    // The page under it does not scroll while it is open.
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    const given = giveBack.current
    const back = (given && 'current' in given ? given.current : given) ?? opener
    // The focus goes into the dialog, unless what it holds took it already (a name field).
    if (!box.current?.contains(document.activeElement)) shut.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      if (back?.isConnected) back.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[16vh]">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="bb-fade absolute inset-0 bg-ink/20"
      />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bb-menu relative flex w-[400px] flex-col gap-4 rounded-[16px] bg-page p-5 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)]"
      >
        <div className="flex items-center justify-between">
          <span className="text-[14px] font-medium">{title}</span>
          <button
            ref={shut}
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mr-2 flex size-8 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon size={11} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** The event's name, its days and its hours; Add or Save, and Delete for one that exists. */
export function EventForm({
  brandId,
  initial,
  editing,
  onSave,
  onDelete,
}: {
  brandId: string
  initial: TeamEventFields
  editing: boolean
  onSave: (fields: TeamEventFields) => void
  onDelete?: () => void
}) {
  const { brand, brands } = useBrand()
  const [draft, setDraft] = React.useState<TeamEventFields>(initial)
  const [several, setSeveral] = React.useState(initial.lastDay !== initial.day)
  const name = React.useRef<HTMLInputElement>(null)
  React.useEffect(() => {
    if (!editing) name.current?.focus({ preventScroll: true })
  }, [editing])
  const ready = draft.name.trim() !== ''
  const edit = (fields: Partial<TeamEventFields>) => setDraft((d) => ({ ...d, ...fields }))
  const free = () => ({})
  // In the all-brands view, or for another brand's event, the form says whose.
  const all = useCalendarPlace().all
  const other = all || brandId !== brand.id ? brands.find((b) => b.id === brandId) : undefined
  /**
   * The hours as one day allows them: an end at or before the start, which a longer event may
   * have, becomes an hour after the start once the event is one day.
   */
  const fit = (d: TeamEventFields): TeamEventFields =>
    d.lastDay === d.day && d.start && d.end && d.end <= d.start
      ? { ...d, end: hourAfter(d.start) }
      : d
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        const lastDay = several && draft.lastDay > draft.day ? draft.lastDay : draft.day
        onSave(fit({ ...draft, name: draft.name.trim(), lastDay }))
      }}
      className="flex flex-col gap-4"
    >
      <input
        ref={name}
        value={draft.name}
        onChange={(e) => edit({ name: e.target.value })}
        aria-label="Name"
        placeholder="Wine night"
        maxLength={300}
        className={INPUT}
      />
      <div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-x-3 gap-y-3 text-[13px]">
        {other && (
          <>
            <span className="text-ink-4">Brand</span>
            <span>{other.name}</span>
          </>
        )}
        <span className="text-ink-4">{several ? 'From' : 'Day'}</span>
        <span className="flex items-center gap-2">
          <DayPicker
            label="Day"
            value={draft.day}
            onChange={(day) =>
              setDraft((d) =>
                fit({
                  ...d,
                  day,
                  // Within the year after the new first day, as the server takes it.
                  lastDay:
                    d.lastDay < day
                      ? day
                      : d.lastDay > addDays(day, 366)
                        ? addDays(day, 366)
                        : d.lastDay,
                }),
              )
            }
            infoOf={free}
          />
          {!several && (
            <button
              type="button"
              onClick={() => {
                setSeveral(true)
                edit({ lastDay: addDays(draft.day, 1) })
              }}
              className="text-[12.5px] text-ink-4 transition-colors hover:text-ink"
            >
              Add end day
            </button>
          )}
        </span>
        {several && (
          <>
            <span className="text-ink-4">To</span>
            <span className="flex items-center gap-2">
              <DayPicker
                label="Last day"
                value={draft.lastDay}
                onChange={(lastDay) => setDraft((d) => fit({ ...d, lastDay }))}
                // The server takes an event of a year at most.
                infoOf={(d) => ({
                  disabled: d.date < draft.day || d.date > addDays(draft.day, 366),
                })}
              />
              <button
                type="button"
                aria-label="Remove end day"
                onClick={() => {
                  setSeveral(false)
                  setDraft((d) => fit({ ...d, lastDay: d.day }))
                }}
                className="flex size-7 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
              >
                <CloseIcon size={9} />
              </button>
            </span>
          </>
        )}
        <span className="text-ink-4">Time</span>
        <span className="flex items-center gap-2">
          <select
            aria-label="Start"
            value={draft.start ?? ''}
            onChange={(e) => {
              const start = e.target.value || null
              edit({
                start,
                // An end the event has stays where the event runs over a night: it may be earlier.
                end: start
                  ? draft.end && (draft.end > start || (several && draft.lastDay > draft.day))
                    ? draft.end
                    : hourAfter(start)
                  : null,
              })
            }}
            className={SELECT}
          >
            <option value="">All day</option>
            {[...new Set([...TIMES, ...(draft.start ? [draft.start] : [])])].sort().map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {draft.start && (
            <>
              <span className="text-ink-4">to</span>
              <select
                aria-label="End"
                value={draft.end ?? ''}
                onChange={(e) => edit({ end: e.target.value || null })}
                className={SELECT}
              >
                <option value="">No end</option>
                {/* The end the event has, even off the half hours, is among the choices. */}
                {[...new Set([...TIMES, ...(draft.end ? [draft.end] : [])])]
                  .sort()
                  .filter((t) => t > draft.start! || (several && draft.lastDay > draft.day))
                  .map((t) => (
                    <option key={t}>{t}</option>
                  ))}
              </select>
            </>
          )}
        </span>
      </div>
      <div className="flex items-center justify-between pt-1">
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="-ml-1 h-9 rounded-full px-1 text-[13px] text-fail-ink transition-opacity hover:opacity-75"
          >
            Delete
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={!ready}
          className="bb-press flex h-9 items-center justify-center rounded-full bg-ink px-4 text-[13px] font-medium text-page transition-opacity hover:opacity-85 disabled:opacity-25 max-md:h-11"
        >
          {editing ? 'Save' : 'Add event'}
        </button>
      </div>
    </form>
  )
}
