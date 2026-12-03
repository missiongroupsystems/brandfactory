'use client'

import * as React from 'react'

import { CheckIcon } from '@/components/icons'

/**
 * The reply flow's one motion: Post reply or Send confirms (the button becomes a check), holds so
 * the person sees it is done, then the row folds away while the card cross-fades to the next
 * item. One curve for every part of it.
 */
export const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
/** The button's change to "Posted" or "Sent". */
export const CONFIRM_MS = 300
/** The check rests, so the person sees the reply went. */
export const HOLD_MS = 700
/** The row folds away and the next item comes in. */
export const OUT_MS = 350

/** The person asked for less motion: nothing moves, and the check still shows a moment. */
export const calm = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

/**
 * A box whose content changes height (a reply that becomes the posted reply, a card that changes
 * to the next item): while `active`, the box eases from its old height to its new one instead of
 * a jump. Off, the box follows its content at once, so typing never waits on it. It measures
 * after each render, before the paint, so no frame shows the new height first.
 */
export function HeightTween({
  active,
  className,
  children,
}: {
  active: boolean
  className?: string
  children: React.ReactNode
}) {
  const outer = React.useRef<HTMLDivElement>(null)
  const inner = React.useRef<HTMLDivElement>(null)
  const last = React.useRef<number | null>(null)
  const run = React.useRef<Animation | null>(null)
  // After each render and before the paint: a new height eases from the one on screen.
  React.useLayoutEffect(() => {
    const box = outer.current
    const content = inner.current
    if (!box || !content) return
    const next = content.getBoundingClientRect().height
    const from = run.current ? box.getBoundingClientRect().height : last.current
    last.current = next
    if (from === null || !active || calm() || Math.abs(next - from) < 1 || !box.animate) return
    run.current?.cancel()
    box.style.overflow = 'hidden'
    const a = box.animate([{ height: `${from}px` }, { height: `${next}px` }], {
      duration: OUT_MS,
      easing: EASE,
    })
    run.current = a
    a.onfinish = a.oncancel = () => {
      if (run.current === a) run.current = null
      box.style.overflow = ''
    }
  })
  React.useEffect(() => () => run.current?.cancel(), [])
  return (
    <div ref={outer} className={className}>
      <div ref={inner}>{children}</div>
    </div>
  )
}

/**
 * The reply's button: its words, then a check with `doneLabel` once the reply went. Both labels
 * share one cell, so the button keeps its width; the words lift out as the check rises in, and
 * the ink eases to green.
 */
export function DoneButton({
  done,
  doneLabel,
  children,
  className = '',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { done: boolean; doneLabel: string }) {
  const label = `col-start-1 row-start-1 flex items-center justify-center gap-1.5 transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.2,0,0,1)]`
  return (
    <button
      type="button"
      {...rest}
      disabled={done || rest.disabled}
      className={`bb-press grid h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium text-page transition-[background-color,opacity] duration-300 ease-[cubic-bezier(0.2,0,0,1)] ${done ? 'bg-live' : 'bg-ink disabled:opacity-40'} ${className}`}
    >
      <span
        aria-hidden={done || undefined}
        className={`${label} ${done ? '-translate-y-1.5 opacity-0' : ''}`}
      >
        {children}
      </span>
      <span
        aria-hidden={!done || undefined}
        className={`${label} ${done ? '' : 'translate-y-1.5 opacity-0'}`}
      >
        <CheckIcon size={12} strokeWidth={2.2} />
        {doneLabel}
      </span>
    </button>
  )
}
