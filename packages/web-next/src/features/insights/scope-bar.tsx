'use client'

import * as React from 'react'
import { flushSync } from 'react-dom'

import { ChevronIcon, CloseIcon } from '@/components/icons'
import { todayDate } from '@/lib/dates'

import type { InsightsView } from './address'
import { radioKeys } from './parts'
import {
  STEPS,
  asPeriod,
  oldest,
  shift,
  spanName,
  switchTo,
  versusName,
  versusSpan,
  type Span,
} from './periods'
import { DatesButton } from './range-picker'

/**
 * What the page is about, in one place: the period, and the dates it is compared with. Each opens
 * the same calendar.
 */
export function ScopeBar({
  view,
  period,
  first,
  go,
}: {
  view: InsightsView
  period: Span
  /** The first day anything is known for: no older day can be chosen. */
  first?: string
  go: (next: Partial<InsightsView>) => void
}) {
  const today = todayDate()
  const floor = oldest(today)
  const min = first && first > floor && first <= today ? first : floor
  const { by, versus } = view
  const stop = React.useRef<HTMLButtonElement>(null)
  const again = React.useRef<HTMLButtonElement>(null)
  /** Moves to the period that holds a day; the latest one is the address's default. */
  const to = (s: Span) =>
    by === 'custom'
      ? go({ span: s })
      : go({ at: s.from <= today && s.to >= today ? undefined : s.from })
  const older = shift(by, period, -1)
  const newer = shift(by, period, 1)
  const arrow =
    'flex size-9 shrink-0 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface hover:text-ink disabled:opacity-25 disabled:hover:bg-transparent'
  return (
    <div className="flex items-center justify-between rounded-[18px] border border-line bg-page p-2">
      <div className="flex items-center gap-x-5">
        <div className="flex min-w-0 items-center justify-between">
          <button
            type="button"
            aria-label="Earlier"
            disabled={older.to < min}
            onClick={() => to(older)}
            className={arrow}
          >
            <span className="rotate-90">
              <ChevronIcon size={13} />
            </span>
          </button>
          <DatesButton
            label="Period"
            text={spanName(period, today)}
            span={period}
            min={min}
            today={today}
            onPick={(s) => go(asPeriod(s, today))}
            className="h-9 rounded-full px-2 text-[14.5px] hover:bg-surface min-w-[132px] justify-center"
          />
          <button
            type="button"
            aria-label="Later"
            disabled={newer.from > today}
            onClick={() => to(newer)}
            className={arrow}
          >
            <span className="-rotate-90">
              <ChevronIcon size={13} />
            </span>
          </button>
        </div>
        <div role="radiogroup" aria-label="Show a" className="flex rounded-full bg-surface p-[3px]">
          {STEPS.map((s, i) => {
            const chosen = by === s.value
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={chosen}
                tabIndex={chosen || (by === 'custom' && i === 0) ? 0 : -1}
                onKeyDown={radioKeys}
                onClick={() => go(switchTo(s.value, period, today))}
                className={`h-8 rounded-full px-3 text-[12.5px] font-medium transition-colors ${chosen ? 'bg-page text-ink shadow-soft' : 'text-ink-3 hover:text-ink'}`}
              >
                {s.label}
              </button>
            )
          })}
        </div>
      </div>
      {versus === 'none' ? (
        <button
          ref={again}
          type="button"
          onClick={() => {
            flushSync(() => go({ versus: 'year' }))
            stop.current?.focus()
          }}
          className="h-9 rounded-full px-3.5 text-[13.5px] font-medium text-ink-3 transition-colors hover:bg-surface hover:text-ink"
        >
          Compare with an average
        </button>
      ) : (
        <div className="flex min-w-0 items-center justify-between gap-2 pl-3">
          <span className="text-[13.5px] whitespace-nowrap text-ink-3">
            <span className="max-lg:hidden">Compared with the average of</span>
            <span className="lg:hidden">Average of</span>
          </span>
          <DatesButton
            label="Compared with the average of"
            text={versusName(versus, today)}
            span={versusSpan(versus, period, today)}
            min={min}
            today={today}
            onReset={versus === 'year' ? undefined : () => go({ versus: 'year' })}
            onPick={(s) => go({ versus: s })}
            className="h-9 rounded-full px-3 text-[13.5px] bg-surface hover:bg-track"
          />
          <button
            type="button"
            ref={stop}
            aria-label="Stop comparing"
            title="Stop comparing"
            onClick={() => {
              flushSync(() => go({ versus: 'none' }))
              again.current?.focus()
            }}
            className="-ml-1 flex size-9 shrink-0 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink"
          >
            <CloseIcon size={10} />
          </button>
        </div>
      )}
    </div>
  )
}
