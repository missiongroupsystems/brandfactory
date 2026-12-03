import * as React from 'react'

/**
 * The Inbox's address: which of the three looks the owner compares (`?look=a|b|c`), and which
 * view is open, the messages or the reviews (`?view=reviews`). A look named once in the address
 * is kept for the session, so a click on the nav's Inbox keeps it. The owner picks one look; the
 * others then go.
 */
export type Look = 'a' | 'b' | 'c' | 'd'
export type InboxView = 'messages' | 'reviews'

export const LOOKS: readonly Look[] = ['a', 'b', 'c', 'd']

export const lookOf = (v: string | null | undefined): Look | undefined => LOOKS.find((l) => l === v)

export const viewOf = (v: string | null | undefined): InboxView =>
  v === 'reviews' ? 'reviews' : 'messages'

/** The Inbox's address for a view, with the look only where the address named one. */
export function inboxUrl(view: InboxView, look?: Look): string {
  const q = new URLSearchParams()
  if (view === 'reviews') q.set('view', 'reviews')
  if (look) q.set('look', look)
  const s = q.toString()
  return s ? `/inbox?${s}` : '/inbox'
}

const KEY = 'brandbase.inbox-look'
let look: Look | null = null
let read = false
const listeners = new Set<() => void>()

function stored(): Look | null {
  if (!read && typeof window !== 'undefined') {
    read = true
    try {
      look = lookOf(window.sessionStorage.getItem(KEY)) ?? look
    } catch {
      // No storage (a private window): the look lasts until a reload.
    }
  }
  return look
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

const notify = () => listeners.forEach((l) => l())

/** Keeps the look the address named, for the rest of the session. */
export function rememberLook(next: Look) {
  stored()
  if (look === next) return
  look = next
  try {
    window.sessionStorage.setItem(KEY, next)
  } catch {
    // As above.
  }
  notify()
}

/** The look in use: the address's, else the one kept for the session, else A. */
export function useLook(fromAddress?: Look): Look {
  const kept = React.useSyncExternalStore(subscribe, stored, () => null)
  return fromAddress ?? kept ?? 'a'
}

/** For tests: no look kept. */
export function resetInboxView() {
  look = null
  read = true
  try {
    window.sessionStorage.removeItem(KEY)
  } catch {
    // As above.
  }
  notify()
}
