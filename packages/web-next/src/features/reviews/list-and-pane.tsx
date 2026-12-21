'use client'

import * as React from 'react'

import { ReplyBox, ReviewHead, ReviewText, type ReviewProps } from './parts'

/** How long a single click waits, so a double or triple click that selects words opens nothing. */
export const OPEN_DELAY_MS = 250
/** A click on these is theirs, not the review's. */
const CONTROLS = 'a, button, input, textarea, select, label'

const selected = () => (window.getSelection()?.toString() ?? '') !== ''
const open = (href: string) => window.open(href, '_blank', 'noopener,noreferrer')

/**
 * The review as a pointer's shortcut to its place on Google: a single click opens it after a short
 * wait, unless a second click or a selection of its words comes first; a middle click or a click
 * with Ctrl, Cmd or Shift opens it at once, as a link would. A touch never opens it: on a phone a
 * tap selects or scrolls, and only Google's logo is the link. With no link: nothing.
 */
function useOpenOnGoogle(href: string | undefined) {
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const pointer = React.useRef('mouse')
  const clear = React.useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
  }, [])
  // Another review, or none: a click waiting for the last one opens nothing.
  React.useEffect(() => clear, [href, clear])
  if (!href) return {}
  const control = (e: React.MouseEvent) => (e.target as Element).closest(CONTROLS) !== null
  return {
    onPointerDown: (e: React.PointerEvent) => {
      pointer.current = e.pointerType || 'mouse'
    },
    onClick: (e: React.MouseEvent) => {
      if (control(e) || pointer.current === 'touch') return
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        clear()
        open(href)
        return
      }
      // A second or third click selects a word or a line: the first click's wait ends here.
      if (e.detail > 1) {
        clear()
        return
      }
      if (selected()) return
      clear()
      timer.current = setTimeout(() => {
        timer.current = null
        if (!selected()) open(href)
      }, OPEN_DELAY_MS)
    },
    onAuxClick: (e: React.MouseEvent) => {
      if (e.button !== 1 || control(e) || pointer.current === 'touch') return
      e.preventDefault()
      open(href)
    },
  }
}

/** The open review: its head (with its link to Google), its words and the reply box under them. */
export function Pane(q: ReviewProps) {
  const opens = useOpenOnGoogle(q.r.link)
  return (
    <article key={q.r.id} aria-label={`${q.r.author}, ${q.brand.name}`} className="flex flex-col">
      {/*
        The review itself, not the reply: with a link known, a click on it opens the review's place
        on Google (`useOpenOnGoogle`), and the pointer over it shows that. Google's logo stays the
        real link, for the keyboard, a screen reader and a touch.
      */}
      <div {...opens} className={`flex flex-col ${q.r.link ? 'group/review cursor-pointer' : ''}`}>
        <ReviewHead r={q.r} brand={q.brand} all={q.all} link />
        <div className="pt-4 pb-6">
          <ReviewText r={q.r} />
        </div>
      </div>
      <ReplyBox {...q} />
    </article>
  )
}
