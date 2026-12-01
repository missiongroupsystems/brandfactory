'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { useBrand } from '@/features/schedule/posts-store'
import { loadBrand } from '@/lib/remote'

import { setConnectionsAll } from './connections-all'
import { finishGoogle, googleFlow, openPickerNext } from './google'

/** Google's own reason, in one short line. `access_denied` is the person's own No. */
function reasonOf(declined: string | null): string {
  if (!declined) return ''
  if (declined === 'access_denied') return ' Access was not allowed on Google.'
  return ` Google said: ${declined.slice(0, 200)}`
}

/**
 * Where Google sends the browser back after its sign-in. The code goes to the server with the
 * session; Connections then opens on the brand it started from (or on All brands) with the
 * location picker, since each brand reads one of the account's locations.
 */
export function GoogleReturn({
  code,
  state,
  declined,
}: {
  code: string | null
  state: string | null
  declined: string | null
}) {
  const router = useRouter()
  const { setBrandId } = useBrand()
  const [error, setError] = React.useState<string | null>(
    code && state && !declined
      ? null
      : `Google Business Profile was not connected.${reasonOf(declined)}`,
  )
  const sent = React.useRef(false)

  React.useEffect(() => {
    // Once only: a code works one time, and React runs effects twice in development.
    if (!code || !state || declined || sent.current) return
    sent.current = true
    finishGoogle(code, state)
      .then(async (done) => {
        const brands = done.brandIds ?? (done.brandId ? [done.brandId] : [])
        await Promise.all(brands.map((b) => loadBrand(b).catch(() => undefined)))
        return done
      })
      .then(
        (done) => {
          if (done.brandIds) {
            setConnectionsAll(true)
            openPickerNext('all')
          } else if (done.brandId) {
            setBrandId(done.brandId)
            openPickerNext('brand')
          }
          router.replace('/brand/connections')
        },
        (err: unknown) => {
          const text = err instanceof Error && err.message ? err.message : 'That did not work.'
          setError(text.charAt(0).toUpperCase() + text.slice(1))
        },
      )
  }, [code, state, declined, router, setBrandId])

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center">
      {error ? (
        <>
          <p className="max-w-[420px] text-[14px] text-ink-2">{error}</p>
          <Link
            href="/brand/connections"
            onClick={() => googleFlow() === 'all' && setConnectionsAll(true)}
            className="text-[13px] font-medium underline"
          >
            Back to Connections
          </Link>
        </>
      ) : (
        <p className="text-[14px] text-ink-4">Connecting Google Business Profile…</p>
      )}
    </main>
  )
}
