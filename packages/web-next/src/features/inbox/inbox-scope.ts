'use client'

import { usePathname } from 'next/navigation'

import { useReviewsAll } from '@/features/reviews/reviews-all'
import { useBrand } from '@/features/schedule/posts-store'

/**
 * The brands the Inbox shows: every brand on its All brands, else the brand in the switcher.
 * The badge on Inbox counts the same brands, so the nav and the page say the same number.
 */
export function useInboxScope(): string[] {
  const pathname = usePathname()
  const { brand, brands } = useBrand()
  const all = useReviewsAll() && pathname === '/inbox' && brands.length > 1
  return all ? brands.map((b) => b.id) : [brand.id]
}
