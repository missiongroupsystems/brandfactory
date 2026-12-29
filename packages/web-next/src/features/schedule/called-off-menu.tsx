'use client'

import * as React from 'react'

import { CloseIcon } from '@/components/icons'
import type { BrandId } from '@/data/brands'
import { dayLabel } from '@/features/ideate/calendar-slot'
import { problemLine } from '@/features/shoot/problem-words'
import {
  dismissProblem,
  useLaunchpadLinked,
  useLaunchpadProblems,
  useShoots,
} from '@/features/shoot/shoots-store'

/**
 * Shoots deleted here that Launchpad could not call off for everyone: their page is gone, so the
 * calendar says it, as a quiet line beside the title, as "2 failed" does for posts. Nothing while
 * none. It opens a short list, each shoot by the title and day it had, and a row's × puts it away
 * once the person has told the people themselves. Launchpad tells it only after a short while of
 * trying, so a cancellation that goes through on its second try never shows.
 */
export function CalledOffPill({
  brandId,
  compact = false,
}: {
  brandId: BrandId
  /** The phone's bar: the dot and the count, and the list across the screen under it. */
  compact?: boolean
}) {
  // A shoot still here says it on its own page (nobody is invited any more); and with no Launchpad reading the brand,
  // nothing would ever clear the line, so it is not drawn.
  const here = new Set(useShoots(brandId).map((s) => s.id))
  const linked = useLaunchpadLinked(brandId)
  // Soonest first: the shoot nearest its day is the one whose people most need a word.
  const stuck = useLaunchpadProblems(brandId)
    .filter((p) => linked && p.problem === 'cancel_stuck' && !here.has(p.shootId))
    .sort((a, b) => (a.day ?? '9999').localeCompare(b.day ?? '9999'))
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLSpanElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const none = stuck.length === 0
  if (none && open) setOpen(false)
  // On the phone the list hangs from the bar across the screen, wherever in the bar the dot sits.
  const [top, setTop] = React.useState(0)
  React.useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    // The phone's list is fixed where the bar was when it opened, so a scroll of the page would leave
    // it floating over the calendar with its count gone. It closes instead; its own list still scrolls.
    const scrolled = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    document.addEventListener('scroll', scrolled, true)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
      document.removeEventListener('scroll', scrolled, true)
    }
  }, [open])

  if (none) return null
  const count = stuck.length
  return (
    <span ref={root} className="relative flex">
      <button
        ref={button}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Deleted shoots Launchpad could not call off for everyone"
        aria-label={
          compact
            ? `${stuck.length} ${stuck.length === 1 ? 'shoot' : 'shoots'} not called off`
            : undefined
        }
        onClick={() => {
          setTop(button.current?.getBoundingClientRect().bottom ?? 0)
          setOpen((o) => !o)
        }}
        className={`bb-pop flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12.5px] font-medium whitespace-nowrap text-fail-ink transition-colors hover:bg-(--fail-soft) ${open ? 'bg-(--fail-soft)' : ''}`}
      >
        <span className="bb-beacon size-1.5 rounded-full bg-fail" />
        {compact ? count : `${count} ${count === 1 ? 'shoot' : 'shoots'} not called off`}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Shoots not called off"
          style={compact ? { top: top + 8 } : undefined}
          className={`bb-menu overflow-hidden rounded-[14px] bg-page p-1.5 shadow-pop ring-1 ring-(--cal-line) ${compact ? 'fixed inset-x-4 z-50' : 'absolute top-[calc(100%+6px)] left-0 z-30 w-[300px]'}`}
        >
          <p className="px-2.5 pt-1.5 pb-2 text-[12.5px] leading-[1.45] text-ink-3">
            {problemLine({ problem: 'cancel_stuck', who: null })}.
          </p>
          <ul className="flex max-h-[280px] flex-col overflow-y-auto">
            {stuck.map((p) => (
              <li
                key={p.shootId}
                className="group flex items-center gap-3 rounded-[10px] py-1.5 pr-1.5 pl-2.5 transition-colors hover:bg-surface"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13.5px] font-medium">{p.title ?? 'Shoot'}</span>
                  {p.day && (
                    <span className="truncate text-[12.5px] text-ink-3 tabular-nums">
                      {dayLabel(p.day)}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  aria-label={`Put away ${p.title ?? 'this shoot'}`}
                  title="Put away"
                  onClick={() => dismissProblem(brandId, p.shootId)}
                  className="relative grid size-6 shrink-0 place-items-center rounded-full after:absolute after:-inset-2.5 after:content-[''] text-ink-4 opacity-0 transition-[opacity,background-color,color] duration-[180ms] group-hover:opacity-100 hover:bg-tile hover:text-ink-2 focus-visible:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
                >
                  <CloseIcon size={9} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </span>
  )
}
