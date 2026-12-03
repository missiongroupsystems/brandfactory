'use client'

import * as React from 'react'

import { usePhone } from '@/components/use-phone'
import type { Brand } from '@/data/brands'
import type { Review } from '@/data/reviews'

import type { Work } from './model'
import { FullScreen, ReplyBox, ReviewHead, ReviewText, StatusMark, type ReviewProps } from './parts'

/** What the list draws from: the reviews in order, their brands, the team's work and Post. */
export interface ListProps {
  list: Review[]
  brandOf: (r: Review) => Brand
  work: Work
  all: boolean
  onPost: (r: Review, text: string) => void
}

const props = (p: ListProps, r: Review): ReviewProps => ({
  r,
  brand: p.brandOf(r),
  w: p.work[r.id],
  all: p.all,
  onPost: (text) => p.onPost(r, text),
})

/**
 * The Inbox's shape (the owner's pick of three looks): a list on the left, the open review on
 * the right with its reply under it. A desktop always shows one open; a phone opens one full
 * screen when it is tapped.
 */
export function ListAndPane(p: ListProps) {
  const phone = usePhone()
  const [selected, setSelected] = React.useState<string | null>(null)
  const [chosen, setChosen] = React.useState(false)
  // The first paint is the desktop's, which opens a review by itself: a phone shows the list first.
  const current =
    p.list.find((r) => r.id === selected) ?? (phone && !chosen ? null : (p.list[0] ?? null))
  const open = phone ? (chosen ? current : null) : current

  const pane = open && <Pane {...props(p, open)} />
  return (
    <div className="grid grid-cols-[380px_minmax(0,1fr)] gap-10 max-lg:grid-cols-[320px_minmax(0,1fr)] max-lg:gap-6 max-md:grid-cols-1">
      <ol aria-label="Reviews" className="flex flex-col gap-0.5 max-md:-mx-3.5">
        {p.list.map((r) => {
          const q = props(p, r)
          const on = !phone && current?.id === r.id
          return (
            <li key={r.id}>
              <button
                type="button"
                aria-current={on ? 'true' : undefined}
                onClick={() => {
                  setSelected(r.id)
                  setChosen(true)
                }}
                className={`flex w-full flex-col gap-2 rounded-[14px] px-3.5 py-3 text-left transition-colors ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
              >
                <span className="flex items-start justify-between gap-3">
                  <ReviewHead r={r} brand={q.brand} all={p.all} size="sm" />
                  <span className="pt-1">
                    <StatusMark r={r} w={q.w} compact />
                  </span>
                </span>
                {r.text && <ReviewText r={r} clamp />}
              </button>
            </li>
          )
        })}
      </ol>
      {phone ? (
        open && (
          <FullScreen onBack={() => setChosen(false)}>
            <div className="px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">{pane}</div>
          </FullScreen>
        )
      ) : (
        <div className="[contain:size] max-md:hidden">
          <div className="sticky top-[calc(var(--header)+24px)] flex flex-col rounded-[20px] border border-line bg-page p-7 max-lg:p-5">
            {pane}
          </div>
        </div>
      )}
    </div>
  )
}

/** The open review: its head, its words and the reply box under them. */
export function Pane(q: ReviewProps) {
  return (
    <article
      key={q.r.id}
      aria-label={`${q.r.author}, ${q.brand.name}`}
      className="bb-swap flex flex-col"
    >
      <div className="flex items-start justify-between gap-3">
        <ReviewHead r={q.r} brand={q.brand} all={q.all} />
        <StatusMark r={q.r} w={q.w} />
      </div>
      <div className="pt-4 pb-6">
        <ReviewText r={q.r} />
      </div>
      <ReplyBox {...q} />
    </article>
  )
}
