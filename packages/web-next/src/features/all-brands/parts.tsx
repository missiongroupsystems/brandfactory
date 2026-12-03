'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { BrandMark } from '@/components/brand-mark'
import { useBrand } from '@/features/schedule/posts-store'

/**
 * "Which brand?": what a write that needs one brand asks on All brands ("New idea", a plan from
 * posts of several brands). A centred card on a wide screen, a sheet on a phone; each brand a row
 * with its logo. A pick, a tap outside or Escape closes it. Arrows move between the brands.
 */
export function BrandPicker({
  title,
  lead,
  brandIds,
  onPick,
  onClose,
}: {
  title: string
  /** One quiet line under the title, when the title alone does not say what happens next. */
  lead?: string
  /** The brands to offer, in the switcher's order; every brand when left out. */
  brandIds?: string[]
  onPick: (brandId: string) => void
  onClose: () => void
}) {
  const { brands } = useBrand()
  const offered = brandIds ? brands.filter((b) => brandIds.includes(b.id)) : brands
  const list = React.useRef<HTMLUListElement>(null)
  const heading = React.useId()
  const close = React.useEffectEvent(onClose)
  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    const opener = document.activeElement as HTMLElement | null
    list.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close()
      const buttons = [...(list.current?.querySelectorAll<HTMLElement>('button') ?? [])]
      const at = buttons.indexOf(document.activeElement as HTMLElement)
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
      // Tab stays on the brands: the card has nothing else to reach.
      if (e.key === 'Tab') e.preventDefault()
      if (step === undefined) return
      e.preventDefault()
      buttons[(at + step + buttons.length) % buttons.length]?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      opener?.focus({ preventScroll: true })
    }
  }, [])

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
        role="dialog"
        aria-modal="true"
        aria-labelledby={heading}
        className="bb-rise max-md:bb-sheet-up relative flex max-h-[min(560px,calc(100svh-48px))] w-[360px] flex-col gap-4 rounded-[22px] bg-page p-6 shadow-sheet max-md:max-h-[85svh] max-md:w-full max-md:rounded-b-none max-md:px-4 max-md:pt-5 max-md:pb-[calc(16px+env(safe-area-inset-bottom))]"
      >
        <div className="flex flex-col gap-1 px-1">
          <h2 id={heading} className="text-[19px] font-medium tracking-[-0.02em]">
            {title}
          </h2>
          {lead && <p className="text-[13.5px] text-ink-3">{lead}</p>}
        </div>
        <ul ref={list} aria-label="Brands" className="-mx-1 flex min-h-0 flex-col overflow-y-auto">
          {offered.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => onPick(b.id)}
                className="flex w-full items-center gap-3.5 rounded-[12px] px-2 py-2 text-left outline-none transition-colors hover:bg-surface-2 focus-visible:bg-surface max-md:py-2.5"
              >
                <BrandMark brandId={b.id} size={36} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[15px] font-medium">{b.name}</span>
                  {b.line && <span className="truncate text-[12.5px] text-ink-4">{b.line}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>,
    document.body,
  )
}

/**
 * Inside All brands: narrows a page to one brand, or shows them all. The calendar's brand row,
 * one choice at a time. It filters this page only; the switcher keeps All brands.
 */
export function BrandFilter({
  value,
  onChange,
}: {
  /** The brand shown, or null for every brand. */
  value: string | null
  onChange: (brandId: string | null) => void
}) {
  const { brands } = useBrand()
  const chip = (on: boolean) =>
    `flex h-8 shrink-0 items-center gap-2 rounded-full text-[13px] whitespace-nowrap transition-[background-color,color] ${on ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:bg-paper hover:text-ink'}`
  return (
    <div
      role="radiogroup"
      aria-label="Brand"
      // A row too wide for the screen scrolls sideways, past the page's edge on a phone.
      className="-mx-10 flex gap-1.5 overflow-x-auto px-10 [scrollbar-width:none] max-md:-mx-4 max-md:px-4 [&::-webkit-scrollbar]:hidden"
    >
      <button
        type="button"
        role="radio"
        aria-checked={value === null}
        onClick={() => onChange(null)}
        className={`${chip(value === null)} px-3.5`}
      >
        All
      </button>
      {brands.map((b) => (
        <button
          key={b.id}
          type="button"
          role="radio"
          aria-checked={value === b.id}
          onClick={() => onChange(b.id)}
          className={`${chip(value === b.id)} pr-3 pl-1`}
        >
          <BrandMark brandId={b.id} size={24} />
          {b.name}
        </button>
      ))}
    </div>
  )
}

/** An item's brand, quietly: its logo and, where there is room, its name. */
export function BrandTag({ brandId, named = true }: { brandId: string; named?: boolean }) {
  const { brands } = useBrand()
  const brand = brands.find((b) => b.id === brandId)
  if (!brand) return null
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-[12px] text-ink-4">
      <BrandMark brandId={brand.id} size={16} label={named ? undefined : brand.name} />
      {named && <span className="truncate">{brand.name}</span>}
    </span>
  )
}
