'use client'

import { usePathname } from 'next/navigation'
import * as React from 'react'

import { setAllBrands } from './all-brands'
import { pageKind } from './pages'

/** The page open before this one, for `useAllBrandsRoutes`. */
let lastPath: string | null = null
/** True when the browser's Back or Forward made the last move: no link was followed. */
let historyMove = false
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    historyMove = true
  })
}

/**
 * The rules of All brands that follow the route, for the app's root (`RemoteSync`). It imports no
 * store, so the root loads nothing more for it.
 *
 * - Connections opened by a link from an item page (a post, the Inbox; the switcher names that
 *   page's brand there) means that brand: All brands ends, so a "Connect" link shows that brand's
 *   accounts (the 2.82.1 fix). Back and Forward follow no link and change nothing, and a return
 *   from a sign-in (`/connect/...`) sets the choice itself.
 * - The sign-in page ends it: whoever signs in next starts on one brand.
 */
export function useAllBrandsRoutes() {
  const pathname = usePathname()
  React.useEffect(() => {
    const from = lastPath
    const back = historyMove
    lastPath = pathname
    historyMove = false
    if (pathname === '/sign-in') setAllBrands(false)
    else if (
      pathname === '/brand/connections' &&
      from !== null &&
      !back &&
      !from.startsWith('/connect/') &&
      pageKind(from) === 'item'
    ) {
      setAllBrands(false)
    }
  }, [pathname])
}
