import type { Metadata } from 'next'
import * as React from 'react'

import { InsightsPage } from '@/features/insights/insights-page'

export const metadata: Metadata = { title: 'Insights · brand base' }

export default function Page() {
  return (
    <React.Suspense>
      <InsightsPage />
    </React.Suspense>
  )
}
