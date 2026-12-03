import * as React from 'react'

/**
 * "All brands" on Inbox: every brand's messages and Google reviews on one page. Its own flag, as Connections has (`connections-all.ts`), so the calendar's
 * All brands does not carry over and the pill on other pages names the brand they show. Set by
 * the switcher on Inbox; cleared when the person leaves the page.
 */
let all = false
const listeners = new Set<() => void>()

/** The flag, read outside React (the change signal's reload). */
export const reviewsAll = () => all

export function setReviewsAll(next: boolean) {
  if (all === next) return
  all = next
  listeners.forEach((l) => l())
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const useReviewsAll = () =>
  React.useSyncExternalStore(
    subscribe,
    () => all,
    () => false,
  )
