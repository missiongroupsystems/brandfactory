'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { ArrowUpRightIcon, CloseIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { usePhone } from '@/components/use-phone'
import { dayLabel } from '@/lib/dates'

import { average, engagementRate, engagementsOf, exitRate, metric, percent, short } from './model'
import type { InsightLabel, InsightPost } from './model'
import { useDragDown } from '@/components/finger'
import { CHANNEL_NAME, Cover, KIND_NAME, TagCell } from './parts'

interface Count {
  label: string
  of: (posts: InsightPost[]) => number | undefined
  say: (n: number) => string
}
const count = (label: string, name: string): Count => ({
  label,
  of: (posts) => average(posts, metric(name)),
  say: short,
})
const RATE: Count = { label: 'Engagement rate', of: engagementRate, say: percent }
const EXITS: Count = { label: 'Exit rate', of: exitRate, say: percent }
const REACH = count('Reach', 'reach')
/** Leads where a platform gives no reach, and so no rate. */
const ENGAGEMENTS: Count = {
  label: 'Engagements',
  of: (posts) => average(posts, engagementsOf),
  say: short,
}

/** What stands under a post's picture, and all that is known of it. */
export const COUNTS = {
  posts: {
    card: [RATE, REACH, count('Likes', 'likes'), count('Comments', 'comments')],
    all: [
      RATE,
      REACH,
      count('Views', 'views'),
      count('Likes', 'likes'),
      count('Comments', 'comments'),
      count('Shares', 'shares'),
      count('Saves', 'saves'),
    ],
  },
  /** Posts of a platform that gives no reach. */
  blind: {
    card: [
      ENGAGEMENTS,
      count('Views', 'views'),
      count('Likes', 'likes'),
      count('Comments', 'comments'),
    ],
  },
  stories: {
    card: [REACH, EXITS, count('Replies', 'replies'), count('Views', 'views')],
    all: [
      REACH,
      EXITS,
      count('Views', 'views'),
      count('Replies', 'replies'),
      count('Taps forward', 'taps_forward'),
      count('Taps back', 'taps_back'),
      count('Shares', 'shares'),
      count('Link taps', 'link_clicks'),
      count('Profile visits', 'profile_visits'),
    ],
  },
} satisfies Record<string, { card: Count[]; all?: Count[] }>

const CONTROL = 'button:not(:disabled), a[href], input, [tabindex="0"]'

/** One post: its picture, its words, and each of its counts beside the average. */
export function Detail({
  post,
  usual,
  labels,
  onClose,
}: {
  post: InsightPost
  /** The posts the average is taken over. */
  usual: InsightPost[]
  labels: InsightLabel[]
  onClose: () => void
}) {
  const panel = React.useRef<HTMLDivElement>(null)
  const close = React.useEffectEvent(onClose)
  const phone = usePhone()
  const pull = useDragDown(() => panel.current, onClose)
  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const key = (e: KeyboardEvent) => {
      // A menu of tags on top of this one has its own Escape, and its own place for the focus.
      if (document.querySelector('.bb-menu')) return
      if (e.key === 'Escape') close()
      if (e.key !== 'Tab' || !panel.current) return
      const all = [...panel.current.querySelectorAll<HTMLElement>(CONTROL)]
      const at = all.indexOf(document.activeElement as HTMLElement)
      if (e.shiftKey ? at <= 0 : at === all.length - 1) {
        e.preventDefault()
        all[e.shiftKey ? all.length - 1 : 0]?.focus()
      }
    }
    // In the capture phase: the menu's own handler would have closed the menu before this one looks.
    window.addEventListener('keydown', key, true)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', key, true)
      if (opener?.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  const story = post.kind === 'story'
  const all = COUNTS[story ? 'stories' : 'posts'].all
  const rows = (!story && RATE.of([post]) === undefined ? [ENGAGEMENTS, ...all] : all)
    .map((c) => ({ c, now: c.of([post]), average: c.of(usual) }))
    .filter((r) => r.now !== undefined)
  const compared = rows.some((r) => r.average !== undefined)
  const caption = post.caption.trim()
  const name = story ? 'Story' : KIND_NAME[post.kind]
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 max-md:items-end max-md:p-0">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="bb-fade absolute inset-0 bg-ink/40"
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={`${name}, ${dayLabel(post.day)}`}
        tabIndex={-1}
        className={`relative flex max-h-[min(640px,88svh)] w-full ${post.cover ? 'max-w-[820px]' : 'max-w-[480px]'} overflow-hidden rounded-[22px] bg-page shadow-sheet outline-none max-md:bb-sheet-up max-md:max-h-[92svh] max-md:flex-col max-md:overflow-y-auto max-md:overscroll-contain max-md:rounded-t-[28px] max-md:rounded-b-none max-md:pb-[env(safe-area-inset-bottom)]`}
      >
        <div
          className={`relative shrink-0 max-md:overflow-hidden ${story ? 'md:aspect-[9/16] md:h-[600px]' : 'md:w-[380px]'} ${post.cover ? 'bg-tile max-md:h-[42svh]' : 'max-md:h-10 md:hidden'}`}
        >
          {/* The words stand beside it in full, so a post without a picture has none here. */}
          {post.cover && <Cover post={post} sizes="(max-width: 767px) 100vw, 380px" />}
          {phone && (
            // Only the top of the picture pulls: from the rest of it a finger scrolls the sheet.
            <span
              aria-hidden="true"
              {...pull}
              className="absolute inset-x-0 top-0 flex h-24 touch-none justify-center pt-2.5"
            >
              <span
                className={`h-[5px] w-10 rounded-full ${post.cover ? 'bg-page/80 shadow-soft' : 'bg-track'}`}
              />
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-5 p-7 max-md:p-5 md:overflow-y-auto">
          <div className="flex items-center gap-2 pr-10 text-[13px] text-ink-3">
            <span title={CHANNEL_NAME[post.channel]}>
              <PlatformLogo platform={post.channel} size={14} />
            </span>
            {name}, {dayLabel(post.day)} at {post.time}
          </div>
          {caption && (
            <p className="text-[16px] leading-relaxed wrap-anywhere whitespace-pre-line">
              {caption}
            </p>
          )}
          <TagCell post={post} labels={labels} />
          <table className="w-full border-collapse text-[14px] tabular-nums">
            {compared && (
              <thead>
                <tr className="text-[12.5px] text-ink-4">
                  <th className="sr-only">Number</th>
                  <th className="pb-2 text-right font-normal">This {story ? 'story' : 'post'}</th>
                  <th className="w-[92px] pb-2 text-right font-normal">Average</th>
                </tr>
              </thead>
            )}
            <tbody>
              {rows.map(({ c, now, average: mean }) => (
                <tr key={c.label} className="border-t border-(--cal-line)">
                  <th scope="row" className="h-10 text-left font-normal text-ink-2">
                    {c.label}
                  </th>
                  <td className="text-right font-medium">{c.say(now!)}</td>
                  {compared && (
                    <td className="text-right text-ink-4">
                      {mean === undefined ? '–' : c.say(mean)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {post.permalink && (
            <a
              href={post.permalink}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 self-start text-[13.5px] font-medium text-ink-2 transition-colors hover:text-ink"
            >
              Open on {CHANNEL_NAME[post.channel]}
              <ArrowUpRightIcon />
            </a>
          )}
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-4 right-4 flex size-9 items-center justify-center rounded-full bg-page/90 text-ink-2 transition-colors hover:bg-surface hover:text-ink"
        >
          <CloseIcon size={12} />
        </button>
      </div>
    </div>,
    document.body,
  )
}
