'use client'

import * as React from 'react'

import { ReplyBox, ReviewHead, ReviewText, StatusMark, type ReviewProps } from './parts'

/** The open review: its head, its words and the reply box under them. */
export function Pane(q: ReviewProps) {
  return (
    <article key={q.r.id} aria-label={`${q.r.author}, ${q.brand.name}`} className="flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <ReviewHead r={q.r} brand={q.brand} all={q.all} />
        <StatusMark r={q.r} w={q.w} brand={q.brand} />
      </div>
      <div className="pt-4 pb-6">
        <ReviewText r={q.r} />
      </div>
      <ReplyBox {...q} />
    </article>
  )
}
