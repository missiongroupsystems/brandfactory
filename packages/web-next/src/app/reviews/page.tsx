import { redirect } from 'next/navigation'

import { inboxUrl } from '@/features/inbox/inbox-view'

/** Reviews became a view of the Inbox, its first: an old link lands on the Inbox's reviews. */
export default function Page() {
  redirect(inboxUrl('reviews'))
}
