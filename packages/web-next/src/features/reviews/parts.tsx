'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { ArrowUpRightIcon, CheckIcon, ChevronIcon, SparkIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import type { Brand } from '@/data/brands'
import type { Review } from '@/data/reviews'
import { useBrandKit } from '@/features/brand/brand-store'
import { useGuide } from '@/features/brand/replies/guide-store'
import { draftsOn } from '@/features/connections/google'
import { BoxToPanel, CheckDot, DoneButton } from '@/features/inbox/motion'
import { remote, report } from '@/lib/remote'

import {
  draftOf,
  googleAgo,
  repliedMinutes,
  replyOf,
  statusOf,
  type Rating,
  type ReviewWork,
  type Show,
} from './model'
import {
  askDraft,
  autoDraft,
  cancelEdit,
  editDraft,
  editReply,
  regenerate,
  tellOnce,
  wantsAutoDraft,
} from './reviews-store'

export const EYEBROW = 'font-mono text-[10.5px] tracking-[0.08em] text-ink-4 uppercase'
/** How long the AI takes to write a draft (simulated), as the Inbox's `WRITE_MS`. */
export const WRITE_MS = 750

/** What the page needs about one review: its brand, the team's work on it, and Post. */
export interface ReviewProps {
  r: Review
  brand: Brand
  w?: ReviewWork
  /** All brands: the review carries its brand's coin and name. */
  all: boolean
  onPost: (text: string) => void
  /** Just posted: the box holds its words and shows "Posted" a moment, before it moves on. */
  confirm?: boolean
}

// ── Stars ────────────────────────────────────────────────────────────────────────────────────

const STAR = 'M6 .8l1.55 3.2 3.5.5-2.53 2.47.6 3.48L6 8.8l-3.12 1.65.6-3.48L.95 4.5l3.5-.5z'

/** Five stars, the rating's in ink; a bad night (two or fewer) in the app's red. */
export function Stars({
  n,
  size = 12,
  label = `${n} out of 5 stars`,
}: {
  n: number
  size?: number
  /** What a screen reader hears: a mean says its own figure ("3.6 out of 5 stars"), not the drawn stars. */
  label?: string
}) {
  const on = n <= 2 ? 'text-fail' : 'text-ink'
  return (
    <span role="img" aria-label={label} className="flex shrink-0 gap-[1.5px]">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          width={size}
          height={size}
          viewBox="0 0 12 12"
          aria-hidden="true"
          className={i <= n ? on : 'text-tile'}
        >
          <path d={STAR} fill="currentColor" />
        </svg>
      ))}
    </span>
  )
}

// ── Who wrote it ─────────────────────────────────────────────────────────────────────────────

export function Initials({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-tile font-semibold text-ink-2"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </span>
  )
}

/**
 * The reviewer's photo on Google, round, or their initials when there is none or it does not load.
 * The photo is sent no referrer, so Google's image host is not told which page shows it.
 */
export function Face({ name, photo, size = 32 }: { name: string; photo?: string; size?: number }) {
  const [failed, setFailed] = React.useState<string | null>(null)
  if (!photo || failed === photo) return <Initials name={name} size={size} />
  return (
    // A plain img: Google's image host, not the image optimiser's.
    <img
      src={photo}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(photo)}
      className="shrink-0 rounded-full bg-tile object-cover"
      style={{ width: size, height: size }}
    />
  )
}

/**
 * The review on Google: Google's logo beside the reviewer's name. When the pointer is over the
 * review (`group/review`) or the link has the keyboard's focus, the logo lifts a little and an
 * arrow shows, so the person sees that it opens Google. Google names no page for one review: the
 * link opens the reviews of its location.
 */
function OnGoogle({ href }: { href: string }) {
  // The target is 24 px at least; the negative margin keeps the 12 px logo's line as it was.
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Open on Google (opens in a new tab)"
      title="Open on Google"
      className="group/link -my-1.5 ml-0.5 flex min-h-6 min-w-6 shrink-0 items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5 text-ink-4 outline-none transition-colors hover:text-ink focus-visible:text-ink focus-visible:ring-2 focus-visible:ring-ink/20"
    >
      <span className="flex transition-transform duration-150 ease-out motion-safe:group-hover/review:-translate-y-0.5 motion-safe:group-focus-visible/link:-translate-y-0.5">
        <PlatformLogo platform="google" size={12} />
      </span>
      <span className="flex opacity-0 transition-[opacity,transform] duration-150 ease-out group-hover/review:opacity-100 group-focus-visible/link:opacity-100 motion-safe:-translate-x-0.5 motion-safe:group-hover/review:translate-x-0 motion-safe:group-focus-visible/link:translate-x-0">
        <ArrowUpRightIcon size={10} />
      </span>
    </a>
  )
}

/**
 * The review's head. On one brand: the reviewer, their stars and the age. On All brands the brand
 * leads, its coin and name above the reviewer, so which brand a review is for reads first.
 */
export function ReviewHead({
  r,
  brand,
  all,
  size = 'md',
  link = false,
}: {
  r: Review
  brand: Brand
  all: boolean
  size?: 'sm' | 'md'
  /** The open review: Google's logo beside the name opens the review's location on Google. */
  link?: boolean
}) {
  const coin = size === 'sm' ? 32 : 36
  const google = link && r.link ? <OnGoogle href={r.link} /> : null
  return (
    <div className="flex min-w-0 items-center gap-3">
      {all ? (
        <BrandMark brandId={brand.id} size={coin} />
      ) : (
        <Face name={r.author} photo={r.photo} size={coin} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex min-w-0 items-center">
          <span className="truncate text-[14px] leading-tight font-medium text-ink">
            {all ? brand.name : r.author}
          </span>
          {/* Google's logo goes beside the reviewer's name: here on one brand. */}
          {!all && google}
        </span>
        <span className="flex min-w-0 items-center gap-2 text-[12.5px] leading-tight text-ink-4">
          <Stars n={r.stars} size={size === 'sm' ? 11 : 12} />
          {/* The outlet (and the author on All brands) gives way; the time always shows. */}
          <span className="flex min-w-0 items-center">
            {all && <span className="min-w-0 truncate">{r.author}</span>}
            {/* On All brands the reviewer's name is on this line: the logo follows it. */}
            {all && google}
            {r.outlet && (
              <span className="min-w-0 truncate whitespace-pre">
                {all ? ' · ' : ''}
                {r.outlet}
              </span>
            )}
            <span className="shrink-0 whitespace-pre">
              {all || r.outlet ? ' · ' : ''}
              {googleAgo(r.minutes)}
            </span>
          </span>
        </span>
      </div>
    </div>
  )
}

/** The review's words; a rating with none says so, quietly. */
export function ReviewText({ r, clamp = false }: { r: Review; clamp?: boolean }) {
  if (!r.text) return <p className="text-[14px] text-ink-4">Rated with no review.</p>
  return (
    <p
      className={`text-[15px] leading-[1.55] text-ink-2 ${clamp ? 'line-clamp-2 text-[13.5px] text-ink-3' : ''}`}
    >
      {r.text}
    </p>
  )
}

// ── The reply ────────────────────────────────────────────────────────────────────────────────

/** The brand's reply as Google shows it under the review: its name, when, and the words. */
export function PostedReply({
  r,
  w,
  brand,
  focus = false,
  draw = false,
}: {
  r: Review
  w?: ReviewWork
  brand: Brand
  /** Just posted: the green circle scales in and its check draws. */
  draw?: boolean
  /** Just posted from this box: the reply takes the focus Post reply had, so a keyboard keeps its place. */
  focus?: boolean
}) {
  const text = replyOf(r, w)
  const fresh = w?.posted !== undefined
  const root = React.useRef<HTMLDivElement>(null)
  // On the core a reply can be edited: Post reply replaces it on Google.
  React.useEffect(() => {
    if (focus) root.current?.focus()
  }, [focus])
  return (
    <div
      ref={root}
      tabIndex={focus ? -1 : undefined}
      role={fresh ? 'status' : undefined}
      className="flex flex-col gap-2 rounded-[16px] bg-surface-2 px-4 py-3.5 outline-none"
    >
      <span className="flex items-center gap-2 text-[12.5px]">
        <CheckDot draw={draw} />
        <span className={`flex items-center gap-2 ${draw ? 'bb-dot-label' : ''}`}>
          <span className="font-medium text-ink">Posted on Google</span>
          <span className="text-ink-4">· {googleAgo(repliedMinutes(r, w))}</span>
        </span>
        {remote && (
          <button
            type="button"
            aria-label={`Edit the reply to ${r.author}`}
            onClick={() => editReply(r, text ?? '')}
            className="ml-auto rounded-full px-2 py-0.5 text-[12.5px] text-ink-3 transition-colors hover:bg-surface hover:text-ink"
          >
            Edit
          </button>
        )}
      </span>
      <p className="text-[14px] leading-[1.55] text-ink-2">
        <span className="sr-only">Reply from {brand.name}: </span>
        {text}
      </p>
    </div>
  )
}

/**
 * The reply to post: the AI's draft in the brand's voice, there with no click, editable in place,
 * with Regenerate and Post reply. On the core a review that opens with no draft asks the server for
 * one by itself. The box takes the team's own words too. Once posted, the box becomes the reply as
 * Google shows it.
 */
/** The reply box's height before it grows with its words. */
const ROWS = 4

export function ReplyBox({ r, w, brand, onPost, confirm = false }: Omit<ReviewProps, 'all'>) {
  const { summary: voice } = useBrandKit(brand.id).voice
  // The next draft: a brand with templates gets it from them; one with none, in its voice. The
  // demo's own drafts say which they are.
  const hasGuide = (useGuide(brand.id).guide?.cases.length ?? 0) > 0
  const guided = remote ? hasGuide : (r.templates ?? []).some(Boolean)
  const from = guided
    ? `From ${brand.name}’s review templates`
    : `Written in ${brand.name}’s voice: ${voice}`
  const [writing, setWriting] = React.useState(false)
  // A new draft rises in; the class comes off when its motion ends, so the next can play it again.
  const [rise, setRise] = React.useState(false)
  const box = React.useRef<HTMLTextAreaElement>(null)
  const job = React.useRef(0)
  // Post reply was pressed here: the posted reply takes the focus.
  const [posting, setPosting] = React.useState(false)
  React.useEffect(() => () => void job.current++, [])
  const posted = statusOf(r, w) === 'posted'
  const text = posted ? (replyOf(r, w) ?? draftOf(r, w)) : draftOf(r, w)
  const empty = !text.trim()
  // On the core, AI drafts need the server's OpenRouter key; without one the team writes its own.
  const ai = remote ? draftsOn() : r.drafts.length > 0
  const sending = w?.sending === true
  const failed = w?.failed ?? (r.job?.status === 'failed' ? failedWords(r.job.reason) : null)
  // On the core the server writes the first draft by itself, until the team types.
  const asking = w?.writing === true
  const auto = asking && w.draft === undefined
  const want = wantsAutoDraft(r, w, ai)
  // The review open now: a refusal for one the person left says nothing.
  const open = React.useRef<string | null>(null)
  React.useEffect(() => {
    open.current = r.id
    return () => {
      open.current = null
    }
  }, [r.id])
  React.useEffect(() => {
    if (!want) return
    void autoDraft(r).then((words) => {
      if (words && open.current === r.id && tellOnce(r.id)) report(words)
    })
    // The review it opened with: one ask, whatever renders after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.id, want])
  // A draft that came by itself rises in, as a Regenerate's does; the team's typing does not.
  const wasAsking = React.useRef(asking)
  React.useEffect(() => {
    if (wasAsking.current && !asking && w?.draft === undefined && text.trim()) setRise(true)
    wasAsking.current = asking
  }, [asking, w?.draft, text])

  /**
   * The AI writes (simulated). The box stays where it is, read only meanwhile, and takes the
   * focus after, so a keyboard goes on from the new draft to Post reply: only where the focus
   * still is on the button pressed (or nowhere), never away from what the person went to meanwhile.
   */
  function write(fn: () => Promise<void> | void) {
    const id = ++job.current
    const from = document.activeElement
    setWriting(true)
    const done = () => {
      setWriting(false)
      setRise(true)
      const now = document.activeElement
      if (now === from || now === document.body || now === null) box.current?.focus()
    }
    if (remote) {
      // The server writes it: as long as it takes, and its refusal in words.
      void Promise.resolve()
        .then(fn)
        .then(
          () => job.current === id && done(),
          (err: unknown) => {
            if (job.current !== id) return
            setWriting(false)
            report(err instanceof Error && err.message ? sentence(err.message) : 'No draft came.')
          },
        )
      return
    }
    window.setTimeout(() => {
      if (job.current !== id) return
      void fn()
      done()
    }, WRITE_MS)
  }

  const status = (writing || auto) && (
    <span role="status" className="flex items-center gap-2 truncate px-2 text-[12.5px] text-ink-4">
      <span aria-hidden="true" className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="bb-pulse size-1 rounded-full bg-ink-4"
            style={{ animationDelay: `${i * 160}ms` }}
          />
        ))}
      </span>
      Writing a draft
    </span>
  )

  const composer = (!posted || confirm) && (
    <div className="flex flex-col rounded-[18px] border border-line bg-page transition-colors focus-within:border-line-strong">
      <label htmlFor={`reply-${r.id}`} className="sr-only">
        Reply to {r.author}
      </label>
      <textarea
        ref={box}
        id={`reply-${r.id}`}
        value={text}
        readOnly={writing || sending || confirm}
        aria-busy={writing || auto || sending}
        onChange={(e) => editDraft(r.id, e.target.value)}
        onAnimationEnd={() => setRise(false)}
        placeholder="Write a reply"
        rows={ROWS}
        className={`field-sizing-content max-h-[240px] resize-none bg-transparent px-4 pt-3.5 pb-1 text-[14.5px] leading-[1.5] outline-none transition-colors placeholder:text-ink-5 ${writing ? 'text-ink-5' : confirm ? 'text-ink-2' : 'text-ink'} ${rise ? 'bb-rise' : ''}`}
        style={{ minHeight: ROWS * 22 + 18 }}
      />
      {/* Why the last Post reply did not post: a whole line, above Retry. */}
      {failed && !sending && (
        <p role="alert" className="px-4 pt-1 text-[12.5px] leading-[1.45] text-fail-ink">
          {failed}
        </p>
      )}
      <div className="flex items-center gap-1 py-2 pr-2 pl-2">
        {ai && (
          <button
            type="button"
            title={from}
            disabled={writing || asking || sending || confirm}
            onClick={() => write(() => (remote ? askDraft(r) : regenerate(r)))}
            className="bb-press flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] text-ink-2 transition-colors hover:bg-surface hover:text-ink disabled:opacity-40"
          >
            <SparkIcon size={11} />
            Regenerate
          </button>
        )}
        {status}
        {w?.editing && !sending && (
          <button
            type="button"
            onClick={() => cancelEdit(r.id)}
            className="ml-auto h-8 shrink-0 rounded-full px-3 text-[13px] text-ink-3 transition-colors hover:text-ink"
          >
            Cancel
          </button>
        )}
        <DoneButton
          done={confirm && posted}
          doneLabel="Posted"
          onClick={() => {
            setPosting(true)
            onPost(text)
          }}
          disabled={writing || sending || empty || confirm}
          className={w?.editing && !sending ? '' : 'ml-auto'}
        >
          {sending ? 'Posting…' : failed ? 'Retry' : 'Post reply'}
        </DoneButton>
      </div>
    </div>
  )
  return (
    <BoxToPanel
      gone={posted && confirm}
      box={composer}
      panel={posted && <PostedReply r={r} w={w} brand={brand} focus={posting} draw={confirm} />}
    />
  )
}

/** A sentence: a capital first, a stop last. */
function sentence(text: string) {
  const capital = text.charAt(0).toUpperCase() + text.slice(1)
  return /[.!?]$/.test(capital) ? capital : `${capital}.`
}

/** Why a Post reply that failed before this visit did not post, from its stored code. */
function failedWords(code: string | null): string {
  switch (code) {
    case 'GOOGLE_RECONNECT':
      return 'Google needs a new sign-in on Connections.'
    case 'GOOGLE_REFUSED':
      return 'Google refused the reply.'
    case 'GOOGLE_LIMITED':
      return 'Google was busy.'
    case 'GOOGLE_NO_ANSWER':
      return 'Google did not answer. It may be up already.'
    default:
      return 'The reply did not post.'
  }
}

/** One star, for a rating printed as a number ("4.1 ★"). */
export function Star({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="text-ink">
      <path d={STAR} fill="currentColor" />
    </svg>
  )
}

// ── The page's head and filters ──────────────────────────────────────────────────────────────

/** Nothing left in this view. */
export function Clear({ show, rating }: { show: Show; rating: Rating }) {
  if (rating === 'critical')
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">
          No 1–3 star reviews
        </h2>
        <p className="text-[14px] text-ink-3">
          {show === 'posted'
            ? 'None has a posted reply yet.'
            : show === 'all'
              ? 'Every rating here is four stars or more.'
              : 'Nothing critical waits for a reply.'}
        </p>
      </div>
    )
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <span className="bb-ring flex size-14 items-center justify-center rounded-full bg-surface">
        <CheckIcon size={20} strokeWidth={2} />
      </span>
      <h2 className="font-display text-[26px] leading-none tracking-[-0.03em]">
        {show === 'posted' ? 'No replies yet' : 'All caught up'}
      </h2>
      <p className="text-[14px] text-ink-3">
        {show === 'posted' ? 'Posted replies show here.' : 'Every review here has its reply.'}
      </p>
    </div>
  )
}

/**
 * A phone's open review, over the whole screen and the tab bar, as the Inbox opens a message.
 * Under the body, so the page's entrance motion does not hold it inside the page.
 */
export function FullScreen({
  back: label = 'Reviews',
  onBack,
  children,
}: {
  /** What Back leads to. */
  back?: string
  onBack: () => void
  children: React.ReactNode
}) {
  const root = React.useRef<HTMLDivElement>(null)
  const back = React.useRef<HTMLButtonElement>(null)
  // Escape closes it, as any modal dialog; the latest Back, whatever render it came from.
  const leave = React.useRef(onBack)
  React.useEffect(() => {
    leave.current = onBack
  })
  // The screen takes the focus and the page under it goes inert; Back gives the focus back to
  // the row that opened it.
  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    const under = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== root.current && !el.hasAttribute('inert'),
    )
    under.forEach((el) => el.setAttribute('inert', ''))
    back.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && leave.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      under.forEach((el) => el.removeAttribute('inert'))
      opener?.focus()
    }
  }, [])
  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Review"
      className="bb-sheet fixed inset-0 z-40 flex flex-col overflow-y-auto bg-page pt-[env(safe-area-inset-top)]"
    >
      <button
        ref={back}
        type="button"
        onClick={onBack}
        className="mx-3 flex h-11 shrink-0 items-center gap-1.5 self-start text-[15px] text-ink-2"
      >
        <span className="rotate-90">
          <ChevronIcon size={12} />
        </span>
        {label}
      </button>
      {children}
    </div>,
    document.body,
  )
}
