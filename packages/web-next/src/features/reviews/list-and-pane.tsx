'use client'

import * as React from 'react'

import { ReplyBox, ReviewHead, ReviewText, type ReviewProps } from './parts'

/** The open review: its head (with its link to Google), its words and the reply box under them. */
export function Pane(q: ReviewProps) {
  return (
    <article key={q.r.id} aria-label={`${q.r.author}, ${q.brand.name}`} className="flex flex-col">
      {/* The review itself, not the reply: the pointer over it shows that it opens on Google. */}
      <div className="group/review flex flex-col">
        <ReviewHead r={q.r} brand={q.brand} all={q.all} link />
        <div className="pt-4 pb-6">
          <ReviewText r={q.r} />
        </div>
      </div>
      <ReplyBox {...q} />
    </article>
  )
}
