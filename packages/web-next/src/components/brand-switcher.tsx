'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as React from 'react'

import { NewBrandForm } from '@/features/brand/new-brand-form'
import { setConnectionsAll, useConnectionsAll } from '@/features/connections/connections-all'
import { useConnections } from '@/features/connections/connections-store'
import { setReviewsAll, useReviewsAll } from '@/features/reviews/reviews-all'
import { setCalendarPlace, useCalendarPlace } from '@/features/schedule/calendar-view'
import { useBrand } from '@/features/schedule/posts-store'

import { BrandMark } from './brand-mark'
import { CheckIcon, ChevronIcon, PlusIcon } from './icons'

/**
 * The header pill: shows the current brand and opens a menu to switch to another. On the
 * calendar of a wide screen it also offers every brand at once, "All brands", and on Connections
 * (one Pinterest account for every brand) and Inbox (every brand's messages and Google reviews) on
 * any screen.
 */
export function BrandSwitcher() {
  const { brand, brands, setBrandId, companies, addBrand } = useBrand()
  const pathname = usePathname()
  const onCalendar = pathname === '/'
  const onConnections = pathname === '/brand/connections'
  const onInbox = pathname === '/inbox'
  // A phone's calendar shows one brand: the row is hidden there, not on Connections or Inbox.
  const offerAll = (onCalendar || onConnections || onInbox) && brands.length > 1
  // Each page keeps its own All brands: the calendar's does not carry over to Connections.
  const calendarAll = useCalendarPlace().all
  const connectionsAll = useConnectionsAll()
  const reviewsAll = useReviewsAll()
  const all = (onConnections ? connectionsAll : onInbox ? reviewsAll : calendarAll) && offerAll
  const setAll = (on: boolean) =>
    onConnections
      ? setConnectionsAll(on)
      : onInbox
        ? setReviewsAll(on)
        : setCalendarPlace({ all: on })
  // "All brands" takes the first place in the menu; the brands follow it.
  const lead = offerAll ? 1 : 0
  const attention = Object.values(useConnections(brand.id)).includes('attention')
  const [open, setOpen] = React.useState(false)
  const [adding, setAdding] = React.useState(false)
  // Only an owner or an admin of a company adds a brand; the item takes one place in the menu.
  const canAdd = companies.length > 0
  const links = lead + brands.length + (canAdd ? 1 : 0)
  const root = React.useRef<HTMLDivElement>(null)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const items = React.useRef<Array<HTMLElement | null>>([])

  const close = React.useCallback((refocus: boolean) => {
    setOpen(false)
    if (refocus) trigger.current?.focus()
  }, [])

  React.useEffect(() => {
    if (!open) return
    // Focus the current brand, so arrows move from where the user is. "All brands" is hidden on
    // a phone: there the brand on screen takes the focus.
    const first = items.current[0]
    const allShown = all && first != null && shown(first)
    items.current[allShown ? 0 : lead + brands.findIndex((b) => b.id === brand.id)]?.focus()
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) close(false)
    }
    window.addEventListener('pointerdown', onPointer)
    return () => window.removeEventListener('pointerdown', onPointer)
    // A brand change always closes the menu first, so it never re-runs this while open.
  }, [open, close, brands, brand.id, all, lead])

  function onMenuKey(e: React.KeyboardEvent) {
    const list = items.current.filter((el): el is HTMLElement => el !== null && shown(el))
    const at = list.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => list[(i + list.length) % list.length]?.focus()
    if (e.key === 'Escape') close(true)
    else if (e.key === 'Tab') close(false)
    else if (e.key === 'ArrowDown') go(at + 1)
    else if (e.key === 'ArrowUp') go(at - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(list.length - 1)
    else return
    if (e.key !== 'Tab') e.preventDefault()
  }

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={all ? 'All brands. Switch brand' : `Brand: ${brand.name}. Switch brand`}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={`flex h-9 items-center gap-2.5 rounded-[10px] whitespace-nowrap pr-3 pl-1 text-sm font-medium transition-colors hover:bg-paper ${open ? 'bg-paper' : 'bg-surface'}`}
      >
        {/* A phone's calendar shows one brand, so its pill names that brand. */}
        {all && !onCalendar ? (
          <>
            <Stack brandIds={brands.map((b) => b.id)} />
            <span>All brands</span>
          </>
        ) : all ? (
          <>
            <span className="max-md:hidden">
              <Stack brandIds={brands.map((b) => b.id)} />
            </span>
            <span className="md:hidden">
              <BrandMark brandId={brand.id} />
            </span>
            <span className="max-md:hidden">All brands</span>
            <span className="md:hidden">{brand.name}</span>
          </>
        ) : (
          <>
            <BrandMark brandId={brand.id} />
            <span>{brand.name}</span>
          </>
        )}
        <span className="-ml-0.5 text-ink-4">
          <ChevronIcon open={open} />
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Switch brand"
          tabIndex={-1}
          onKeyDown={onMenuKey}
          className="bb-menu absolute top-11 right-0 z-30 flex w-[232px] origin-top-right flex-col rounded-[12px] bg-page p-1.5 shadow-pop"
        >
          <span className="px-2.5 pt-2 pb-1.5 font-mono text-[10.5px] tracking-[0.06em] text-ink-4">
            BRANDS
          </span>
          {offerAll && (
            <button
              ref={(el) => {
                items.current[0] = el
              }}
              type="button"
              role="menuitemradio"
              aria-checked={all}
              tabIndex={-1}
              onClick={() => {
                close(true)
                setAll(true)
              }}
              className={`flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-left text-[14px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface ${onCalendar ? 'max-md:hidden' : ''}`}
            >
              <Stack brandIds={brands.map((b) => b.id)} />
              <span className="flex-1 truncate">All brands</span>
              <span className={`text-ink transition-opacity ${all ? 'opacity-100' : 'opacity-0'}`}>
                <CheckIcon size={13} />
              </span>
            </button>
          )}
          {brands.map((b, i) => {
            const current = b.id === brand.id && !all
            return (
              <button
                key={b.id}
                ref={(el) => {
                  items.current[lead + i] = el
                }}
                type="button"
                role="menuitemradio"
                aria-checked={current}
                tabIndex={-1}
                onClick={() => {
                  close(true)
                  if (all) setAll(false)
                  if (b.id !== brand.id) setBrandId(b.id)
                }}
                className="flex items-center gap-3 rounded-[10px] px-2 py-1.5 text-left text-[14px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface"
              >
                <BrandMark brandId={b.id} />
                <span className="flex-1 truncate">{b.name}</span>
                <span
                  className={`text-ink transition-opacity ${current ? 'opacity-100' : 'opacity-0'}`}
                >
                  <CheckIcon size={13} />
                </span>
              </button>
            )
          })}
          {canAdd && (
            <button
              ref={(el) => {
                items.current[lead + brands.length] = el
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                close(false)
                setAdding(true)
              }}
              className="flex items-center gap-2.5 rounded-[8px] px-2 py-[7px] text-left text-[13.5px] text-ink-3 transition-colors outline-none hover:bg-surface-2 hover:text-ink focus-visible:bg-surface"
            >
              <span className="flex size-6 shrink-0 items-center justify-center">
                <PlusIcon size={13} />
              </span>
              Add brand
            </button>
          )}
          <span aria-hidden="true" className="mx-2 my-1.5 h-px bg-line" />
          {/* The current brand's voice, colours and files: not a daily page, so it lives here. */}
          <Link
            ref={(el) => {
              items.current[links] = el
            }}
            href="/brand"
            role="menuitem"
            tabIndex={-1}
            onClick={() => close(false)}
            className="flex items-center justify-between rounded-[8px] px-2.5 py-[7px] text-[13.5px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface"
          >
            Brand kit
            <span className="text-[12px] text-ink-4">{brand.name}</span>
          </Link>
          {/* What the brand has linked; a dot when something needs signing in again. */}
          <Link
            ref={(el) => {
              items.current[links + 1] = el
            }}
            href="/brand/connections"
            role="menuitem"
            tabIndex={-1}
            onClick={() => close(false)}
            className="flex items-center justify-between rounded-[8px] px-2.5 py-[7px] text-[13.5px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface"
          >
            Connections
            {attention && (
              <span aria-label="Needs attention" className="size-1.5 rounded-full bg-fail" />
            )}
          </Link>
        </div>
      )}
      {adding && (
        <NewBrandForm companies={companies} onAdd={addBrand} onClose={() => setAdding(false)} />
      )}
    </div>
  )
}

/** False for a row the screen hides ("All brands" on a phone): the arrows skip it. */
const shown = (el: HTMLElement) => getComputedStyle(el).display !== 'none'

/** Up to three brands' logos, overlapping, for "All brands": the same size as one brand's. */
function Stack({ brandIds }: { brandIds: string[] }) {
  const shown = brandIds.slice(0, 3)
  return (
    <span aria-hidden="true" className="relative flex h-7 w-7 shrink-0 items-center">
      {shown.map((id, i) => (
        <span
          key={id}
          className="absolute rounded-full shadow-[0_0_0_1.5px_var(--page)]"
          style={{ left: i * 6 - (shown.length - 1) * 3 + 3, zIndex: shown.length - i }}
        >
          <BrandMark brandId={id} size={18} />
        </span>
      ))}
    </span>
  )
}
