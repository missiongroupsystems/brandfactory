import type { Metadata } from 'next'

import { type Look, RosterPage } from '@/features/roster/roster-page'

export const metadata: Metadata = { title: 'Creators · brand base' }

/** `?look=b` or `?look=c` shows a layout under review; anything else is look a. */
export default async function Page({ searchParams }: { searchParams: Promise<{ look?: string }> }) {
  const { look } = await searchParams
  const shown: Look = look === 'b' || look === 'c' ? look : 'a'
  return <RosterPage look={shown} />
}
