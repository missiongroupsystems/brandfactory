'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { keepSkipped } from '@/features/connections/pinterest-all'
import { setAllBrands } from '@/features/all-brands/all-brands'
import { usePickBrand } from '@/features/all-brands/hooks'
import { pinterestFlow } from '@/features/connections/connections-all'
import { loadBrand } from '@/lib/remote'

import { forgetLiveBoard } from './ideas-store'
import { finishPinterest } from './pinterest'

/** The flow kept for the sign-in does not change while this page shows. */
const noChange = () => () => {}

/**
 * Where Pinterest sends the browser back after the sign-in. The code goes to the server with the
 * session, then the moodboard of the brand it started from opens, ready to pick that brand's board.
 * A Connect on All brands comes back to Connections on All brands, which shows each brand's
 * account. Pinterest sends no code when the person declines.
 */
export function PinterestReturn({ code, state }: { code: string | null; state: string | null }) {
  const router = useRouter()
  const setBrandId = usePickBrand()
  const [error, setError] = React.useState<string | null>(
    code && state ? null : 'Pinterest was not connected.',
  )
  const sent = React.useRef(false)
  // A failed Connect on All brands leads back to Connections, not to one brand's moodboard.
  const fromAll = React.useSyncExternalStore(
    noChange,
    () => pinterestFlow() === 'all',
    () => false,
  )

  React.useEffect(() => {
    // Once only: a code works one time, and React runs effects twice in development.
    if (!code || !state || sent.current) return
    sent.current = true
    finishPinterest(code, state)
      .then(async (done) => {
        const brandIds = 'brandIds' in done ? done.brandIds : [done.brandId]
        // Each brand reloads with its new account, and reads its board afresh once one is picked.
        brandIds.forEach(forgetLiveBoard)
        // The accounts are linked whatever a reload does: a brand that does not reload now
        // loads again with the rest later, so the page still moves on.
        await Promise.allSettled(brandIds.map((id) => loadBrand(id)))
        return done
      })
      .then(
        (done) => {
          if ('brandIds' in done) {
            keepSkipped(done.skipped)
            setAllBrands(true)
            router.replace('/brand/connections')
            return
          }
          setBrandId(done.brandId)
          // The moodboard opens on the Pinterest setup, ready to pick the board.
          router.replace('/ideate?setup=pinterest')
        },
        (err: unknown) => {
          const text = err instanceof Error && err.message ? err.message : 'That did not work'
          // The server's words have no full stop: the page ends the sentence.
          setError(
            `${text.charAt(0).toUpperCase()}${text.slice(1)}${/[.!?]$/.test(text) ? '' : '.'}`,
          )
        },
      )
  }, [code, state, router, setBrandId])

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center">
      {error ? (
        <>
          <p className="text-[14px] text-ink-2">{error}</p>
          {fromAll ? (
            <Link
              href="/brand/connections"
              onClick={() => setAllBrands(true)}
              className="text-[13px] font-medium underline"
            >
              Back to Connections
            </Link>
          ) : (
            <Link
              href="/ideate"
              onClick={() => setAllBrands(false)}
              className="text-[13px] font-medium underline"
            >
              Back to the moodboard
            </Link>
          )}
        </>
      ) : (
        <p className="text-[14px] text-ink-4">Connecting Pinterest…</p>
      )}
    </main>
  )
}
