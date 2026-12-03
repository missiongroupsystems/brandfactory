import type { Metadata } from 'next'

import { InboxPage } from '@/features/inbox/inbox-page'
import { viewOf } from '@/features/inbox/inbox-view'

export const metadata: Metadata = { title: 'Inbox · brand base' }

export default async function Page({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams
  return <InboxPage view={viewOf(view)} />
}
