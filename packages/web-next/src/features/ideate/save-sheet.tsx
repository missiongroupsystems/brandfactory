'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { ChevronIcon, CloseIcon, PlusIcon } from '@/components/icons'
import type { BrandId } from '@/data/brands'
import { useBrand } from '@/features/schedule/posts-store'

import {
  allowPerson,
  connectSaving,
  dropPerson,
  removeAccount,
  type SaveAccount,
  type Saving,
  saveTo,
} from './capture'

const RING = 'outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)]'
const SMALL =
  'flex h-9 shrink-0 items-center justify-center rounded-full px-3.5 text-[13px] font-medium transition-colors'

/** The server's words as a sentence. */
const sentence = (err: unknown) => {
  const s = err instanceof Error && err.message ? err.message : 'That did not work.'
  return `${s[0]!.toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}`
}

/** A username as Instagram spells it, from what a person types or pastes; null when it is none. */
export function usernameOf(typed: string): string | null {
  const t = typed
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '')
    .toLowerCase()
  return /^(?=.*[a-z0-9_])[a-z0-9._]{1,30}$/.test(t) ? t : null
}

/** Takes the focus as it appears: the button pressed to get here is gone. */
const focusIt = (el: HTMLButtonElement | null) => el?.focus()

function Remove({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-ink-4 transition-colors hover:bg-surface hover:text-ink ${RING}`}
    >
      <CloseIcon size={10} />
    </button>
  )
}

/**
 * The company's save accounts and who may save to them: a dialog on a desktop, a sheet from the
 * bottom on a phone. Each change is kept at once.
 */
export function SaveSheet({
  brandId,
  saving,
  onClose,
}: {
  brandId: BrandId
  saving: Saving
  onClose: () => void
}) {
  const { brand, brands } = useBrand()
  const own = brands.filter((b) => b.orgId === brand.orgId)
  const root = React.useRef<HTMLDivElement>(null)
  const title = React.useId()
  const close = React.useEffectEvent(onClose)
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [typed, setTyped] = React.useState('')
  /** The account whose removal waits for a second press. */
  const [removing, setRemoving] = React.useState<string | null>(null)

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

  /** One change at a time; its refusal shows here. */
  async function act(run: () => Promise<unknown>) {
    if (busy) return false
    setBusy(true)
    setError(null)
    try {
      await run()
      return true
    } catch (err) {
      setError(sentence(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!typed.trim()) return
    const handle = usernameOf(typed)
    if (!handle) {
      setError('That is not an Instagram username.')
      return
    }
    if (await act(() => allowPerson(brandId, handle))) setTyped('')
  }

  const { accounts, people, asking, manage } = saving
  const some = accounts.length > 0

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
        aria-busy={busy}
        className="bb-rise max-md:bb-sheet-up relative flex max-h-[min(680px,calc(100svh-48px))] w-[460px] flex-col rounded-[22px] bg-page shadow-sheet outline-none max-md:max-h-[88svh] max-md:w-full max-md:rounded-b-none"
      >
        <div className="flex items-start justify-between gap-4 px-7 pt-7 pb-5 max-md:px-5 max-md:pt-6">
          <div className="flex flex-col gap-1.5">
            <h2 id={title} className="text-[19px] font-medium tracking-[-0.02em]">
              Save from Instagram
            </h2>
            <p className="text-[13.5px] leading-[1.45] text-balance text-ink-3">
              {some
                ? 'Reels and posts shared to these accounts land in Ideas.'
                : 'Add an Instagram account. What you share to it lands in Ideas.'}
            </p>
          </div>
          <span className="-mt-2 flex">
            <Remove label="Close settings" onClick={onClose} />
          </span>
        </div>

        <div className="flex min-h-0 flex-col gap-7 overflow-y-auto px-7 pb-7 max-md:px-5 max-md:pb-[calc(20px+env(safe-area-inset-bottom))]">
          {error && (
            <p role="alert" className="text-[13px] text-fail-ink">
              {error}
            </p>
          )}
          <section aria-label="Accounts" className="flex flex-col gap-2">
            {some && (
              <ul className="flex flex-col">
                {accounts.map((a) => (
                  <Account
                    key={a.id}
                    account={a}
                    brands={own}
                    manage={manage}
                    asked={removing === a.id}
                    onSaveTo={(to) => void act(() => saveTo(brandId, a.id, to))}
                    onAsk={(on) => setRemoving(on ? a.id : null)}
                    onRemove={() => {
                      setRemoving(null)
                      void act(() => removeAccount(brandId, a.id))
                    }}
                    onAgain={() => void act(() => connectSaving(brandId))}
                  />
                ))}
              </ul>
            )}
            {manage && (
              <button
                type="button"
                onClick={() => void act(() => connectSaving(brandId))}
                className={`${SMALL} ${RING} w-fit gap-2 ${some ? 'bg-surface text-ink hover:bg-surface-2' : 'bg-ink text-page hover:opacity-85'}`}
              >
                <PlusIcon size={11} />
                Add an account
              </button>
            )}
          </section>

          {some && (
            <section aria-labelledby={`${title}-who`} className="flex flex-col gap-3">
              <h3 id={`${title}-who`} className="text-[14px] font-medium">
                Who can save
              </h3>
              {asking.length > 0 && (
                <ul aria-label="Asked to save" className="flex flex-col rounded-[14px] bg-surface">
                  {asking.map((p) => (
                    <li
                      key={p.handle}
                      className="flex min-h-12 items-center gap-2 py-1.5 pr-4 pl-4"
                    >
                      <span className="min-w-0 flex-1 truncate text-[13.5px]">
                        <span className="font-medium">@{p.handle}</span>
                        <span className="text-ink-3"> shared a post</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void act(() => allowPerson(brandId, p.handle))}
                        aria-label={`Allow @${p.handle}`}
                        className={`${SMALL} ${RING} bg-ink text-page hover:opacity-85`}
                      >
                        Allow
                      </button>
                      <Remove
                        label={`Ignore @${p.handle}`}
                        onClick={() => void act(() => dropPerson(brandId, p.handle))}
                      />
                    </li>
                  ))}
                </ul>
              )}
              <form onSubmit={(e) => void add(e)} className="flex items-center gap-2">
                <input
                  aria-label="Instagram username"
                  value={typed}
                  onChange={(e) => {
                    setTyped(e.target.value)
                    setError(null)
                  }}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="@instagram.username"
                  className="h-11 min-w-0 flex-1 rounded-[12px] bg-surface px-3.5 text-[14px] text-ink outline-none placeholder:text-ink-5 focus-visible:shadow-[0_0_0_2px_var(--line-strong)] max-md:text-[16px]"
                />
                <button
                  type="submit"
                  aria-disabled={!typed.trim() || busy}
                  className={`${SMALL} ${RING} h-11 px-4 ${typed.trim() ? 'bg-ink text-page hover:opacity-85' : 'cursor-not-allowed bg-surface text-ink-5'}`}
                >
                  Add
                </button>
              </form>
              {people.length > 0 ? (
                <ul aria-label="People who can save" className="flex flex-col">
                  {people.map((p) => (
                    <li key={p.handle} className="flex h-11 items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[13.5px]">
                        @{p.handle}
                        {p.name && <span className="text-ink-4"> {p.name}</span>}
                      </span>
                      <Remove
                        label={`Remove @${p.handle}`}
                        onClick={() => void act(() => dropPerson(brandId, p.handle))}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-ink-4">
                  Nobody yet. The accounts answer only the people you add.
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** One save account: its name, the brand it saves to, and its removal in two presses. */
function Account({
  account: a,
  brands,
  manage,
  asked,
  onSaveTo,
  onAsk,
  onRemove,
  onAgain,
}: {
  account: SaveAccount
  brands: { id: string; name: string }[]
  manage: boolean
  asked: boolean
  onSaveTo: (brand: string | null) => void
  onAsk: (on: boolean) => void
  onRemove: () => void
  onAgain: () => void
}) {
  if (asked) {
    return (
      <li className="flex min-h-12 items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[14px]">
          Remove <span className="font-medium">@{a.username}</span>?
        </span>
        <button
          type="button"
          onClick={() => onAsk(false)}
          className={`${SMALL} ${RING} text-ink-2 hover:text-ink`}
        >
          Keep
        </button>
        <button
          type="button"
          ref={focusIt}
          onClick={onRemove}
          className={`${SMALL} ${RING} bg-ink text-page hover:opacity-85`}
        >
          Remove
        </button>
      </li>
    )
  }
  const to = brands.find((b) => b.id === a.brand)?.name ?? 'Asks which brand'
  return (
    <li className="flex min-h-12 items-center gap-2">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[14px] font-medium">@{a.username}</span>
        {a.dead && <span className="text-[12.5px] text-fail-ink">Stopped working</span>}
      </span>
      {a.dead && manage ? (
        <button
          type="button"
          onClick={onAgain}
          className={`${SMALL} ${RING} bg-surface text-ink hover:bg-surface-2`}
        >
          Connect again
        </button>
      ) : manage ? (
        <span className="relative inline-flex max-w-[55%] items-center">
          <select
            aria-label={`Where @${a.username} saves`}
            value={a.brand ?? ''}
            onChange={(e) => onSaveTo(e.target.value || null)}
            className={`h-9 w-full appearance-none truncate rounded-full bg-surface pr-8 pl-3.5 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink ${RING}`}
          >
            <option value="">Asks which brand</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute right-3.5 text-ink-4">
            <ChevronIcon size={8} />
          </span>
        </span>
      ) : (
        <span className="truncate text-[13px] text-ink-3">{to}</span>
      )}
      {manage && <Remove label={`Remove @${a.username}`} onClick={() => onAsk(true)} />}
    </li>
  )
}
