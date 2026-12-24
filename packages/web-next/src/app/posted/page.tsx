import { redirect } from 'next/navigation'

import { feedUrl, platformIn } from '@/features/posted/feed-url'

/** Posted became the Feed (2.48.0): an old link lands there, on its platform. */
export default async function Page({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const { on } = await searchParams
  redirect(feedUrl(platformIn(on)))
}
