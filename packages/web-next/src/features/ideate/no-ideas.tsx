'use client'

import { MoodboardIcon, SparkIcon } from '@/components/icons'

/**
 * The empty states of the ideas page: "No ideas yet" when a brand (or All brands) has nothing on
 * its moodboard or no ideas, in the Inbox's "All caught up" style, and the quieter "Nothing in
 * <folder>" when one folder chip is empty while the board has pins.
 */

/** Nothing on the moodboard, or no ideas: a soft icon, a title, one grey line, the next step. */
export function NoIdeas({
  line,
  action,
  onAction,
  ideas = false,
}: {
  line: string
  /** The button's words; with no words, no button. */
  action?: string
  onAction?: () => void
  /** On Current ideas: an idea's spark in place of the moodboard's tiles. */
  ideas?: boolean
}) {
  return (
    <section
      aria-label="No ideas yet"
      className="flex flex-col items-center gap-4 py-16 text-center max-md:py-12"
    >
      <span className="bb-ring flex size-16 items-center justify-center rounded-full bg-surface text-ink-2">
        {ideas ? <SparkIcon size={22} /> : <MoodboardIcon size={24} />}
      </span>
      <div className="flex flex-col items-center gap-1.5">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">No ideas yet</h2>
        <p className="max-w-[340px] text-[14px] text-ink-3">{line}</p>
      </div>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="bb-press flex h-10 items-center rounded-full bg-ink px-5 text-[13.5px] font-medium text-page transition-opacity hover:opacity-85"
        >
          {action}
        </button>
      )}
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
