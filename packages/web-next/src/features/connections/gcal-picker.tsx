'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { CheckIcon } from '@/components/icons'
import type { Brand } from '@/data/brands'
import { sourcesOf } from '@/features/schedule/calendar-sources'
import { report } from '@/lib/remote'

import { type GcalSetup, gcalSetup, MAX_CALENDARS, pickCalendars, suggestCalendars } from './gcal'

/** A failure as one line: the server's words, or a plain line when it gave none. */
const messageOf = (err: unknown) =>
  err instanceof Error && err.message.trim() ? err.message : 'That did not work. Try again.'

/**
 * Picks the Google calendars each brand reads, from the calendars the signed-in Google account
 * reads. One brand: a list to tick, the brand's own calendars ticked. Several (after Connect on
 * All brands): each brand with the calendars as chips, each brand's own (or the closest names)
 * on. A dialog on a desktop, a sheet from the bottom on a phone.
 */
export function CalendarPicker({ brands, onClose }: { brands: Brand[]; onClose: () => void }) {
  // Each brand's own setup: brands may link different Google accounts, each with its calendars.
  const [setups, setSetups] = React.useState<Record<string, GcalSetup> | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [failures, setFailures] = React.useState<Record<string, string>>({})
  const [picked, setPicked] = React.useState<Record<string, string[]>>({})
  const [saving, setSaving] = React.useState(false)
  const title = React.useId()
  const root = React.useRef<HTMLDivElement>(null)
  const close = React.useEffectEvent(onClose)
  const first = brands[0]

  React.useEffect(() => {
    let live = true
    // Each brand on its own: one brand's account that fails leaves the others to pick.
    void Promise.allSettled(brands.map((b) => gcalSetup(b.id))).then((all) => {
      if (!live) return
      const ok: Record<string, GcalSetup> = {}
      const failed: Record<string, string> = {}
      all.forEach((r, i) => {
        const b = brands[i]!
        if (r.status === 'fulfilled') ok[b.id] = r.value
        else failed[b.id] = messageOf(r.reason)
      })
      setSetups(ok)
      setFailures(failed)
      if (brands.length === 1 && failed[brands[0]!.id]) setError(failed[brands[0]!.id]!)
      setPicked(
        Object.fromEntries(
          Object.entries(ok).map(([id, setup]) => {
            // Only the calendars the account still lists: one it no longer shows cannot be ticked.
            const own = sourcesOf(id)
              .calendars.map((c) => c.id)
              .filter((c) => setup.calendars.some((x) => x.id === c))
            const name = brands.find((b) => b.id === id)?.name ?? ''
            return [id, own.length > 0 ? own : suggestCalendars(name, setup.calendars)]
          }),
        ),
      )
    })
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

  function toggle(brandId: string, id: string) {
    setPicked((p) => {
      const was = p[brandId] ?? []
      if (was.includes(id)) return { ...p, [brandId]: was.filter((x) => x !== id) }
      if (was.length >= MAX_CALENDARS) return p
      return { ...p, [brandId]: [...was, id] }
    })
  }

  /** The brands this person picks for, with calendars to pick from. */
  const open = brands.filter((b) => setups?.[b.id]?.canPick && setups[b.id]!.calendars.length > 0)
  const locked = brands.filter((b) => setups?.[b.id] && !setups[b.id]!.canPick)

  async function save() {
    if (!setups) return
    setSaving(true)
    const failed: string[] = []
    for (const b of open) {
      const list = setups[b.id]!.calendars
      const ids = (picked[b.id] ?? []).filter((id) => list.some((c) => c.id === id))
      // Reading no calendar is Disconnect, not a pick: the brand keeps what it reads.
      if (ids.length === 0) continue
      try {
        // In the order the person picked them.
        await pickCalendars(
          b.id,
          ids.flatMap((id) => list.filter((c) => c.id === id)),
        )
      } catch {
        failed.push(b.name)
      }
    }
    setSaving(false)
    if (failed.length > 0) report(`Not saved: ${failed.join(', ')}.`)
    onClose()
  }

  const one = brands.length === 1
  const any = open.some((b) => (picked[b.id] ?? []).length > 0)
  // A brand that reads calendars now and would read none: Disconnect does that.
  const emptied = open.filter(
    (b) => (picked[b.id] ?? []).length === 0 && sourcesOf(b.id).calendars.length > 0,
  )
  const onlyLocked = setups !== null && open.length === 0 && locked.length > 0
  const calendarsOf = (b: Brand) => setups?.[b.id]?.calendars ?? []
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
            {one ? 'Pick the calendars' : 'Pick each brand’s calendars'}
          </h2>
          <p className="text-[13.5px] text-ink-3">
            {one
              ? `Their events show on ${first?.name}’s calendar. Brand Base only reads them.`
              : 'Their events show on each brand’s calendar. Brand Base only reads them.'}
          </p>
        </div>

        {error !== null ? (
          <p role="alert" className="text-[13.5px] text-fail-ink">
            {error}
          </p>
        ) : setups === null ? (
          <p className="text-[13.5px] text-ink-4">Reading the account’s calendars…</p>
        ) : one && onlyLocked ? (
          <p className="text-[13.5px] text-ink-3">
            Only the person who connected Google Calendar, or an owner or admin of the company,
            picks the calendars.
          </p>
        ) : one && first && open.length === 0 ? (
          <p className="text-[13.5px] text-ink-3">This Google account reads no calendar.</p>
        ) : one && first ? (
          <ul
            aria-label="Calendars"
            className="-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1"
          >
            {calendarsOf(first).map((c) => {
              const on = (picked[first.id] ?? []).includes(c.id)
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(first.id, c.id)}
                    className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2.5 text-left transition-colors ${on ? 'bg-surface' : 'hover:bg-surface-2'}`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: c.colour ?? 'var(--ink-5)' }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                      {c.name}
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
        ) : (
          <ul
            aria-label="Brands"
            className="-mx-1 flex min-h-0 flex-col gap-4 overflow-y-auto px-1"
          >
            {brands.map((b) => (
              <li key={b.id} className="flex flex-col gap-2">
                <span className="flex items-center gap-2.5 text-[14px] font-medium">
                  <BrandMark brandId={b.id} size={22} />
                  {b.name}
                </span>
                {failures[b.id] ? (
                  <p className="text-[12.5px] text-fail-ink">
                    {b.name}: {failures[b.id]}
                  </p>
                ) : !setups[b.id]?.canPick ? (
                  <p className="text-[12.5px] text-ink-4">
                    {b.name}: only the person who connected it, or an owner or admin, picks.
                  </p>
                ) : calendarsOf(b).length === 0 ? (
                  <p className="text-[12.5px] text-ink-4">This Google account reads no calendar.</p>
                ) : (
                  <span
                    role="group"
                    aria-label={`${b.name}’s calendars`}
                    className="flex flex-wrap gap-1.5"
                  >
                    {calendarsOf(b).map((c) => {
                      const on = (picked[b.id] ?? []).includes(c.id)
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggle(b.id, c.id)}
                          className={`flex h-8 max-w-full items-center gap-1.5 rounded-full px-3 text-[12.5px] transition-colors ${on ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:bg-paper'}`}
                        >
                          <span
                            aria-hidden="true"
                            className="size-2 shrink-0 rounded-full"
                            style={{ background: c.colour ?? 'var(--ink-5)' }}
                          />
                          <span className="truncate">{c.name}</span>
                        </button>
                      )
                    })}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {emptied.length > 0 && (
          <p className="text-[12.5px] text-ink-4">
            {one ? '' : `${emptied.map((b) => b.name).join(', ')}: `}Disconnect Google Calendar to
            read none.
          </p>
        )}

        <div className="flex items-center justify-end gap-1 max-md:flex-col-reverse max-md:items-stretch max-md:gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full px-4 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink max-md:h-12 max-md:text-[14px]"
          >
            {error !== null || open.length === 0 ? 'Close' : 'Later'}
          </button>
          {error === null && open.length > 0 && (
            <button
              type="button"
              disabled={!any || saving || (one && emptied.length > 0)}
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
