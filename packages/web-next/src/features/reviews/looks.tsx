'use client'

import * as React from 'react'

import { Fold } from '@/components/controls'
import { ChevronIcon } from '@/components/icons'
import { usePhone } from '@/components/use-phone'
import type { Brand } from '@/data/brands'
import type { Review } from '@/data/reviews'

import { statusOf, type Work } from './model'
import { FullScreen, ReplyBox, ReviewHead, ReviewText, StatusMark, type ReviewProps } from './parts'

/** What each look draws from: the reviews in order, their brands, the team's work and Post. */
export interface LookProps {
  list: Review[]
  brandOf: (r: Review) => Brand
  work: Work
  all: boolean
  onPost: (r: Review, text: string) => void
}

const props = (p: LookProps, r: Review): ReviewProps => ({
  r,
  brand: p.brandOf(r),
  w: p.work[r.id],
  all: p.all,
  onPost: (text) => p.onPost(r, text),
})

// ── A: side by side ──────────────────────────────────────────────────────────────────────────

/**
 * One row per review: the review on the left, its reply on the right, as the client asked ("side
 * by side"). Nothing opens: the whole queue is read and cleared down the page. On a phone the
 * reply sits under its review.
 */
export function LookA(p: LookProps) {
  return (
    <ol aria-label="Reviews" className="flex flex-col">
      {p.list.map((r) => {
        const q = props(p, r)
        return (
          <li
            key={r.id}
            aria-label={`${r.author}, ${q.brand.name}`}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-12 border-t border-line py-7 max-lg:gap-8 max-md:grid-cols-1 max-md:gap-4 max-md:py-6"
          >
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <ReviewHead r={r} brand={q.brand} all={p.all} />
                <span className="pt-0.5">
                  <StatusMark r={r} w={q.w} />
                </span>
              </div>
              <ReviewText r={r} />
            </div>
            <ReplyBox {...q} />
          </li>
        )
      })}
    </ol>
  )
}

// ── B: list and pane ─────────────────────────────────────────────────────────────────────────

/**
 * The Inbox's shape: a list on the left, the open review on the right with its reply under it. A
 * desktop always shows one open; a phone opens one full screen when it is tapped.
 */
export function LookB(p: LookProps) {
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
      <ol aria-label="Reviews" className="flex flex-col gap-0.5">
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

function Pane(q: ReviewProps) {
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
      <ReplyBox {...q} rows={4} />
    </article>
  )
}

// ── C: by status ─────────────────────────────────────────────────────────────────────────────

const GROUPS = [
  { status: 'needs-reply', label: 'Needs reply' },
  { status: 'drafted', label: 'Drafted' },
  { status: 'posted', label: 'Posted' },
] as const

/**
 * One column of cards, under Needs reply, Drafted and Posted: the work to do reads first, and the
 * posted fold shut at the end. Each card stays in the group it had when the page opened, its mark
 * saying where it stands now: a draft written or a reply posted never moves a card away from
 * under the pointer. The next visit sorts them again.
 */
export function LookC(p: LookProps) {
  const [postedOpen, setPostedOpen] = React.useState(false)
  const [opened] = React.useState(
    () => new Map(p.list.map((r) => [r.id, statusOf(r, p.work[r.id])])),
  )
  const groupOf = (r: Review) => opened.get(r.id) ?? statusOf(r, p.work[r.id])
  const groups = GROUPS.map((g) => ({ ...g, items: p.list.filter((r) => groupOf(r) === g.status) }))
  return (
    <div className="flex flex-col gap-10">
      {groups.map((g) =>
        g.items.length === 0 ? null : (
          <section key={g.status} aria-label={g.label} className="flex flex-col gap-3">
            {g.status === 'posted' ? (
              <button
                type="button"
                aria-expanded={postedOpen}
                onClick={() => setPostedOpen((o) => !o)}
                className="flex h-8 items-center gap-2 self-start text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
              >
                {g.label}
                <span className="font-normal text-ink-4 tabular-nums">{g.items.length}</span>
                <ChevronIcon open={postedOpen} />
              </button>
            ) : (
              <h2 className="flex items-baseline gap-2 text-[13px] font-medium text-ink">
                {g.label}
                <span className="font-normal text-ink-4 tabular-nums">{g.items.length}</span>
              </h2>
            )}
            {g.status === 'posted' ? (
              <Fold open={postedOpen}>
                <div className="flex flex-col gap-3">{g.items.map((r) => card(p, r))}</div>
              </Fold>
            ) : (
              g.items.map((r) => card(p, r))
            )}
          </section>
        ),
      )}
    </div>
  )
}

function card(p: LookProps, r: Review) {
  const q = props(p, r)
  return (
    <article
      key={r.id}
      aria-label={`${r.author}, ${q.brand.name}`}
      className="flex flex-col gap-4 rounded-[22px] border border-line bg-page p-6 max-md:p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <ReviewHead r={r} brand={q.brand} all={p.all} />
        <span className="pt-0.5">
          <StatusMark r={r} w={q.w} />
        </span>
      </div>
      <ReviewText r={r} />
      <ReplyBox {...q} rows={2} />
    </article>
  )
}
