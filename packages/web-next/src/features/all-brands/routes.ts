'use client'

import { usePathname } from 'next/navigation'
import * as React from 'react'

import { setAllBrands } from './all-brands'
import { pageKind } from './pages'

/** The page open before this one, for `useAllBrandsRoutes`. */
let lastPath: string | null = null

/**
 * The rules of All brands that follow the route, for the app's root (`RemoteSync`). It imports no
 * store, so the root loads nothing more for it.
 *
 * - Connections opened from an item page (a post, the Inbox) means that page's brand: All brands
 *   ends there, so a "Connect" link shows that brand's accounts (the 2.82.1 fix). A return from a
 *   sign-in (`/connect/...`) is not such a page: it sets the choice itself.
 * - The sign-in page ends it: whoever signs in next starts on one brand.
 */
export function useAllBrandsRoutes() {
  const pathname = usePathname()
  React.useEffect(() => {
    const from = lastPath
    lastPath = pathname
    if (pathname === '/sign-in') setAllBrands(false)
    else if (
      pathname === '/brand/connections' &&
      from !== null &&
      !from.startsWith('/connect/') &&
      pageKind(from) === 'item'
    ) {
      setAllBrands(false)
    }
  }, [pathname])
}
