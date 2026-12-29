'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'

import { CONTACT } from '@/components/legal'
import type { BrandId } from '@/data/brands'
import { usePickBrand } from '@/features/all-brands/hooks'
import { SAVING_KEY } from '@/features/ideate/capture'
import { Face } from '@/features/ideate/face'

import { finishMeta, type MetaPage, pickPage, pickSaving } from './make'

const notGiven = (missing: string[]) =>
  `Facebook did not give brand base these permissions: ${missing.join(', ')}. Ask the Meta app admin to add them, then connect again.`

type Found = { brandId: BrandId; choice: string; pages: MetaPage[]; saves?: boolean }

/**
 * Where Facebook's sign-in sends the browser back. The code goes to the server with the session,
 * which answers with the person's Pages. One Page links at once; with several, the person picks the
 * brand's. The Page's Instagram account comes with it. Then Connections opens on that brand. A
 * declined or failed sign-in shows Facebook's reason here.
 */
export function MetaReturn({
  code,
  state,
  declined,
}: {
  code: string | null
  state: string | null
  declined: string | null
}) {
  const router = useRouter()
  const setBrandId = usePickBrand()
  const [error, setError] = React.useState<string | null>(
    code && state && !declined
      ? null
      : `Facebook was not connected.${declined ? ` ${declined.slice(0, 200)}` : ''}`,
  )
  const [found, setFound] = React.useState<Found | null>(null)
  // Before the server answers, and when it refuses, this tab knows which sign-in it started.
  const started = React.useSyncExternalStore(
    () => () => undefined,
    () => sessionStorage.getItem(SAVING_KEY) !== null,
    () => false,
  )
  const [told, setTold] = React.useState<boolean | null>(null)
  const saves = told ?? started
  const [picking, setPicking] = React.useState(false)
  const sent = React.useRef(false)

  const fail = React.useCallback((err: unknown) => {
    const text = err instanceof Error && err.message ? err.message : 'That did not work.'
    setError(text.charAt(0).toUpperCase() + text.slice(1))
  }, [])

  const pick = React.useCallback(
    (got: Found, pageId: string) => {
      setPicking(true)
      if (got.saves) {
        // A save account of the brand's company: back to its page, where the trusted senders are.
        pickSaving(got.choice, pageId).then(({ saves, webhooks }) => {
          setBrandId(got.brandId)
          if (webhooks) {
            router.replace('/saving')
          } else {
            setError(
              `@${saves} is added, but posts shared to it will not save yet. Write to ${CONTACT} to turn it on.`,
            )
          }
        }, fail)
        return
      }
      pickPage(got.brandId, got.choice, pageId).then(
        ({ webhooks, missing, instagramRefused, instagram }) => {
          setBrandId(got.brandId)
          const notes = [
            // One Page links with no list to pick from, so nothing has said this yet. Meta leaves
            // the account out both when the Page has none and when it was not ticked; a missing
            // permission says so itself, below.
            !instagram &&
              got.pages.length === 1 &&
              !got.pages[0]!.igUsername &&
              !missing.includes('instagram_basic') &&
              'Facebook is connected, but no Instagram account came with its Page. Connect again and tick the account on Facebook’s screens, or first link a business or creator account to the Page.',
            instagramRefused &&
              `Facebook is connected, but Instagram is not: ${instagramRefused.replace(/\.$/, '')}.`,
            // A missing permission is the reason the comments and DMs do not come: say that one.
            missing.length > 0
              ? notGiven(missing)
              : webhooks === false &&
                `Facebook is connected and can post, but its comments and DMs will not reach the Inbox yet. Write to ${CONTACT} to turn them on.`,
          ].filter((n): n is string => Boolean(n))
          if (notes.length > 0) setError(notes.join('\n'))
          else router.replace('/brand/connections')
        },
        fail,
      )
    },
    [fail, router, setBrandId],
  )

  React.useEffect(() => {
    // Once only: a code works one time, and React runs effects twice in development.
    if (!code || !state || declined || sent.current) return
    sent.current = true
    finishMeta(code, state).then((got) => {
      setTold(got.saves === true)
      if (got.pages.length === 1) pick(got, got.pages[0]!.id)
      else setFound(got)
    }, fail)
  }, [code, state, declined, fail, pick])

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-3 px-4 text-center">
      {error ? (
        <>
          {error.split('\n').map((line) => (
            <p key={line} className="max-w-[420px] text-[14px] text-ink-2">
              {line}
            </p>
          ))}
          <Link
            href={saves ? '/saving' : '/brand/connections'}
            className="text-[13px] font-medium underline"
          >
            {saves ? 'Back to Save by DM' : 'Back to Connections'}
          </Link>
        </>
      ) : found && !picking ? (
        <>
          <p className="text-[14px] text-ink-2">
            {saves ? 'Which account takes shared posts?' : 'Which Page is this brand’s?'}
          </p>
          <ul className="flex w-full max-w-[360px] flex-col rounded-[18px] bg-page shadow-[0_0_0_1px_var(--line)]">
            {found.pages.map((p) => (
              <li key={p.id} className="border-t border-line first:border-t-0">
                <button
                  type="button"
                  onClick={() => pick(found, p.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface"
                >
                  {saves && <Face handle={p.igUsername ?? p.name} src={p.picture ?? undefined} />}
                  <span className="flex min-w-0 flex-col items-start gap-0.5">
                    <span className="max-w-full truncate text-[14.5px] font-medium">
                      {saves && p.igUsername ? `@${p.igUsername}` : p.name}
                    </span>
                    <span className="max-w-full truncate text-[12.5px] text-ink-4">
                      {saves
                        ? p.name
                        : p.igUsername
                          ? `Instagram @${p.igUsername}`
                          : 'No Instagram account'}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-[14px] text-ink-4">Connecting Facebook…</p>
      )}
    </main>
  )
}
