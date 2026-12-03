'use client'

import { useAllBrands } from '@/features/all-brands/all-brands'
import { useBrand } from '@/features/schedule/posts-store'

/**
 * The brands the Inbox shows: every brand on All brands, else the brand in the switcher. The badge
 * on Inbox counts the same brands on every page, as All brands holds on every page.
 */
export function useInboxScope(): string[] {
  const { brand, brands } = useBrand()
  const all = useAllBrands() && brands.length > 1
  return all ? brands.map((b) => b.id) : [brand.id]
}
