'use client'

import * as React from 'react'

import { MoodboardIcon, SparkIcon } from '@/components/icons'

/**
 * The empty states of the ideas page: "No ideas yet" when a brand (or All brands) has nothing on
 * its moodboard or no ideas, and the quieter "Nothing in <folder>" when one folder chip is empty
 * while the board has pins. Three looks of the empty state for the owner to pick from, behind
 * `?look=a|b|c` (a by default); the folder state has one look.
 */

export type Look = 'a' | 'b' | 'c'

const noSubscribe = () => () => undefined

function lookInAddress(): Look {
  const look = new URLSearchParams(window.location.search).get('look')
  return look === 'b' || look === 'c' ? look : 'a'
}

/** The look the address asks for; read on the client only, so the server's page agrees. */
export function useLook(): Look {
  return React.useSyncExternalStore(noSubscribe, lookInAddress, () => 'a')
}

const PILL =
  'bb-press flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-page transition-opacity hover:opacity-85'

/** Nothing on the moodboard, or no ideas: a title, one grey line and the next step. */
export function NoIdeas({
  line,
  action,
  onAction,
  ideas = false,
}: {
  line: string
  /** On Current ideas: an idea's spark in place of the moodboard's tiles (look a). */
  ideas?: boolean
  /** The button's words; with no words, no button. */
  action?: string
  onAction?: () => void
}) {
  const look = useLook()
  const text = (
    <div className="flex flex-col items-center gap-1.5">
      <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">No ideas yet</h2>
      <p className="max-w-[340px] text-[14px] text-ink-3">{line}</p>
    </div>
  )
  const button = action ? (
    <button type="button" onClick={onAction} className={PILL}>
      {action}
    </button>
  ) : null

  if (look === 'b') {
    return (
      <section
        aria-label="No ideas yet"
        className="relative h-[460px] overflow-hidden max-md:h-[400px]"
      >
        <GhostBoard />
        {/* A soft clearing in the middle of the tiles, so the words read on plain page. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_340px_180px_at_50%_50%,var(--page)_45%,transparent_100%)]"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 text-center">
          {text}
          {button}
        </div>
      </section>
    )
  }

  return (
    <section
      aria-label="No ideas yet"
      className="flex flex-col items-center gap-4 py-16 text-center max-md:py-12"
    >
      {look === 'c' ? (
        <Polaroids />
      ) : (
        <span className="bb-ring flex size-16 items-center justify-center rounded-full bg-surface text-ink-2">
          {ideas ? <SparkIcon size={22} /> : <MoodboardIcon size={24} />}
        </span>
      )}
      {text}
      {button}
    </section>
  )
}

/** One folder chip with nothing in it while the board has pins: quiet, with a way back to All. */
export function NothingIn({ folder, onShowAll }: { folder: string; onShowAll: () => void }) {
  return (
    <div className="flex flex-col items-center gap-1 py-16 text-center">
      <p className="text-[14px] text-ink-3">Nothing in {folder}</p>
      <button
        type="button"
        onClick={onShowAll}
        className="flex h-8 items-center rounded-full px-3 text-[13px] font-medium text-ink transition-colors hover:bg-surface"
      >
        Show all
      </button>
    </div>
  )
}

/** Look b: faint dashed tiles in a moodboard's columns, fading out at the bottom. */
const GHOST_COLUMNS = [
  [0.9, 0.7, 0.8],
  [0.6, 1, 0.7],
  [0.8, 0.6, 0.9],
  [0.65, 0.95, 0.7],
  [0.95, 0.65, 0.8],
]

function GhostBoard() {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-5 gap-4 [mask-image:linear-gradient(to_bottom,#000_30%,transparent_95%)] max-xl:grid-cols-4 max-md:grid-cols-2 max-md:gap-3 [&>*:nth-child(n+5)]:max-xl:hidden [&>*:nth-child(n+3)]:max-md:hidden"
    >
      {GHOST_COLUMNS.map((column, c) => (
        <div key={c} className="flex flex-col gap-4 max-md:gap-3">
          {column.map((ratio, i) => (
            <span
              key={i}
              style={{ aspectRatio: `1 / ${ratio}` }}
              className="block rounded-[14px] border border-dashed border-(--line-strong) bg-surface-2"
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Look c: three tilted polaroids, drawn in the app's warm greys. */
function Polaroids() {
  const card = (x: number, y: number, turn: number, photo: string, key: string) => (
    <g key={key} transform={`rotate(${turn} ${x + 34} ${y + 42})`}>
      <rect
        x={x}
        y={y}
        width="68"
        height="84"
        rx="7"
        fill="var(--page)"
        stroke="var(--line-strong)"
      />
      <rect x={x + 6} y={y + 6} width="56" height="56" rx="4" fill={photo} />
      <rect x={x + 6} y={y + 69} width="30" height="4" rx="2" fill="var(--track)" />
    </g>
  )
  return (
    <svg width="168" height="104" viewBox="0 0 168 104" fill="none" aria-hidden="true">
      {card(10, 12, -10, 'var(--tile)', 'left')}
      {card(90, 12, 9, 'var(--paper)', 'right')}
      {card(50, 6, -1, 'var(--track)', 'middle')}
      {/* A small sun and hill on the front photo: a picture, not a blank card. */}
      <g transform="rotate(-1 84 48)">
        <circle cx="96" cy="26" r="5" fill="var(--page)" />
        <path d="M56 68L72 48L84 60L92 52L112 68Z" fill="var(--ink-5)" opacity="0.55" />
      </g>
    </svg>
  )
}
