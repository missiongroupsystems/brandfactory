'use client'

import * as React from 'react'

import { CheckIcon, ChevronIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { phoneNav, useMenu } from '@/components/use-menu'
import { todayDate } from '@/lib/dates'

import {
  PERIODS,
  isDay,
  spanLabel,
  type Channel,
  type Period,
  type PeriodId,
  type Span,
} from './model'
import { CHANNEL_NAME } from './parts'

/** The period: the usual ones, or two days set by hand. */
export function PeriodMenu({
  period,
  first,
  compared,
  on,
  onPick,
  children,
}: {
  period: Period
  /** The first day anything is known for. */
  first?: string | null
  /** Whether the numbers stand beside the time before. */
  compared: boolean
  /** The one channel shown, by its mark: on a phone nothing else says so. */
  on?: Channel
  onPick: (id: PeriodId, span?: Span) => void
  /** A phone's channel choice, which has no room on the page. */
  children?: React.ReactNode
}) {
  const [open, setOpen] = React.useState(false)
  const [from, setFrom] = React.useState(period.from)
  const [to, setTo] = React.useState(period.to)
  // The menu is never taller than the window has room for: it scrolls.
  const [tall, setTall] = React.useState<number>()
  const root = React.useRef<HTMLDivElement>(null)
  useMenu(
    open,
    React.useCallback(() => setOpen(false), []),
    root,
  )
  const name = PERIODS.find((p) => p.id === period.id)?.label ?? spanLabel(period)
  const right = isDay(from) && isDay(to) && from <= to
  const date =
    'h-9 min-w-0 flex-1 rounded-[8px] bg-surface px-2 text-[12.5px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-ink/20 max-md:text-[16px]'
  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Period: ${name}${on ? `, ${CHANNEL_NAME[on]} only` : ''}`}
        onClick={(e) => {
          const room = window.innerHeight - e.currentTarget.getBoundingClientRect().bottom
          setTall(Math.max(260, room - 14 - phoneNav()))
          setFrom(period.from)
          setTo(period.to)
          setOpen((o) => !o)
        }}
        className={`flex h-[38px] items-center gap-2 rounded-full border bg-page px-4 text-[13px] font-medium transition-colors hover:border-line-strong ${open ? 'border-line-strong' : 'border-line'}`}
      >
        {on && (
          <span className="md:hidden">
            <PlatformLogo platform={on} size={13} />
          </span>
        )}
        {name}
        <span className="text-ink-4">
          <ChevronIcon open={open} size={10} />
        </span>
      </button>
      {open && (
        <div
          style={{ maxHeight: tall }}
          className="bb-menu absolute top-[calc(100%+6px)] right-0 z-30 flex w-[272px] overflow-y-auto max-md:w-[min(330px,calc(100vw-32px))] origin-top-right flex-col rounded-[14px] bg-page p-1.5 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)]"
        >
          {children && (
            <div className="mb-1.5 flex shrink-0 border-b border-line pb-1.5 md:hidden">
              {children}
            </div>
          )}
          <div role="menu" aria-label="Period" className="flex flex-col">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="menuitemradio"
                aria-checked={p.id === period.id}
                onClick={() => {
                  onPick(p.id)
                  setOpen(false)
                }}
                className="flex h-9 items-center gap-2.5 rounded-[8px] px-2 text-left text-[13.5px] outline-none hover:bg-surface focus-visible:bg-surface"
              >
                <span className="flex w-3.5 justify-center">
                  {p.id === period.id && <CheckIcon size={11} />}
                </span>
                {p.label}
              </button>
            ))}
          </div>
          <form
            className="mt-1.5 flex flex-col gap-2 border-t border-line px-1 pt-3 pb-1"
            onSubmit={(e) => {
              e.preventDefault()
              if (!right) return
              onPick('custom', { from, to })
              setOpen(false)
            }}
          >
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                aria-label="From"
                value={from}
                min={first ?? undefined}
                max={to || todayDate()}
                onChange={(e) => setFrom(e.target.value)}
                className={date}
              />
              <span className="text-ink-4">–</span>
              <input
                type="date"
                aria-label="To"
                value={to}
                min={from || undefined}
                max={todayDate()}
                onChange={(e) => setTo(e.target.value)}
                className={date}
              />
            </div>
            <button
              type="submit"
              disabled={!right}
              className="h-9 rounded-full bg-ink text-[13px] font-medium text-page transition-opacity disabled:opacity-30"
            >
              Show these days
            </button>
          </form>
          {compared && (
            <p className="mt-2 border-t border-line px-2 pt-2.5 pb-1.5 text-[12px] text-ink-4">
              Compared with {spanLabel(period.before)}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
