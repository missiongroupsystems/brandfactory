'use client'

import * as React from 'react'

import { setCalendarPlace } from '@/features/schedule/calendar-view'
import { ALL_BRANDS_KEY as KEY } from '@/lib/remote'

/**
 * "All brands": one choice in the brand switcher that holds on every page, until the person picks
 * one brand. It replaced three flags of their own (the calendar's, Connections' and Reviews').
 *
 * It is kept per tab, in session storage: a reload keeps it, and a new tab opens on the brand
 * last picked (`brandbase.brand`, in local storage). A link opened in a new tab therefore shows
 * one brand, and two tabs can look at two different things. Signing out clears it.
 *
 * A page that shows one item or one brand's account (a post, an idea, Connect from a post) sets
 * the item's brand as the brand on screen and leaves this choice alone, so Back lands on All brands
 * again; a link that means one brand (Connect from one brand's post) clears it (`usePickBrand`).
 */
let all = false
const listeners = new Set<() => void>()

/** True while the person has All brands chosen; outside React. */
export const allBrands = () => all

export function setAllBrands(next: boolean) {
  if (all === next) return
  all = next
  try {
    if (next) sessionStorage.setItem(KEY, '1')
    else sessionStorage.removeItem(KEY)
  } catch {
    // Storage off: the choice lasts as long as the page.
  }
  // The calendar keeps its own copy in its place (`calendar-view.ts`): it follows this one.
  setCalendarPlace({ all: next })
  listeners.forEach((l) => l())
}

/**
 * Takes back the choice this tab made before a reload. Called once the app has mounted, never on
 * the server, so the first paint matches what the server sent.
 */
export function restoreAllBrands() {
  try {
    // The sign-in page ends the choice, after a reload too: whoever signs in next starts on one.
    if (window.location.pathname === '/sign-in') sessionStorage.removeItem(KEY)
    else if (sessionStorage.getItem(KEY) === '1') setAllBrands(true)
  } catch {
    // Storage off: nothing was kept.
  }
}

/** Calls `l` each time the choice changes; returns the call that stops it. */
export function onAllBrands(l: () => void) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

export const useAllBrands = () =>
  React.useSyncExternalStore(
    onAllBrands,
    () => all,
    () => false,
  )
