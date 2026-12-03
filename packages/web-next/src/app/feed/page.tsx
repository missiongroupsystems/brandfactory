import type { Metadata } from 'next'

import { OneBrand } from '@/features/all-brands/one-brand'
import { InsightsPage } from '@/features/insights/insights-page'
import { fromAddress } from '@/features/insights/views'

export const metadata: Metadata = { title: 'Feed · brand base' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; on?: string }>
}) {
  const { view, on } = await searchParams
  return (
    <OneBrand page="feed">
      <InsightsPage {...fromAddress(new URLSearchParams({ view: view ?? '', on: on ?? '' }))} />
    </OneBrand>
  )
}
