'use client'

import Link from 'next/link'
import * as React from 'react'

import type { BrandId } from '@/data/brands'
import { useMakeAccount } from '@/features/connections/make'
import { remote, timezoneOf } from '@/lib/remote'

import { refresh, type Refreshed } from './insights-store'
import { updatedAt, type Channel, type InsightList } from './model'
import { spanLabel } from './periods'

const SAID: Record<Refreshed, string> = {
  read: '',
  busy: 'An update is on its way.',
  later: 'Not every number could be read now. Try again later.',
  'sign-in': 'Instagram needs a new sign-in.',
  failed: 'The refresh did not work. Try again.',
}

/** Only where nothing has it: a post may be open by now. */
const takeFocus = (el: HTMLElement | null) => {
  if (document.activeElement === document.body) el?.focus({ preventScroll: true })
}

/** "today at 13:51", "28 Dec at 13:51", in the brand's own zone. */
export function readAtLabel(at: string, zone: string, now = new Date()) {
  const say = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(d)
  const when = new Date(at)
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(when)
  const day = say(when)
  const year = day.slice(0, 4) === say(now).slice(0, 4) ? '' : ` ${day.slice(0, 4)}`
  return `${day === say(now) ? 'today' : `${spanLabel({ from: day, to: day })}${year}`} at ${time}`
}

/**
 * When the numbers were last read, and a press to read them now. Only an Instagram account linked
 * by our own sign-in can be read: without one, the line says how to get there, and offers no
 * button that could do nothing.
 */
export function Updated({
  brandId,
  list,
  on,
}: {
  brandId: BrandId
  list?: InsightList
  /** The one platform the page shows: only Instagram is read again. */
  on?: Channel
}) {
  const live = useMakeAccount(brandId, 'ig')?.via === 'meta'
  const [busy, setBusy] = React.useState(false)
  const [said, setSaid] = React.useState<Refreshed>('read')
  const at = list && updatedAt(list, on)
  if (!list || (!at && !live)) return null
  const press = async () => {
    if (busy) return
    setBusy(true)
    setSaid('read')
    setSaid(await refresh(brandId))
    setBusy(false)
  }
  return (
    <div className="flex min-h-9 flex-wrap items-center gap-x-1.5 text-[12.5px] text-ink-4 max-md:justify-center max-md:text-[13px]">
      <span role="status">
        {busy ? 'Refreshing' : at && `Updated ${readAtLabel(at, timezoneOf(brandId))}`}
        {SAID[said] && `. ${SAID[said]}`}
      </span>
      {on && on !== 'ig' ? null : (live || !remote) && said !== 'sign-in' ? (
        <button
          type="button"
          aria-label="Refresh the numbers"
          title="Refresh"
          // Not `disabled`, which would take the keyboard's place away.
          aria-disabled={busy}
          onClick={() => void press()}
          className="flex size-9 items-center justify-center rounded-full transition-colors hover:bg-surface hover:text-ink max-md:size-11"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={busy ? 'animate-spin' : ''}
          >
            <path d="M13.5 8a5.5 5.5 0 1 1-1.7-4M13.6 1.6v2.9h-2.9" />
          </svg>
        </button>
      ) : (
        <Link
          // It takes the place of the button just pressed: the keyboard goes on from here.
          ref={said === 'sign-in' ? takeFocus : undefined}
          href="/brand/connections"
          className="font-medium text-ink-3 underline underline-offset-2 hover:text-ink"
        >
          {live ? 'Open Connections' : 'Connect Instagram to refresh'}
        </Link>
      )}
    </div>
  )
}
