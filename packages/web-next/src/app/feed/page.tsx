import type { Metadata } from 'next'

import { OneBrand } from '@/features/all-brands/one-brand'
import { FeedPage } from '@/features/posted/feed-page'
import { platformIn } from '@/features/posted/feed-url'

export const metadata: Metadata = { title: 'Feed · brand base' }

export default async function Page({ searchParams }: { searchParams: Promise<{ on?: string }> }) {
  const { on } = await searchParams
  return (
    <OneBrand page="feed">
      <FeedPage on={platformIn(on)} />
    </OneBrand>
  )
}
