'use client'

import * as React from 'react'

import type { BrandId } from '@/data/brands'

import { answered, type Work } from '@/features/reviews/model'
import { reviewsOf, reviewWork, useWork } from '@/features/reviews/reviews-store'
import { onAccount, remote, report, request, sent } from '@/lib/remote'

import { inboxStateOf, messagesOf, useInboxState } from './inbox-store'
import { queue } from './model'

/**
 * What the person marked as read in the Inbox, per brand: the keys of the open messages
 * (`m:` and the id) and of the reviews to reply to (`r:` and Google's id) that were open when
 * they pressed Mark all as read. The red badge on Inbox counts what is open and not marked, so a
 * new message or review counts again. A mark changes nothing else: a review stays in To reply
 * until a reply posts.
 *
 * In the demo the marks are kept in this browser. On the core they are the person's own
 * (`inbox.seen`, `inbox.mark_seen`, pack 1.35.0).
 */
type Seen = Readonly<Record<string, ReadonlySet<string>>>

const KEY = 'brandbase.inbox-seen'
const EMPTY: Seen = {}
const NONE: ReadonlySet<string> = new Set()
let seen: Seen = EMPTY
let started = false
/**
 * On the core: each brand's saves under way, and when it was last marked, so a load that answers
 * meanwhile does not undo a Mark all as read.
 */
let clock = 0
/** On the core: false until the person's marks first load, so the badge does not flash full. */
let ready = !remote
const markedAt: Record<string, number> = {}
const saving: Record<string, number> = {}
/** The most items one Mark all as read saves for a brand, as `inbox.mark_seen` takes them. */
export const MARK_LIMIT = 1000
const listeners = new Set<() => void>()

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

function set(next: Seen) {
  seen = next
  listeners.forEach((l) => l())
}

const fromLists = (lists: Record<string, string[]>): Seen =>
  Object.fromEntries(Object.entries(lists).map(([b, items]) => [b, new Set(items)]))

/** The demo's marks from this browser, read once, on the first look. */
function current(): Seen {
  if (!started && !remote && typeof window !== 'undefined') {
    started = true
    try {
      const raw = window.localStorage.getItem(KEY)
      if (raw) seen = fromLists(JSON.parse(raw) as Record<string, string[]>)
    } catch {
      // No storage, or a value that does not read: no marks.
    }
  }
  return seen
}

/**
 * On the core: the person's marks, read once the account has loaded. A brand marked while the
 * request was under way keeps the marks just made; its own save carries them to the server.
 */
export async function loadSeen() {
  const since = clock
  // A save under way now may end before the answer, which the server may have read before it.
  const during = new Set(Object.keys(saving).filter((b) => (saving[b] ?? 0) > 0))
  const got = await request<{ brands: Record<string, string[]> }>('GET', '/inbox/seen')
  const next: Record<string, ReadonlySet<string>> = { ...fromLists(got.brands) }
  for (const [b, mine] of Object.entries(seen)) {
    if ((saving[b] ?? 0) > 0 || during.has(b) || (markedAt[b] ?? 0) > since) next[b] = mine
  }
  ready = true
  set(next)
}

if (remote) {
  onAccount(() => {
    loadSeen().catch((err: unknown) => {
      console.error('inbox seen', err)
      // No marks to be had: count everything, rather than hide the badge for good.
      ready = true
      set({ ...seen })
    })
  })
}

export function useSeen(): Seen {
  return React.useSyncExternalStore(subscribe, current, () => EMPTY)
}

/**
 * The Inbox's open items of one brand that can be unread: messages to reply to, then reviews to
 * reply to, less the reviews that came in as read.
 */
export function openKeys(brandId: string, work: Work): string[] {
  const { done } = inboxStateOf(brandId)
  const messages = queue(messagesOf(brandId as BrandId), done).open.map((m) => `m:${m.id}`)
  const reviews = reviewsOf(brandId)
    // A review that came in as read (its location's first read) needs no mark: it is never unread.
    .filter((r) => !answered(r, work[r.id]) && !r.readOnArrival)
    .map((r) => `r:${r.googleId ?? r.id}`)
  return [...messages, ...reviews]
}

/** How many of the brands' open items the person has not marked as read: the red badge. */
export function unread(brandIds: string[], work: Work, marks: Seen): number {
  let n = 0
  for (const b of brandIds) {
    const mine = marks[b] ?? NONE
    for (const k of openKeys(b, work)) if (!mine.has(k)) n++
  }
  return n
}

const isReady = () => ready

/**
 * False until the person's marks are read: on the core until they first load, and in the server
 * render, which has no browser storage. No badge and no unread dot flashes meanwhile.
 */
export function useSeenReady(): boolean {
  return React.useSyncExternalStore(subscribe, isReady, () => false)
}

/** The red badge's number, for the brands on screen. */
export function useUnread(brandIds: string[]): number {
  useInboxState()
  const work = useWork()
  const marks = useSeen()
  const ok = useSeenReady()
  return ok ? unread(brandIds, work, marks) : 0
}

/** True when a brand on screen has more open items than one Mark all as read marks. */
export function useOverLimit(brandIds: string[]): boolean {
  useInboxState()
  const work = useWork()
  return brandIds.some((b) => openKeys(b, work).length > MARK_LIMIT)
}

/** "99+" above 99, as the platforms' own badges say it. */
export const badge = (n: number) => (n > 99 ? '99+' : String(n))

/**
 * The marks to save for a brand: what is open now, then the stored marks of items this page does
 * not know (another device's, or of messages and reviews not loaded here). A stored mark of an item
 * the page knows and that is no longer open drops away. At most `MARK_LIMIT`; anything open past
 * that stays unread.
 */
function merged(brandId: string, stored: readonly string[]): string[] {
  const known = new Set([
    ...messagesOf(brandId as BrandId).map((m) => `m:${m.id}`),
    ...reviewsOf(brandId).map((r) => `r:${r.googleId ?? r.id}`),
  ])
  const open = openKeys(brandId, reviewWork())
  return [...new Set([...open, ...stored.filter((k) => !known.has(k))])].slice(0, MARK_LIMIT)
}

/**
 * Mark all as read, for the brands on screen: every open item of each brand. In the demo the marks
 * become what is open now. On the core the page shows them at once, then reads the stored marks
 * and saves what is open merged with them, so one device does not undo another. A save that fails
 * loads the stored marks again; a read that fails says so.
 */
export function markAllRead(brandIds: string[], work: Work) {
  const marks = current()
  const next: Record<string, ReadonlySet<string>> = { ...marks }
  if (!remote) {
    for (const b of brandIds) next[b] = new Set(openKeys(b, work).slice(0, MARK_LIMIT))
    set(next)
    try {
      window.localStorage.setItem(
        KEY,
        JSON.stringify(Object.fromEntries(Object.entries(next).map(([b, s]) => [b, [...s]]))),
      )
    } catch {
      // No storage: the marks last until a reload.
    }
    return
  }
  const stamps: Record<string, number> = {}
  for (const b of brandIds) {
    next[b] = new Set([...(marks[b] ?? NONE), ...openKeys(b, work)])
    stamps[b] = ++clock
    markedAt[b] = stamps[b]
    saving[b] = (saving[b] ?? 0) + 1
  }
  set(next)
  /** The brand's save is over: a refused one shows what the server kept. */
  const over = (b: string, refused: boolean) => {
    saving[b] = (saving[b] ?? 1) - 1
    if (!refused) return
    if (markedAt[b] === stamps[b]) delete markedAt[b]
    loadSeen().catch((err: unknown) => console.error('inbox seen', err))
  }
  request<{ brands: Record<string, string[]> }>('GET', '/inbox/seen').then(
    (got) => {
      for (const b of brandIds) {
        const items = merged(b, got.brands[b] ?? [])
        void sent(b, () =>
          request('PUT', `/brands/${encodeURIComponent(b)}/inbox/seen`, { items }),
        ).then((refused) => {
          if (refused === null && markedAt[b] === stamps[b]) set({ ...seen, [b]: new Set(items) })
          over(b, refused !== null)
        })
      }
    },
    (err: unknown) => {
      console.error('inbox seen', err)
      report('Mark all as read did not save. Try again.')
      for (const b of brandIds) over(b, true)
    },
  )
}

/** For tests: no marks. */
export function resetSeen() {
  started = true
  clock = 0
  ready = !remote
  for (const b of Object.keys(markedAt)) delete markedAt[b]
  for (const b of Object.keys(saving)) delete saving[b]
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // As above.
  }
  set(EMPTY)
}
