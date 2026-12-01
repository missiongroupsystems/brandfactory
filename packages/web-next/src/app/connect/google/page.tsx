import type { Metadata } from 'next'

import { GoogleReturn } from '@/features/connections/google-return'

export const metadata: Metadata = { title: 'Google · brand base' }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string
    state?: string
    error?: string
    error_description?: string
  }>
}) {
  const { code, state, error, error_description } = await searchParams
  return (
    <GoogleReturn
      code={code ?? null}
      state={state ?? null}
      declined={!error ? null : error === 'access_denied' ? error : (error_description ?? error)}
    />
  )
}
