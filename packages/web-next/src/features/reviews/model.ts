import type { Review, ReviewStatus } from '@/data/reviews'

/** What the team did with one review in this visit: its edited draft, Regenerate's turn, its post. */
export interface ReviewWork {
  /** The draft as it stands; undefined while the review keeps its own (`Review.status`). */
  draft?: string
  /** Which of the review's drafts Regenerate reached last. */
  turn: number
  /** True once an AI draft of this review was on screen in this visit. */
  shown?: boolean
  /** The reply posted in this visit. */
  posted?: string
  /** The posted reply is open in the box again: Post reply replaces it. */
  editing?: boolean
  /** On the core: the server writes the review's first draft by itself. */
  writing?: boolean
  /** On the core: the reply is on its way to Google. */
  sending?: boolean
  /** On the core: why the last Post reply did not post, in one short line. */
  failed?: string
}

export type Work = Readonly<Record<string, ReviewWork>>

/** Which reviews show: the ones still to reply to (needs a reply or drafted), the posted, or all. */
export type Show = 'to-reply' | 'posted' | 'all'
/** All ratings, or the critical ones (three stars or fewer), which a team reads first. */
export type Rating = 'all' | 'critical'

/** Three stars or fewer: what a guest would call a bad night. */
export const CRITICAL = 3

/** Where a review's reply stands now, from what it loaded with and what the team did. */
export function statusOf(r: Review, w?: ReviewWork): ReviewStatus {
  if ((r.status === 'posted' || w?.posted !== undefined) && !w?.editing) return 'posted'
  if (w?.draft !== undefined) return w.draft.trim() ? 'drafted' : 'needs-reply'
  return autoDrafted(r) ? 'drafted' : r.status
}

/**
 * The review waits for a reply and an AI draft of it is at hand: the draft is in its box from the
 * start, with no click. In the demo every review to reply to has its drafts; on the core a review
 * has one once the server wrote it.
 */
export const autoDrafted = (r: Review): boolean => r.status !== 'posted' && r.drafts.length > 0

/** The review has a posted reply, even one open again to edit: it is no longer to reply to. */
export const answered = (r: Review, w?: ReviewWork): boolean =>
  statusOf(r, w) === 'posted' || w?.editing === true

/** The draft to show in the reply box: the team's, else an AI draft that waits, else nothing. */
export function draftOf(r: Review, w?: ReviewWork): string {
  if (w?.draft !== undefined) return w.draft
  // A Post reply that failed before this visit keeps the words it sent.
  if (r.job?.status === 'failed') return r.job.text
  return autoDrafted(r) ? r.drafts[0]! : ''
}

/**
 * The name of the guide's template the draft on screen followed ("Food"), or null: a draft in the
 * Brand Kit voice, the team's own words, or an AI draft they edited.
 */
export function templateOf(r: Review, w?: ReviewWork): string | null {
  if (statusOf(r, w) !== 'drafted' || w?.editing) return null
  const i = r.drafts.indexOf(draftOf(r, w))
  return i === -1 ? null : (r.templates?.[i] ?? null)
}

/** The reply on Google: posted in this visit, or there when the page loaded. */
export function replyOf(r: Review, w?: ReviewWork): string | undefined {
  return w?.posted ?? r.reply?.text
}

/** How long ago the reply went up, in minutes: zero for one posted in this visit. */
export function repliedMinutes(r: Review, w?: ReviewWork): number {
  return w?.posted !== undefined ? 0 : (r.reply?.minutes ?? 0)
}

/**
 * The order to clear them in: what still needs a reply first, the worst ratings (two stars or
 * fewer) at its top as the Inbox puts complaints first, then newest first; the posted after, newest
 * first. A review posted in this visit and named in `keep` stays where it was, so a row does not
 * jump away from under the pointer.
 */
export function ordered(reviews: Review[], work: Work, keep: ReadonlySet<string> = new Set()) {
  const open = (r: Review) => statusOf(r, work[r.id]) !== 'posted' || keep.has(r.id)
  const rank = (r: Review) => (open(r) ? (r.stars <= 2 ? 0 : 1) : 2)
  return [...reviews].sort((a, b) => rank(a) - rank(b) || a.minutes - b.minutes)
}

/** The reviews a filter shows. `keep` holds reviews posted in this visit: they stay in view. */
export function filtered(
  reviews: Review[],
  work: Work,
  show: Show,
  rating: Rating,
  keep: ReadonlySet<string> = new Set(),
): Review[] {
  return reviews.filter((r) => {
    if (rating === 'critical' && r.stars > CRITICAL) return false
    // A posted reply open to edit stays where it was.
    const posted = answered(r, work[r.id])
    if (show === 'to-reply') return !posted || keep.has(r.id)
    if (show === 'posted') return posted
    return true
  })
}

export interface Counts {
  total: number
  needs: number
  drafted: number
  posted: number
  /** Needs a reply or drafted: what the team still has to post. */
  toReply: number
}

export function counts(reviews: Review[], work: Work): Counts {
  const c = { total: reviews.length, needs: 0, drafted: 0, posted: 0, toReply: 0 }
  for (const r of reviews) {
    const s = statusOf(r, work[r.id])
    if (s === 'needs-reply') c.needs++
    else if (s === 'drafted') c.drafted++
    else c.posted++
  }
  c.toReply = c.needs + c.drafted
  return c
}

/** The mean rating to one decimal, as Google prints it ("4.6"); null with no reviews. */
export function average(reviews: Review[]): string | null {
  if (reviews.length === 0) return null
  return (reviews.reduce((s, r) => s + r.stars, 0) / reviews.length).toFixed(1)
}

const H = 60
const D = 24 * H

/** Google's own way of saying an age: "Just now", "3 hours ago", "a week ago", "2 months ago". */
export function googleAgo(minutes: number): string {
  const say = (n: number, one: string, unit: string) => (n === 1 ? one : `${n} ${unit}s ago`)
  if (minutes < 1) return 'Just now'
  if (minutes < H) return say(minutes, 'a minute ago', 'minute')
  if (minutes < D) return say(Math.floor(minutes / H), 'an hour ago', 'hour')
  if (minutes < 7 * D) return say(Math.floor(minutes / D), 'a day ago', 'day')
  if (minutes < 30 * D) return say(Math.floor(minutes / (7 * D)), 'a week ago', 'week')
  if (minutes < 365 * D) return say(Math.floor(minutes / (30 * D)), 'a month ago', 'month')
  return say(Math.floor(minutes / (365 * D)), 'a year ago', 'year')
}
