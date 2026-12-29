'use client'

import { useRouter } from 'next/navigation'
import * as React from 'react'

import { Sheet } from '@/components/sheet'
import { useMenu } from '@/components/use-menu'
import { usePhone } from '@/components/use-phone'
import type { Shoot } from '@/data/shoots'
import type { BrandId } from '@/data/brands'
import { Dialog } from '@/features/schedule/event-form'
import { report } from '@/lib/remote'

import { deletionWords } from './model'
import { dropShoot, hasMeeting, toldOf } from './shoots-store'

const BUTTON = 'bb-press h-9 rounded-full px-4 text-[13px] font-medium max-md:h-11 max-md:px-5'

/** Whether the component is still on the screen when an answer comes back. */
export function useOnScreen() {
  const here = React.useRef(false)
  React.useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  return here
}

/** A question with the safe answer first: it takes the focus. */
export function Question({
  title,
  words,
  yes,
  busy = false,
  onCancel,
  onYes,
}: {
  /** The question, unless what holds it asks it already. */
  title?: string
  words: string
  yes: string
  busy?: boolean
  onCancel: () => void
  onYes: () => void
}) {
  const cancel = React.useRef<HTMLButtonElement>(null)
  // A frame later: the dialog around it first notes what had the focus, to give it back.
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => cancel.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [])
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] leading-[1.45] text-ink">
        {title}
        <span className={title ? 'mt-1 block text-[13px] text-ink-3' : 'text-ink-2'}>{words}</span>
      </p>
      <span className="flex justify-end gap-2">
        <button
          ref={cancel}
          type="button"
          disabled={busy}
          onClick={onCancel}
          className={`${BUTTON} text-ink-2 hover:bg-surface disabled:opacity-60`}
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onYes}
          className={`${BUTTON} bg-fail text-page disabled:opacity-60`}
        >
          {yes}
        </button>
      </span>
    </div>
  )
}

/** "Delete this shoot?", with who will be told. The shoot goes once the server has deleted it. */
export function DeleteQuestion({
  brandId,
  shoot,
  onCancel,
  onDeleted,
}: {
  brandId: BrandId
  shoot: Shoot
  onCancel: () => void
  /** Called just before the shoot leaves the screen. */
  onDeleted: () => void
}) {
  const [busy, setBusy] = React.useState(false)
  async function remove() {
    if (busy) return
    setBusy(true)
    const refused = await dropShoot(brandId, shoot.id, onDeleted)
    // The refusal is on the message line already; the shoot stays as it was.
    if (refused !== null) return onCancel()
    report('Shoot deleted')
  }
  return (
    <Question
      title="Delete this shoot?"
      words={deletionWords(hasMeeting(brandId, shoot), toldOf(shoot).length, shoot.ideaIds.length)}
      yes="Delete"
      busy={busy}
      onCancel={onCancel}
      onYes={() => void remove()}
    />
  )
}

/** The shoot page's quiet menu, as the post page has one: Delete, after one question in it. */
export function ShootMenu({
  brandId,
  shoot,
  onDeleted,
}: {
  brandId: BrandId
  shoot: Shoot
  onDeleted: () => void
}) {
  const [open, setOpen] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const root = React.useRef<HTMLSpanElement>(null)
  const router = useRouter()
  const here = useOnScreen()
  const close = React.useCallback(() => {
    setOpen(false)
    setAsking(false)
  }, [])
  useMenu(open, close, root)
  return (
    <span ref={root} className="relative flex shrink-0">
      <button
        type="button"
        aria-label="Shoot actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface hover:text-ink max-md:size-11"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="7" r="1.3" />
          <circle cx="7" cy="7" r="1.3" />
          <circle cx="11" cy="7" r="1.3" />
        </svg>
      </button>
      {open && (
        <div
          role={asking ? 'dialog' : 'menu'}
          aria-label={asking ? 'Delete this shoot?' : 'Shoot actions'}
          className={`bb-menu absolute top-[calc(100%+6px)] right-0 z-30 rounded-[12px] bg-page shadow-pop ring-1 ring-(--cal-line) ${asking ? 'w-[300px] p-4' : 'w-[200px] p-1'}`}
        >
          {asking ? (
            <DeleteQuestion
              brandId={brandId}
              shoot={shoot}
              onCancel={close}
              onDeleted={() => {
                // Gone to another page while the server deleted it: they stay there.
                if (!here.current) return
                onDeleted()
                router.push('/')
              }}
            />
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => setAsking(true)}
              className="flex h-9 w-full items-center rounded-[8px] px-3 text-left text-[14px] text-fail-ink transition-colors hover:bg-surface max-md:h-11"
            >
              Delete shoot…
            </button>
          )}
        </div>
      )}
    </span>
  )
}

/** The last person invited comes off: Launchpad calls the meeting off, so it asks first. */
export function RemoveLast({
  name,
  told,
  onCancel,
  onRemove,
}: {
  name: string
  /** Whether Launchpad has an email to tell them by. */
  told: boolean
  onCancel: () => void
  onRemove: () => void
}) {
  const phone = usePhone()
  const title = `Remove ${name}?`
  const body = (
    <Question
      words={`They are the only one invited: Launchpad calls off the meeting${told ? ' and tells them' : ''}. The shoot stays here.`}
      yes="Remove"
      onCancel={onCancel}
      onYes={onRemove}
    />
  )
  return phone ? (
    <Sheet title={title} onClose={onCancel}>
      {body}
    </Sheet>
  ) : (
    <Dialog title={title} onClose={onCancel}>
      {body}
    </Dialog>
  )
}
