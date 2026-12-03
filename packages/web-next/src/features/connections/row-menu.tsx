'use client'

import * as React from 'react'

/** Reconnect or disconnect: kept behind one quiet button, since nobody does them often. */
export function RowMenu({
  name,
  reconnect = 'Reconnect',
  onReconnect,
  onDisconnect,
  onSignIn,
}: {
  name: string
  reconnect?: string
  onReconnect: () => void
  onDisconnect: () => void
  /** A new sign-in, beside the main action (Google: another account). */
  onSignIn?: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    function onPointer(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  const item = (label: string, act: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false)
        act()
      }}
      className={`rounded-[8px] px-2.5 py-[7px] text-left text-[13.5px] transition-colors hover:bg-surface-2 ${danger ? 'text-fail-ink' : 'text-ink'}`}
    >
      {label}
    </button>
  )

  return (
    <div ref={root} className="relative -mr-1.5">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More for ${name}`}
        onClick={() => setOpen((o) => !o)}
        className={`flex size-9 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink ${open ? 'bg-surface text-ink' : ''}`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="currentColor">
          <circle cx="2.5" cy="7" r="1.3" />
          <circle cx="7" cy="7" r="1.3" />
          <circle cx="11.5" cy="7" r="1.3" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={`${name} actions`}
          className="bb-menu absolute top-10 right-0 z-30 flex w-[160px] origin-top-right flex-col rounded-[12px] bg-page p-1.5 shadow-pop"
        >
          {item(reconnect, onReconnect)}
          {onSignIn && item('Use another account', onSignIn)}
          {item('Disconnect', onDisconnect, true)}
        </div>
      )}
    </div>
  )
}
