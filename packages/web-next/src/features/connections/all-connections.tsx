'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { ConnectSheet, SourceMark } from './connect-sheet'
import { GcalAll } from './gcal-row'
import { GoogleAll } from './google-all'
import { usePinterestAccounts } from './connections-store'
import { NotAvailable, notAvailable, reasonOf } from './not-available'
import {
  type BrandAccount,
  notChanged,
  replaced,
  replaceLabel,
  startPinterestAll,
  summary,
  keepSkipped,
  skippedLastTime,
} from './pinterest-all'

/**
 * Connections on All brands: one Pinterest account for every brand, in one sign-in. A brand that
 * holds an account now is named in a dialog first, since its account and boards are cleared. Each
 * brand's own row shows its account, so the person sees which brands changed. The other accounts
 * stay per brand. Simulated in the demo: one pretend sign-in links every brand.
 */
export function AllConnections() {
  const { brands } = useBrand()
  const accounts = usePinterestAccounts()
  const rows: BrandAccount[] = brands.map((b) => ({
    id: b.id,
    name: b.name,
    account: accounts[b.id] ?? null,
  }))
  const [asking, setAsking] = React.useState(false)
  const [signing, setSigning] = React.useState(false)
  const [leaving, setLeaving] = React.useState(false)
  const button = React.useRef<HTMLButtonElement>(null)
  // Change once any brand holds an account, as on Google's card; Connect while none does.
  const held = rows.some((r) => r.account)
  // The brands the last Connect skipped, shown until the page is left or Connect runs again.
  const [skipped, setSkipped] = React.useState(skippedLastTime)
  React.useEffect(() => () => keepSkipped([]), [])
  const left = notChanged(rows, skipped)
  const off = remote && notAvailable('pinterest')

  function start() {
    setAsking(false)
    setSkipped([])
    if (!remote) {
      setSigning(true)
      return
    }
    setLeaving(true)
    // A real sign-in: the browser leaves for Pinterest and comes back to `/connect/pinterest`.
    startPinterestAll(rows.map((r) => r.id)).catch((err: unknown) => {
      setLeaving(false)
      // The dialog gave no focus back: the confirm moved on. Connect takes it again.
      window.setTimeout(() => button.current?.focus())
      report(err instanceof Error && err.message ? err.message : 'That did not work.')
    })
  }

  return (
    <>
      <section aria-label="Pinterest" className="flex flex-col gap-3">
        <div className="flex flex-col rounded-[18px] bg-page shadow-[0_0_0_1px_var(--line)]">
          <div className="flex items-center gap-3.5 px-4 py-3.5 max-md:gap-3 max-md:px-3.5">
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-surface ${held ? 'text-ink' : 'text-ink-4'}`}
            >
              <SourceMark source="pinterest" size={16} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-[14.5px] font-medium">Pinterest</span>
              <span className="truncate text-[12.5px] text-ink-4">{summary(rows)}</span>
            </span>
            {off ? (
              <NotAvailable reason={reasonOf('Pinterest')} />
            ) : (
              <button
                ref={button}
                type="button"
                // The name holds the words it shows, and says it is for every brand.
                aria-label={
                  leaving
                    ? 'Connecting…'
                    : `${held ? 'Change' : 'Connect'} Pinterest on every brand`
                }
                disabled={leaving}
                onClick={() => (replaced(rows).length > 0 ? setAsking(true) : start())}
                className="bb-press h-8 shrink-0 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper disabled:opacity-60"
              >
                {leaving ? 'Connecting…' : held ? 'Change' : 'Connect'}
              </button>
            )}
          </div>
          <ul aria-label="Brands" className="flex flex-col border-t border-line px-4 py-1.5">
            {rows.map((r) => (
              <li key={r.id} className="flex min-w-0 items-center gap-3 py-2">
                <BrandMark brandId={r.id} size={22} />
                <span className="min-w-0 flex-1 truncate text-[13.5px]">{r.name}</span>
                <span
                  className={`max-w-[50%] truncate text-[12.5px] ${r.account ? 'text-ink-3' : 'text-ink-5'}`}
                >
                  {r.account ?? 'Not connected'}
                </span>
              </li>
            ))}
          </ul>
        </div>
        {left.length > 0 && (
          <p className="px-1 text-[12.5px] text-fail-ink">
            Not changed: {left.map((b) => b.name).join(', ')}
          </p>
        )}
      </section>
      {/* Google Business Profile, on the core: one sign-in, then each brand's location. */}
      {remote && <GoogleAll />}
      {/* Google Calendar: one sign-in, then each brand's calendars. */}
      <GcalAll />
      {asking && (
        <ReplaceDialog
          brands={replaced(rows)}
          onCancel={() => setAsking(false)}
          onConfirm={start}
        />
      )}
      {signing && (
        <ConnectSheet
          source="pinterest"
          everyBrand
          onClose={() => {
            setSigning(false)
            // The sheet opened from the closed dialog, so it has no opener: Connect takes the focus.
            window.setTimeout(() => button.current?.focus())
          }}
        />
      )}
    </>
  )
}

/**
 * Asks before Connect on All brands replaces the accounts brands hold now: each brand with its
 * logo and the account it loses. A dialog on a desktop, a sheet from the bottom on a phone.
 */
export function ReplaceDialog({
  brands,
  onCancel,
  onConfirm,
  title: heading = 'Replace Pinterest?',
  lead = 'A different account clears their boards.',
}: {
  title?: string
  lead?: string
  brands: BrandAccount[]
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = React.useRef<HTMLButtonElement>(null)
  const confirmRef = React.useRef<HTMLButtonElement>(null)
  // The focus goes back to Connect on a cancel only: a confirm moves on to the sign-in.
  const confirmed = React.useRef(false)
  const cancel = React.useEffectEvent(onCancel)
  const title = React.useId()

  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    // Cancel takes the focus: the confirm clears accounts.
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
      // Tab stays on the dialog's two buttons.
      if (e.key !== 'Tab') return
      const [first, last] = [cancelRef.current, confirmRef.current]
      const at = document.activeElement
      if (e.shiftKey ? at === first || at === document.body : at === last) {
        e.preventDefault()
        ;(e.shiftKey ? last : first)?.focus()
      } else if (at !== first && at !== last) {
        e.preventDefault()
        first?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      if (!confirmed.current) opener?.focus()
    }
  }, [])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 max-md:items-end max-md:p-0">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onCancel}
        className="bb-fade absolute inset-0 bg-ink/30"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={title}
        className="bb-rise max-md:bb-sheet-up relative flex max-h-[min(640px,calc(100svh-48px))] w-[440px] flex-col gap-5 rounded-[22px] bg-page p-7 shadow-sheet max-md:max-h-[85svh] max-md:w-full max-md:rounded-b-none max-md:px-5 max-md:pt-6 max-md:pb-[calc(20px+env(safe-area-inset-bottom))]"
      >
        <div className="flex flex-col gap-1.5">
          <h2 id={title} className="text-[19px] font-medium tracking-[-0.02em]">
            {heading}
          </h2>
          <p className="text-[13.5px] text-ink-3">{lead}</p>
        </div>
        <ul aria-label="Brands" className="-mx-1 flex min-h-0 flex-col overflow-y-auto px-1">
          {brands.map((b) => (
            <li key={b.id} className="flex min-w-0 items-center gap-3 py-2">
              <BrandMark brandId={b.id} size={28} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{b.name}</span>
              {b.account && (
                <span className="max-w-[50%] truncate text-[12.5px] text-ink-4">{b.account}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-end gap-1 max-md:flex-col-reverse max-md:items-stretch max-md:gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="h-10 rounded-full px-4 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink max-md:h-12 max-md:text-[14px]"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={() => {
              confirmed.current = true
              onConfirm()
            }}
            className="bb-press flex h-10 items-center justify-center rounded-full bg-ink px-5 text-[13px] font-medium text-page hover:opacity-85 max-md:h-12 max-md:text-[14px]"
          >
            {replaceLabel(brands.length)}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
