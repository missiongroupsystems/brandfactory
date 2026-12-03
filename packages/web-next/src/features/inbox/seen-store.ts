'use client'

import * as React from 'react'

import type { BrandId } from '@/data/brands'

import { statusOf, type Work } from '@/features/reviews/model'
import { reviewsOf, reviewsState, useWork } from '@/features/reviews/reviews-store'
import { onAccount, push, remote, request } from '@/lib/remote'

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
 * (`inbox.seen`, `inbox.mark_seen`, pack 1.33.0).
 */
type Seen = Readonly<Record<string, ReadonlySet<string>>>

const KEY = 'brandbase.inbox-seen'
const EMPTY: Seen = {}
const NONE: ReadonlySet<string> = new Set()
let seen: Seen = EMPTY
let started = false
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

/** On the core: the person's marks, read once the account has loaded. */
export async function loadSeen() {
  const got = await request<{ brands: Record<string, string[]> }>('GET', '/inbox/seen')
  set(fromLists(got.brands))
}

if (remote) {
  onAccount(() => {
    loadSeen().catch((err: unknown) => console.error('inbox seen', err))
  })
}

export function useSeen(): Seen {
  return React.useSyncExternalStore(subscribe, current, () => EMPTY)
}

/** The Inbox's open items of one brand: messages to reply to, then reviews to reply to. */
export function openKeys(brandId: string, work: Work): string[] {
  const { done } = inboxStateOf(brandId)
  const messages = queue(messagesOf(brandId as BrandId), done).open.map((m) => `m:${m.id}`)
  const reviews = reviewsOf(brandId)
    .filter((r) => statusOf(r, work[r.id]) !== 'posted')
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

/** The red badge's number, for the brands on screen. */
export function useUnread(brandIds: string[]): number {
  useInboxState()
  const work = useWork()
  const marks = useSeen()
  return unread(brandIds, work, marks)
}

/** "99+" above 99, as the platforms' own badges say it. */
export const badge = (n: number) => (n > 99 ? '99+' : String(n))

/**
 * Mark all as read, for the brands on screen. Each brand's marks become what is open now. On the
 * core, a brand whose messages or reviews have not loaded yet keeps its earlier marks of that kind,
 * so a mark is never lost to a slow load.
 */
export function markAllRead(brandIds: string[], work: Work) {
  const marks = current()
  const next: Record<string, ReadonlySet<string>> = { ...marks }
  for (const b of brandIds) {
    const keys = openKeys(b, work)
    const before = [...(marks[b] ?? NONE)]
    if (remote && !inboxStateOf(b).held) keys.push(...before.filter((k) => k.startsWith('m:')))
    if (remote && reviewsState(b) !== 'loaded')
      keys.push(...before.filter((k) => k.startsWith('r:')))
    const items = [...new Set(keys)].slice(0, 1000)
    next[b] = new Set(items)
    push(b, () => request('PUT', `/brands/${encodeURIComponent(b)}/inbox/seen`, { items }))
  }
  set(next)
  if (!remote) {
    try {
      window.localStorage.setItem(
        KEY,
        JSON.stringify(Object.fromEntries(Object.entries(next).map(([b, s]) => [b, [...s]]))),
      )
    } catch {
      // No storage: the marks last until a reload.
    }
  }
}

/** For tests: no marks. */
export function resetSeen() {
  started = true
  try {
    window.localStorage.removeItem(KEY)
  } catch {
    // As above.
  }
  set(EMPTY)
}
