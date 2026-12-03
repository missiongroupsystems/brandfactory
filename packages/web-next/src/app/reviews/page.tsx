import { redirect } from 'next/navigation'

import { inboxUrl, lookOf } from '@/features/inbox/inbox-view'

/** Reviews became a view of the Inbox: an old link lands on the Inbox's reviews. */
export default async function Page({ searchParams }: { searchParams: Promise<{ look?: string }> }) {
  const { look } = await searchParams
  redirect(inboxUrl('reviews', lookOf(look)))
}
