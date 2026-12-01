'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { CheckIcon } from '@/components/icons'
import type { Brand } from '@/data/brands'
import { report } from '@/lib/remote'

import { type GoogleLocation, googleSetup, pickLocation, suggest } from './google'

/**
 * Picks the Google location each brand's reviews come from, from the locations the signed-in
 * Google account manages. One brand: a list, the closest name ticked. Several (after Connect on
 * All brands): a menu per brand, each set to its closest name. A dialog on a desktop, a sheet from
 * the bottom on a phone.
 */
export function LocationPicker({ brands, onClose }: { brands: Brand[]; onClose: () => void }) {
  const [locations, setLocations] = React.useState<GoogleLocation[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [locked, setLocked] = React.useState(false)
  const [picked, setPicked] = React.useState<Record<string, string>>({})
  const [saving, setSaving] = React.useState(false)
  const title = React.useId()
  const root = React.useRef<HTMLDivElement>(null)
  const close = React.useEffectEvent(onClose)
  const first = brands[0]

  React.useEffect(() => {
    if (!first) return
    let live = true
    googleSetup(first.id).then(
      (setup) => {
        if (!live) return
        setLocked(!setup.canPick)
        setLocations(setup.locations)
        // Each brand starts on its own location, else the one whose name is closest.
        setPicked(
          Object.fromEntries(
            brands.map((b) => {
              const own = b.id === first.id ? setup.location?.id : undefined
              return [b.id, own ?? suggest(b.name, setup.locations) ?? '']
            }),
          ),
        )
      },
      (err: unknown) => live && setError(err instanceof Error ? err.message : 'That did not work.'),
    )
    return () => {
      live = false
    }
    // The brands are fixed while the picker is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    root.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [])

  async function save() {
    if (!locations) return
    setSaving(true)
    const failed: string[] = []
    for (const b of brands) {
      const loc = locations.find((l) => l.id === picked[b.id])
      if (!loc) continue
      try {
        await pickLocation(b.id, loc)
      } catch {
        failed.push(b.name)
      }
    }
    setSaving(false)
    if (failed.length > 0) report(`Not saved: ${failed.join(', ')}.`)
    onClose()
  }

  const one = brands.length === 1
  const any = brands.some((b) => picked[b.id])
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6 max-md:items-end max-md:p-0">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="bb-fade absolute inset-0 bg-ink/30"
      />
      <div
        ref={root}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title}
        className="bb-rise max-md:bb-sheet-up relative flex max-h-[min(640px,calc(100svh-48px))] w-[440px] flex-col gap-5 rounded-[22px] bg-page p-7 shadow-sheet outline-none max-md:max-h-[85svh] max-md:w-full max-md:rounded-b-none max-md:px-5 max-md:pt-6 max-md:pb-[calc(20px+env(safe-area-inset-bottom))]"
      >
        <div className="flex flex-col gap-1.5">
          <h2 id={title} className="text-[19px] font-medium tracking-[-0.02em]">
            {one ? 'Pick the Google location' : 'Pick each brand’s location'}
          </h2>
          <p className="text-[13.5px] text-ink-3">
            {one ? `${first?.name}’s reviews come from it.` : 'Each brand’s reviews come from it.'}
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-[13.5px] text-fail-ink">
            {error}
          </p>
        ) : locked ? (
          <p className="text-[13.5px] text-ink-3">
            Only the person who connected Google, or an owner or admin of the company, picks the
            location.
          </p>
        ) : locations === null ? (
          <p className="text-[13.5px] text-ink-4">Reading the account’s locations…</p>
        ) : locations.length === 0 ? (
          <p className="text-[13.5px] text-ink-3">
            This Google account manages no location. Sign in with the account that manages the
            brand’s Business Profile.
          </p>
        ) : one && first ? (
          <ul
            role="radiogroup"
            aria-label="Locations"
            className="-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1"
          >
            {locations.map((l) => {
              const on = picked[first.id] === l.id
              return (
                <li key={l.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setPicked({ [first.id]: l.id })}
                    className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[14px] font-medium">{l.title}</span>
                      {l.address && (
                        <span className="truncate text-[12.5px] text-ink-4">{l.address}</span>
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`flex size-5 shrink-0 items-center justify-center rounded-full ${on ? 'bg-ink text-page' : 'shadow-[inset_0_0_0_1.5px_var(--line-strong)]'}`}
                    >
                      {on && <CheckIcon size={9} strokeWidth={2.4} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <ul aria-label="Brands" className="-mx-1 flex min-h-0 flex-col overflow-y-auto px-1">
            {brands.map((b) => (
              <li key={b.id} className="flex min-w-0 items-center gap-3 py-2">
                <BrandMark brandId={b.id} size={28} />
                <label
                  htmlFor={`loc-${b.id}`}
                  className="min-w-0 flex-1 truncate text-[14px] font-medium"
                >
                  {b.name}
                </label>
                <select
                  id={`loc-${b.id}`}
                  value={picked[b.id] ?? ''}
                  onChange={(e) => setPicked((p) => ({ ...p, [b.id]: e.target.value }))}
                  className="h-9 max-w-[55%] min-w-0 rounded-full bg-surface px-3 text-[13px] text-ink outline-none"
                >
                  <option value="">None yet</option>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-end gap-1 max-md:flex-col-reverse max-md:items-stretch max-md:gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full px-4 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink max-md:h-12 max-md:text-[14px]"
          >
            {locations?.length === 0 || error || locked ? 'Close' : 'Later'}
          </button>
          {locations && locations.length > 0 && !error && !locked && (
            <button
              type="button"
              disabled={!any || saving}
              onClick={() => void save()}
              className="bb-press flex h-10 items-center justify-center rounded-full bg-ink px-5 text-[13px] font-medium text-page hover:opacity-85 disabled:opacity-40 max-md:h-12 max-md:text-[14px]"
            >
              {saving ? 'Saving…' : 'Save'}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
