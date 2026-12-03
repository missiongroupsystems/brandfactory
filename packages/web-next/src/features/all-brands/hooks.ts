'use client'

import { usePathname } from 'next/navigation'
import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'
import { currentBrand } from '@/lib/remote'

import { setAllBrands, useAllBrands } from './all-brands'
import { pageKind } from './pages'

/** True when All brands is chosen and there is more than one brand to show. */
export function useShowAll(): boolean {
  const { brands } = useBrand()
  return useAllBrands() && brands.length > 1
}

/** True when this page shows All brands now: chosen, and a page that shows many or chooses one. */
export function useAllHere(): boolean {
  const show = useShowAll()
  const pathname = usePathname()
  return show && pageKind(pathname) !== 'item'
}

/**
 * Makes the brand of the `BrandScope` around the caller the brand on screen, before a link opens
 * one of its items (a post, an idea, a shoot) on its own page. All brands stays chosen, so Back
 * lands on it again. Outside a scope, the brand is already on screen and nothing changes.
 */
export function useClaimBrand(): () => void {
  const { brand, setBrandId } = useBrand()
  const id = brand.id
  return React.useCallback(() => {
    if (id !== currentBrand()) setBrandId(id)
  }, [id, setBrandId])
}

/** The page open before this one, for `useAllBrandsRoutes`. */
let lastPath: string | null = null

/**
 * The rules of All brands that follow the route, for the app's root:
 *
 * - Connections opened from an item page (a post, the Inbox) means that page's brand: All brands
 *   ends there, so a "Connect" link shows that brand's accounts (the 2.82.1 fix).
 * - The sign-in page ends it: whoever signs in next starts on one brand.
 */
export function useAllBrandsRoutes() {
  const pathname = usePathname()
  React.useEffect(() => {
    const from = lastPath
    lastPath = pathname
    if (pathname === '/sign-in') setAllBrands(false)
    else if (pathname === '/brand/connections' && from !== null && pageKind(from) === 'item') {
      setAllBrands(false)
    }
  }, [pathname])
}

/** The person picks one brand: All brands ends, and the brand opens on every page. */
export function usePickBrand(): (id: string) => void {
  const { setBrandId } = useBrand()
  return React.useCallback(
    (id: string) => {
      setAllBrands(false)
      // The brand on screen, not a `BrandScope`'s: a scope does not change it.
      if (id !== currentBrand()) setBrandId(id as BrandId)
    },
    [setBrandId],
  )
}
