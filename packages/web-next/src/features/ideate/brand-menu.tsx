import * as React from 'react'

import { BrandMark, BrandStack } from '@/components/brand-mark'
import { CheckIcon, ChevronIcon, SearchIcon } from '@/components/icons'

/** With this many brands or fewer, all are in sight and there is nothing to search. */
const SEARCH_OVER = 7
/** The rows' height: it ends across a row, so a longer list shows there is more. */
const TALL = 264
/** What the list takes beside its rows: the search, its padding, the gaps. */
const AROUND = 80

type Brand = { id: string; name: string }

/**
 * A pill that says which brands, and opens a list of them with their logos: one brand or any
 * (`many` off), or every brand or the ones ticked. The list scrolls, and a company with many
 * brands gets a search; what is picked comes first as it opens. Each press is kept at once.
 */
export function BrandMenu({
  label,
  brands,
  picked,
  every,
  many = false,
  onPick,
}: {
  /** What the choice is for, to a screen reader. */
  label: string
  brands: Brand[]
  /** The brands picked; null for every one. */
  picked: string[] | null
  /** The words for every brand. */
  every: string
  many?: boolean
  /** Answers whether the choice was kept. */
  onPick: (to: string[] | null) => Promise<boolean>
}) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState('')
  /** What is ticked while the last press is on its way. */
  const [pressed, setPressed] = React.useState<{ to: string[] | null } | null>(null)
  const [order, setOrder] = React.useState<Brand[]>(brands)
  const root = React.useRef<HTMLDivElement>(null)
  const trigger = React.useRef<HTMLButtonElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const id = React.useId()
  const now = pressed ? pressed.to : picked
  const latest = React.useRef(0)
  /** Which way the list opens, and how tall its rows may be. */
  const [place, setPlace] = React.useState({ up: false, tall: TALL })

  React.useEffect(() => {
    if (!open) return
    const box = list.current
    box?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true })
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        trigger.current?.focus()
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const all = [...(box?.querySelectorAll<HTMLElement>('input, button') ?? [])]
        const at = all.indexOf(document.activeElement as HTMLElement)
        all[(at + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      } else return
      e.preventDefault()
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function toggle() {
    if (!open) {
      const on = (b: Brand) => now?.includes(b.id) ?? false
      setOrder([...brands.filter(on), ...brands.filter((b) => !on(b))])
      setQuery('')
      // Where the screen has the room: above the pill when it is low, clear of the phone's dock.
      const at = trigger.current!.getBoundingClientRect()
      const dock = window.innerWidth < 768 ? 96 : 0
      const below = window.innerHeight - at.bottom - dock
      const above = at.top - 64
      const up = below < TALL + AROUND && above > below
      setPlace({ up, tall: Math.max(120, Math.min(TALL, (up ? above : below) - AROUND)) })
    }
    setOpen(!open)
  }

  function choose(to: string[] | null) {
    const turn = ++latest.current
    setPressed({ to })
    // The settings read after it say the same, or what the server kept when it refused.
    void onPick(to).then(() => {
      if (turn === latest.current) setPressed(null)
    })
    if (!many) {
      setOpen(false)
      trigger.current?.focus()
    }
  }

  const words = query.trim().toLowerCase()
  const shown = order.filter((b) => b.name.toLowerCase().includes(words))
  const one = now?.length === 1 ? brands.find((b) => b.id === now[0]) : undefined
  const said = !now ? every : one ? one.name : `${now.length} brands`

  return (
    <div
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false)
      }}
      className="relative max-w-[55%] shrink-0"
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`${label}: ${said}`}
        onClick={toggle}
        className={`flex h-9 max-w-full items-center gap-2 rounded-full pr-3.5 text-[13px] font-medium text-ink-2 transition-colors outline-none hover:text-ink focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)] ${now ? 'pl-1.5' : 'pl-3.5'} ${open ? 'bg-surface-2' : 'bg-surface'}`}
      >
        {one ? (
          <BrandMark brandId={one.id} size={24} />
        ) : (
          now && <BrandStack brandIds={brands.map((b) => b.id).filter((b) => now.includes(b))} />
        )}
        <span className="truncate">{said}</span>
        <span className="text-ink-4">
          <ChevronIcon size={8} open={open} />
        </span>
      </button>
      {open && (
        <div
          ref={list}
          id={id}
          role="group"
          aria-label={label}
          tabIndex={-1}
          className={`bb-menu absolute right-0 z-30 flex w-[264px] flex-col rounded-[14px] bg-page p-1.5 shadow-pop outline-none ${place.up ? 'bottom-11 origin-bottom-right' : 'top-11 origin-top-right'}`}
        >
          {brands.length > SEARCH_OVER && (
            <label className="mb-1 flex h-9 items-center gap-2 rounded-[10px] bg-surface px-2.5 text-ink-4">
              <SearchIcon size={13} />
              <input
                aria-label="Search brands"
                placeholder="Search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-ink-4 max-md:text-[16px]"
              />
            </label>
          )}
          <div
            style={{ maxHeight: place.tall }}
            className="flex flex-col overflow-y-auto overscroll-contain"
          >
            {!words && (
              <Row on={now === null} onClick={() => choose(null)}>
                <BrandStack brandIds={brands.map((b) => b.id)} />
                <span className="flex-1 truncate">{every}</span>
              </Row>
            )}
            {shown.map((b) => {
              const on = now?.includes(b.id) ?? false
              return (
                <Row
                  key={b.id}
                  on={on}
                  onClick={() => {
                    if (!many) return choose([b.id])
                    const to = on ? now!.filter((x) => x !== b.id) : [...(now ?? []), b.id]
                    // The last one stays: none at all is what taking the person off is for.
                    if (to.length > 0) choose(to)
                  }}
                >
                  <BrandMark brandId={b.id} />
                  <span className="flex-1 truncate">{b.name}</span>
                </Row>
              )
            })}
            {shown.length === 0 && (
              <p className="px-2.5 py-2 text-[13px] text-ink-4">No brand by that name.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Row({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="flex min-h-10 shrink-0 items-center gap-3 rounded-[10px] px-2 py-1.5 text-left text-[14px] text-ink transition-colors outline-none hover:bg-surface-2 focus-visible:bg-surface"
    >
      {children}
      <span className={`transition-opacity ${on ? 'opacity-100' : 'opacity-0'}`}>
        <CheckIcon size={13} />
      </span>
    </button>
  )
}
