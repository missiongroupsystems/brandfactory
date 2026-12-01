import * as React from 'react'

/**
 * "All brands" on Connections: one Pinterest account for every brand. It is its own flag, not the
 * calendar's, so a "Connect" link from one brand's post opens that brand's own accounts. It is
 * set only by the switcher on Connections and by the return from a Connect on All brands, and it
 * clears when the person leaves Connections.
 */
let all = false
const listeners = new Set<() => void>()

export const connectionsAll = () => all

export function setConnectionsAll(next: boolean) {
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

export const useConnectionsAll = () =>
  React.useSyncExternalStore(
    subscribe,
    () => all,
    () => false,
  )

const FLOW = 'bb-pinterest-flow'

/**
 * Which sign-in left for Pinterest, so that the return page can lead back to where it started
 * when the sign-in fails: the state Pinterest sends back is sealed.
 */
export function keepPinterestFlow(flow: 'all' | 'brand') {
  try {
    window.sessionStorage.setItem(FLOW, flow)
  } catch {
    // No storage: the return page leads to the moodboard.
  }
}

export function pinterestFlow(): 'all' | 'brand' {
  try {
    return window.sessionStorage.getItem(FLOW) === 'all' ? 'all' : 'brand'
  } catch {
    return 'brand'
  }
}
