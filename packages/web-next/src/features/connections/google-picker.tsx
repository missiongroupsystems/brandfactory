'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { CheckIcon, ChevronIcon } from '@/components/icons'
import type { Brand } from '@/data/brands'
import { report } from '@/lib/remote'

import {
  type GoogleLocation,
  googleSetup,
  locationsLabel,
  MAX_LOCATIONS,
  pickedIds,
  pickLocations,
  suggestAll,
  useGoogleAccounts,
} from './google'

/**
 * Picks the Google locations (one or more outlets) each brand's reviews come from, from the
 * locations the signed-in Google account manages. One brand: a list of checkboxes, the brand's
 * locations ticked, else every location named for the brand. Several (after Connect on All
 * brands): a row per brand that opens the same list. A dialog on a desktop, a sheet from the
 * bottom on a phone.
 */
export function LocationPicker({
  brands,
  onClose,
  start = null,
}: {
  brands: Brand[]
  onClose: () => void
  /** On All brands: the brand whose row opens first. */
  start?: string | null
}) {
  const [locations, setLocations] = React.useState<GoogleLocation[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [locked, setLocked] = React.useState(false)
  const [picked, setPicked] = React.useState<Record<string, string[]>>({})
  const [open, setOpen] = React.useState<string | null>(start)
  const [saving, setSaving] = React.useState(false)
  const held = useGoogleAccounts()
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
        // Each brand starts on its own locations, else every one named for it.
        const listed = new Set(setup.locations.map((l) => l.id))
        setPicked(
          Object.fromEntries(
            brands.map((b) => {
              const own = (
                b.id === first.id
                  ? pickedIds(setup)
                  : (held[b.id]?.locations ?? []).map((l) => l.id)
              ).filter((id) => listed.has(id))
              return [b.id, own.length ? own : suggestAll(b.name, setup.locations)]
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
      const chosen = locations.filter((l) => picked[b.id]?.includes(l.id))
      if (chosen.length === 0) continue
      try {
        await pickLocations(b.id, chosen)
      } catch {
        failed.push(b.name)
      }
    }
    setSaving(false)
    if (failed.length > 0) report(`Not saved: ${failed.join(', ')}.`)
    onClose()
  }

  const one = brands.length === 1
  const any = brands.some((b) => (picked[b.id]?.length ?? 0) > 0)
  const toggle = (brandId: string, id: string) =>
    setPicked((p) => {
      const was = p[brandId] ?? []
      if (was.includes(id)) return { ...p, [brandId]: was.filter((x) => x !== id) }
      if (was.length >= MAX_LOCATIONS) return p
      return { ...p, [brandId]: [...was, id] }
    })
  const ready = locations !== null && locations.length > 0 && !error && !locked
  // On All brands a brand with none ticked is left as it is; the note says so.
  const none = one ? [] : brands.filter((b) => (picked[b.id]?.length ?? 0) === 0)
  const full = brands.filter((b) => (picked[b.id]?.length ?? 0) >= MAX_LOCATIONS)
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
            {one ? 'Pick the Google locations' : 'Pick each brand’s locations'}
          </h2>
          <p className="text-[13.5px] text-ink-3">
            {one
              ? `${first?.name}’s reviews come from each one you tick.`
              : 'Each brand’s reviews come from each one you tick.'}
          </p>
        </div>

        {error ? (
          <p role="alert" className="text-[13.5px] text-fail-ink">
            {error}
          </p>
        ) : locked ? (
          <p className="text-[13.5px] text-ink-3">
            Only the person who connected Google, or an owner or admin of the company, picks the
            locations.
          </p>
        ) : locations === null ? (
          <p className="text-[13.5px] text-ink-4">Reading the account’s locations…</p>
        ) : locations.length === 0 ? (
          <p className="text-[13.5px] text-ink-3">
            This Google account manages no location. Sign in with the account that manages the
            brand’s Business Profile.
          </p>
        ) : one && first ? (
          <Checklist
            label="Locations"
            locations={locations}
            picked={picked[first.id] ?? []}
            onToggle={(id) => toggle(first.id, id)}
          />
        ) : (
          <ul aria-label="Brands" className="-mx-1 flex min-h-0 flex-col overflow-y-auto px-1">
            {brands.map((b) => {
              const mine = locations.filter((l) => picked[b.id]?.includes(l.id))
              const expanded = open === b.id
              return (
                <li key={b.id} className="flex shrink-0 flex-col">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setOpen(expanded ? null : b.id)}
                    className="flex min-w-0 items-center gap-3 rounded-[12px] px-1 py-2 text-left transition-colors hover:bg-surface-2 outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)]"
                  >
                    <BrandMark brandId={b.id} size={28} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                      {b.name}
                    </span>
                    <span
                      className={`max-w-[55%] min-w-0 truncate text-[13px] ${mine.length ? 'text-ink-3' : 'text-ink-5'}`}
                    >
                      {locationsLabel(mine) ?? 'None yet'}
                    </span>
                    <span className="shrink-0 pr-1 text-ink-4">
                      <ChevronIcon open={expanded} />
                    </span>
                  </button>
                  {expanded && (
                    <div className="pt-1 pb-2 pl-10">
                      <Checklist
                        nested
                        label={`${b.name}’s locations`}
                        locations={locations}
                        picked={picked[b.id] ?? []}
                        onToggle={(id) => toggle(b.id, id)}
                      />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {ready && (full.length > 0 || none.length > 0) && (
          <div className="flex flex-col gap-1 text-[13px] text-ink-3">
            {full.length > 0 && (
              <p>
                {one ? 'A brand' : full.map((b) => b.name).join(', ')} reads up to {MAX_LOCATIONS}{' '}
                locations.
              </p>
            )}
            {none.length > 0 && (
              <p>
                No location ticked for {none.map((b) => b.name).join(', ')}: Save leaves{' '}
                {none.length === 1 ? 'it' : 'them'} as {none.length === 1 ? 'it is' : 'they are'}.
              </p>
            )}
          </div>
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

/** The account's locations as checkboxes: each one ticked reads into the brand's reviews. */
function Checklist({
  label,
  locations,
  picked,
  onToggle,
  nested = false,
}: {
  /** Inside a brand's row on All brands: the list of brands scrolls, not this list. */
  nested?: boolean
  label: string
  locations: GoogleLocation[]
  picked: string[]
  onToggle: (id: string) => void
}) {
  return (
    <ul
      role="group"
      aria-label={label}
      className={`-mx-1 flex flex-col gap-0.5 px-1 ${nested ? '' : 'min-h-0 overflow-y-auto'}`}
    >
      {locations.map((l) => {
        const on = picked.includes(l.id)
        return (
          <li key={l.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onToggle(l.id)}
              className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)] ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[14px] font-medium">{l.title}</span>
                {l.address && (
                  <span className="truncate text-[12.5px] text-ink-4">{l.address}</span>
                )}
              </span>
              <span
                aria-hidden="true"
                className={`flex size-5 shrink-0 items-center justify-center rounded-[6px] ${on ? 'bg-ink text-page' : 'shadow-[inset_0_0_0_1.5px_var(--line-strong)]'}`}
              >
                {on && <CheckIcon size={9} strokeWidth={2.4} />}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
