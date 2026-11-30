'use client'

import * as React from 'react'

import { CALENDAR_KEY, CORE_URL, RemoteError, remote, request, sessionEmail } from '@/lib/remote'

/**
 * The person's calendar feed: a secret address that Google Calendar or Lark subscribes to, with
 * the shoots, events and scheduled posts of every brand they reach. The server keeps only the
 * token's hash, so the address shows once, when it is made; this browser keeps it to show again.
 * Another device makes a new one, which stops the old.
 */

/** Where this browser keeps the address it made, by person; sign-out removes it. */
const KEY = CALENDAR_KEY

interface Kept {
  who: string
  token: string
  madeAt: string
}

function kept(): Kept | null {
  try {
    const raw = localStorage.getItem(KEY)
    const k = raw ? (JSON.parse(raw) as Kept) : null
    // Only a person the session names: with no name, no address is kept for anyone.
    return k && k.who !== '' && k.who === sessionEmail() ? k : null
  } catch {
    return null
  }
}

function keep(k: Kept) {
  if (k.who === '') return
  try {
    localStorage.setItem(KEY, JSON.stringify(k))
  } catch {
    // Private mode: the address shows until the dialog closes.
  }
}

/** The feed's address for a token. */
export const feedUrl = (token: string) =>
  `${CORE_URL || (typeof window === 'undefined' ? '' : window.location.origin)}/calendar/${token}.ics`

/** A demo token: the static demo has no server to make one. */
function demoToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

type Link =
  | { state: 'loading' }
  | { state: 'none' }
  /** Made on another device (or before this browser kept it): only a new one shows. */
  | { state: 'elsewhere' }
  | { state: 'shown'; url: string }
  /** A load that failed tries the load again; a link that was not made tries to make it. */
  | { state: 'failed'; message: string; retry: 'load' | 'make' }

async function current(): Promise<Link> {
  if (!remote) {
    const k = kept()
    return k ? { state: 'shown', url: feedUrl(k.token) } : { state: 'none' }
  }
  try {
    const { madeAt } = await request<{ madeAt: string }>('GET', '/me/calendar')
    const k = kept()
    return k && k.madeAt === madeAt
      ? { state: 'shown', url: feedUrl(k.token) }
      : { state: 'elsewhere' }
  } catch (err) {
    if (err instanceof RemoteError && err.status === 404) return { state: 'none' }
    return { state: 'failed', message: 'The calendar link did not load.', retry: 'load' }
  }
}

async function makeNew(): Promise<Link> {
  try {
    const made = remote
      ? await request<{ token: string; madeAt: string }>('POST', '/me/calendar')
      : { token: demoToken(), madeAt: new Date().toISOString() }
    keep({ who: sessionEmail(), ...made })
    return { state: 'shown', url: feedUrl(made.token) }
  } catch {
    return { state: 'failed', message: 'No link was made.', retry: 'make' }
  }
}

const PRIMARY =
  'bb-press flex h-9 shrink-0 items-center justify-center rounded-full bg-ink px-4 text-[13px] font-medium text-page transition-opacity hover:opacity-85 disabled:opacity-25'
const QUIET = 'text-[12.5px] text-ink-4 transition-colors hover:text-ink'

/** What the calendar menu's "Calendar link" opens: the address to copy, and a new one. */
export function CalendarLink() {
  const [link, setLink] = React.useState<Link>({ state: 'loading' })
  const [copied, setCopied] = React.useState(false)
  const [confirm, setConfirm] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => {
    let live = true
    void current().then((l) => live && setLink(l))
    return () => {
      live = false
    }
  }, [])

  const renew = async () => {
    setBusy(true)
    setConfirm(false)
    setCopied(false)
    setLink(await makeNew())
    setBusy(false)
  }
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // No clipboard (an insecure page): the field is selected, for the person to copy.
      document.querySelector<HTMLInputElement>('#calendar-link')?.select()
    }
  }

  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <p className="text-ink-3">
        Subscribe to this link in Google Calendar or Lark. It shows shoots, events and scheduled
        posts for all your brands.
      </p>
      {link.state === 'loading' && <span className="h-9" />}
      {link.state === 'failed' && (
        <>
          <p className="text-fail-ink">{link.message}</p>
          <button
            type="button"
            disabled={busy}
            // A load that failed never makes a new link: that would stop one in use, unasked.
            onClick={() =>
              link.retry === 'make'
                ? void renew()
                : void (setLink({ state: 'loading' }), current().then(setLink))
            }
            className={`${PRIMARY} self-start`}
          >
            Try again
          </button>
        </>
      )}
      {link.state === 'shown' && (
        <div className="flex items-center gap-2">
          <input
            id="calendar-link"
            readOnly
            value={link.url}
            aria-label="Calendar link"
            onFocus={(e) => e.currentTarget.select()}
            className="h-9 min-w-0 flex-1 rounded-full bg-surface px-3.5 font-mono text-[11.5px] text-ink-2 outline-none focus-visible:shadow-[0_0_0_2px_var(--ink)]"
          />
          <button type="button" onClick={() => void copy(link.url)} className={PRIMARY}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      )}
      {(link.state === 'none' || link.state === 'elsewhere') && (
        <>
          {link.state === 'elsewhere' && (
            <p className="text-ink-4">
              Your link was made on another device. A new link stops the old one.
            </p>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void renew()}
            className={`${PRIMARY} self-start`}
          >
            {link.state === 'none' ? 'Make link' : 'Make new link'}
          </button>
        </>
      )}
      {link.state === 'shown' &&
        (confirm ? (
          <span className="flex items-center gap-3">
            <span className="text-ink-4">The old link stops working.</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void renew()}
              className="text-[12.5px] font-medium text-fail-ink hover:opacity-75"
            >
              Reset
            </button>
            <button type="button" onClick={() => setConfirm(false)} className={QUIET}>
              Cancel
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className={`${QUIET} self-start`}>
            Reset link
          </button>
        ))}
    </div>
  )
}
