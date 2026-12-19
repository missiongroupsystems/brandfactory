'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'
import { report } from '@/lib/remote'

import { ReplaceDialog } from './all-connections'
import { SourceMark } from './connect-sheet'
import { accountListsNone, connectGoogleAll, googleOn, useGoogleAccounts } from './google'
import { LocationPicker } from './google-picker'
import { NotAvailable, reasonOf } from './not-available'

/**
 * Connections on All brands, on the core: one Google sign-in for every brand, then each brand's
 * location in one picker. Each brand's row shows the location its reviews come from. A brand that
 * holds an account now is named in a dialog first, since another account clears its location.
 */
export function GoogleAll() {
  const { brands } = useBrand()
  const accounts = useGoogleAccounts()
  const [asking, setAsking] = React.useState(false)
  const [leaving, setLeaving] = React.useState(false)
  const [picking, setPicking] = React.useState<false | { start: string | null }>(false)
  const button = React.useRef<HTMLButtonElement>(null)
  const held = brands.filter((b) => accounts[b.id])
  const placed = held.filter((b) => accounts[b.id]?.location)
  // A brand with an account and no location, whose account lists no location at all: a quiet
  // "No location" in place of a red call to pick. Kept per brand and account, so another sign-in
  // asks again. Each account's list is read once in the page session (`accountListsNone`).
  const bare = held.filter((b) => !accounts[b.id]?.location)
  const bareKey = JSON.stringify(bare.map((b) => [b.id, accounts[b.id]?.name ?? '']))
  const [nothing, setNothing] = React.useState<ReadonlySet<string>>(new Set())
  React.useEffect(() => {
    let live = true
    for (const [id, name] of JSON.parse(bareKey) as [BrandId, string][]) {
      accountListsNone(id, name).then(
        (none) => {
          if (live && none) setNothing((was) => new Set(was).add(`${id}\n${name}`))
        },
        // The list did not load: the row keeps its call to pick.
        () => undefined,
      )
    }
    return () => {
      live = false
    }
  }, [bareKey])
  const summary =
    held.length === 0
      ? 'One sign-in for every brand'
      : `${placed.length} of ${brands.length} brands read their reviews`

  function start() {
    setAsking(false)
    setLeaving(true)
    connectGoogleAll(brands.map((b) => b.id)).catch((err: unknown) => {
      setLeaving(false)
      window.setTimeout(() => button.current?.focus())
      report(err instanceof Error && err.message ? err.message : 'That did not work.')
    })
  }

  return (
    <>
      <section aria-label="Google Business Profile" className="flex flex-col gap-3">
        <div className="flex flex-col rounded-[18px] bg-page shadow-[0_0_0_1px_var(--line)]">
          {/* On a phone the two buttons go under the name, so the name is never cut. */}
          <div className="flex flex-wrap items-center gap-3.5 px-4 py-3.5 max-md:gap-3 max-md:px-3.5">
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-surface ${held.length ? 'text-ink' : 'text-ink-4'}`}
            >
              <SourceMark source="gbp" size={16} />
            </span>
            <span className="flex min-w-[180px] flex-1 flex-col gap-0.5">
              <span className="truncate text-[14.5px] font-medium">Google Business Profile</span>
              <span className="truncate text-[12.5px] text-ink-4">{summary}</span>
            </span>
            {!googleOn() ? (
              <NotAvailable reason={reasonOf('Google Business Profile')} />
            ) : (
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {held.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPicking({ start: null })}
                    className="h-8 rounded-full px-3 text-[12.5px] font-medium text-ink-2 transition-colors hover:text-ink"
                  >
                    Locations
                  </button>
                )}
                <button
                  ref={button}
                  type="button"
                  aria-label={
                    leaving
                      ? 'Connecting…'
                      : `${held.length ? 'Change' : 'Connect'} Google Business Profile on every brand`
                  }
                  disabled={leaving}
                  onClick={() => (held.length > 0 ? setAsking(true) : start())}
                  className="bb-press h-8 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper disabled:opacity-60"
                >
                  {leaving ? 'Connecting…' : held.length ? 'Change' : 'Connect'}
                </button>
              </span>
            )}
          </div>
          <ul
            aria-label="Each brand’s location"
            className="flex flex-col border-t border-line px-4 py-1.5"
          >
            {brands.map((b) => {
              const a = accounts[b.id]
              const none = !!a && nothing.has(`${b.id}\n${a.name}`)
              return (
                <li key={b.id} className="flex min-w-0 items-center gap-3 py-2">
                  <BrandMark brandId={b.id} size={22} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px]">{b.name}</span>
                  {a && !a.location ? (
                    <button
                      type="button"
                      onClick={() => setPicking({ start: b.id })}
                      className={`max-w-[50%] truncate rounded-full text-[12.5px] underline-offset-2 hover:underline outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)] ${none ? 'text-ink-3' : 'text-fail-ink'}`}
                    >
                      {none ? 'No location' : 'Pick locations'}
                    </button>
                  ) : (
                    <span
                      className={`max-w-[50%] truncate text-[12.5px] ${a ? 'text-ink-3' : 'text-ink-5'}`}
                    >
                      {a?.location ?? 'Not connected'}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>
      {asking && (
        <ReplaceDialog
          title="Replace Google Business Profile?"
          lead="Another account clears their locations."
          brands={held.map((b) => ({
            id: b.id,
            name: b.name,
            account: accounts[b.id]?.name ?? null,
          }))}
          onCancel={() => setAsking(false)}
          onConfirm={start}
        />
      )}
      {picking && (
        <LocationPicker brands={held} start={picking.start} onClose={() => setPicking(false)} />
      )}
    </>
  )
}
