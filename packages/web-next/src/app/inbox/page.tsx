import type { Metadata } from 'next'

import { InboxPage } from '@/features/inbox/inbox-page'
import { lookOf, viewOf } from '@/features/inbox/inbox-view'

export const metadata: Metadata = { title: 'Inbox · brand base' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; look?: string }>
}) {
  const { view, look } = await searchParams
  return <InboxPage view={viewOf(view)} look={lookOf(look)} />
}
