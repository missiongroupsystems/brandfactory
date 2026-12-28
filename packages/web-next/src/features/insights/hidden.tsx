'use client'

import * as React from 'react'

import { ChevronIcon } from '@/components/icons'
import { useBrand } from '@/features/schedule/posts-store'
import { dayLabel } from '@/lib/dates'

import { things } from './cards'
import { setHidden } from './insights-store'
import type { InsightPost } from './model'
import { CHANNEL_NAME, Cover, KIND_NAME, firstLine, restOnPage } from './parts'

/** The posts left out of the insights, under everything: closed until asked for, each with a way back. */
export function HiddenPosts({ posts, show }: { posts: InsightPost[]; show: 'posts' | 'stories' }) {
  const { brand } = useBrand()
  const [open, setOpen] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  const id = React.useId()
  if (posts.length === 0) {
    // The next one that is hidden here starts closed again.
    if (open) setOpen(false)
    return null
  }
  const rows = [...posts].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
  return (
    <div className="flex flex-col items-center gap-3 pt-6 max-md:pt-1">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-1.5 px-5 text-[13.5px] font-medium text-ink-4 transition-colors hover:text-ink"
      >
        {things(posts.length, show)} hidden
        <ChevronIcon open={open} size={10} />
      </button>
      {open && (
        <ul id={id} aria-label="Hidden" className="bb-swap w-full max-w-[560px]">
          {rows.map((p) => (
            <li
              key={`${p.channel} ${p.key}`}
              className="flex min-h-[68px] items-center gap-4 border-t border-(--cal-line) first:border-t-0"
            >
              <span className="relative size-11 shrink-0 overflow-hidden rounded-[10px] bg-surface">
                <Cover post={p} sizes="44px" small />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[14px]">{firstLine(p) || KIND_NAME[p.kind]}</span>
                <span className="text-[12.5px] text-ink-4">
                  {p.cover && `${CHANNEL_NAME[p.channel]}, `}
                  {dayLabel(p.day)}
                </span>
              </span>
              <button
                type="button"
                aria-label={`Show ${firstLine(p) || KIND_NAME[p.kind]}, ${dayLabel(p.day)}`}
                onClick={() => {
                  // The row goes: the keyboard goes on from the line that opens them.
                  if (posts.length > 1) button.current?.focus({ preventScroll: true })
                  else restOnPage()
                  void setHidden(brand.id, p, false)
                }}
                className="h-11 shrink-0 px-2 text-[13.5px] font-medium text-ink-2 transition-colors hover:text-ink"
              >
                Show
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
