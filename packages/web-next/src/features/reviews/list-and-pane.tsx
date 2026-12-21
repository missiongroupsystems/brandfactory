'use client'

import * as React from 'react'

import { ReplyBox, ReviewHead, ReviewText, type ReviewProps } from './parts'

/** Opens the review's place on Google, unless the click selected text or was on a control. */
function openOnGoogle(e: React.MouseEvent, href: string) {
  if ((e.target as Element).closest('a, button, input, textarea, select, label')) return
  if ((window.getSelection()?.toString() ?? '') !== '') return
  window.open(href, '_blank', 'noopener,noreferrer')
}

/** The open review: its head (with its link to Google), its words and the reply box under them. */
export function Pane(q: ReviewProps) {
  return (
    <article key={q.r.id} aria-label={`${q.r.author}, ${q.brand.name}`} className="flex flex-col">
      {/*
        The review itself, not the reply: with a link known, a click on it opens the review's place
        on Google, and the pointer over it shows that. Google's logo stays the real link, for the
        keyboard and a screen reader. A click that ends a text selection, or one on a link or a
        button, does not open it.
      */}
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- a pointer's shortcut; the logo is the link for the keyboard */}
      <div
        onClick={q.r.link ? (e) => openOnGoogle(e, q.r.link!) : undefined}
        className={`flex flex-col ${q.r.link ? 'group/review cursor-pointer' : ''}`}
      >
        <ReviewHead r={q.r} brand={q.brand} all={q.all} link />
        <div className="pt-4 pb-6">
          <ReviewText r={q.r} />
        </div>
      </div>
      <ReplyBox {...q} />
    </article>
  )
}
