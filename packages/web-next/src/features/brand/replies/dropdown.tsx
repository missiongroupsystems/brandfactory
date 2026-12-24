'use client'

import * as React from 'react'

import { CheckIcon, ChevronIcon } from '@/components/icons'
import { phoneNav, useMenu } from '@/components/use-menu'

export interface Choice<T extends string | number> {
  value: T
  label: string
  /** A quiet figure at the item's end: a count. */
  note?: string | number
  /** A small picture before the words: a platform's logo. */
  mark?: React.ReactNode
}

/**
 * The page's own picker in place of a native select: a button with the choice and a chevron, and
 * a menu of the choices with a check on the one in use. Up and Down step, Escape closes.
 */
export function Dropdown<T extends string | number>({
  label,
  value,
  choices,
  onChange,
  prefix,
  size = 'md',
  align = 'left',
  bare = false,
}: {
  /** The control's name, for a screen reader and a test: "Sentiment". */
  label: string
  value: T
  choices: Choice<T>[]
  onChange: (v: T) => void
  /** Words before the choice on the button: "Sentiment:". */
  prefix?: string
  size?: 'sm' | 'md'
  align?: 'left' | 'right'
  /** Words and a chevron alone, with no edge: a quiet choice in a line of text. */
  bare?: boolean
}) {
  const [open, setOpen] = React.useState(false)
  // The menu opens upward when the box that clips it (a scrolling pane, or the window) has no
  // room for it below the button.
  const [up, setUp] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  function show() {
    const button = root.current?.querySelector<HTMLElement>('[aria-haspopup="menu"]')
    if (button) {
      const rect = button.getBoundingClientRect()
      let floor = window.innerHeight - phoneNav()
      let ceiling = 0
      for (let el = button.parentElement; el; el = el.parentElement) {
        if (/(auto|scroll)/.test(getComputedStyle(el).overflowY)) {
          const box = el.getBoundingClientRect()
          floor = Math.min(floor, box.bottom)
          ceiling = Math.max(ceiling, box.top)
          break
        }
      }
      const tall = choices.length * 36 + 14
      setUp(floor - rect.bottom < tall && rect.top - ceiling > floor - rect.bottom)
    }
    setOpen(true)
  }
  useMenu(
    open,
    React.useCallback(() => setOpen(false), []),
    root,
  )
  // Escape closes this menu only: a form or a page around it keeps its own Escape. The focus
  // going elsewhere (Tab) closes the menu too.
  React.useEffect(() => {
    const node = root.current
    if (!open || !node) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      node.querySelector<HTMLElement>('[aria-haspopup="menu"]')?.focus()
    }
    const away = (e: FocusEvent) => {
      if (!node.contains(e.relatedTarget as Node | null)) setOpen(false)
    }
    node.addEventListener('keydown', key)
    node.addEventListener('focusout', away)
    return () => {
      node.removeEventListener('keydown', key)
      node.removeEventListener('focusout', away)
    }
  }, [open])
  const chosen = choices.find((c) => c.value === value)
  return (
    <div ref={root} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${chosen?.label ?? ''}`}
        // A press keeps the focus where it is: in Safari and Firefox a focus change would close
        // the open menu first, and the press would open it again.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? setOpen(false) : show())}
        // Up or Down on the closed button opens the menu, on the choice in use.
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            show()
          }
        }}
        className={
          bare
            ? 'flex h-11 items-center gap-1.5 text-[14px] whitespace-nowrap text-ink-3'
            : `flex items-center gap-2 rounded-full border bg-page text-ink transition-colors hover:border-line-strong ${open ? 'border-line-strong' : 'border-line'} ${size === 'sm' ? 'h-8 px-3 text-[12.5px]' : 'h-[42px] px-4 text-[14px]'}`
        }
      >
        {prefix && <span className="text-ink-4">{prefix}</span>}
        {chosen?.mark}
        <span className="font-medium">{chosen?.label}</span>
        <span className="text-ink-4">
          <ChevronIcon open={open} size={10} />
        </span>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={label}
          data-side={up ? 'top' : 'bottom'}
          className={`bb-menu absolute z-30 flex min-w-full flex-col rounded-[12px] bg-page p-1 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)] ${up ? 'bottom-[calc(100%+6px)]' : 'top-[calc(100%+6px)]'} ${align === 'right' ? (up ? 'right-0 origin-bottom-right' : 'right-0 origin-top-right') : up ? 'left-0 origin-bottom-left' : 'left-0 origin-top-left'}`}
        >
          {choices.map((c) => (
            <button
              key={c.value}
              type="button"
              role="menuitemradio"
              // A press keeps the focus in the menu, so no focus change closes it first.
              onMouseDown={(e) => e.preventDefault()}
              aria-checked={c.value === value}
              onClick={() => {
                onChange(c.value)
                setOpen(false)
              }}
              className="flex h-9 items-center gap-2.5 rounded-[8px] pr-3 pl-2 text-left text-[13.5px] whitespace-nowrap text-ink transition-colors outline-none hover:bg-surface focus-visible:bg-surface"
            >
              <span className="flex w-3.5 justify-center text-ink">
                {c.value === value && <CheckIcon size={11} />}
              </span>
              {c.mark}
              <span className="flex-1">{c.label}</span>
              {c.note !== undefined && (
                <span className="pl-4 font-mono text-[11px] text-ink-4 tabular-nums">{c.note}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
