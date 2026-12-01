import type { Metadata } from 'next'

import { ReviewsPage } from '@/features/reviews/reviews-page'

export const metadata: Metadata = { title: 'Reviews · brand base' }

/** `?look=a|b|c`: the three layouts on the same reviews, until the owner picks one. */
export default async function Page({ searchParams }: { searchParams: Promise<{ look?: string }> }) {
  const { look } = await searchParams
  return <ReviewsPage look={look === 'b' || look === 'c' ? look : 'a'} />
}
