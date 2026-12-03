import type { Metadata } from 'next'

import { OneBrand } from '@/features/all-brands/one-brand'
import { InboxPage } from '@/features/inbox/inbox-page'

export const metadata: Metadata = { title: 'Inbox · brand base' }

export default function Page() {
  return (
    <OneBrand page="inbox">
      <InboxPage />
    </OneBrand>
  )
}
