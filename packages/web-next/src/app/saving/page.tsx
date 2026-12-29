import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SavingPage } from '@/features/ideate/saving-page'
import { remote } from '@/lib/remote'

export const metadata: Metadata = { title: 'Save by DM · brand base' }

// The static demo has no account to share to.
export default function Page() {
  if (!remote) notFound()
  return <SavingPage />
}
