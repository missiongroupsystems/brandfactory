'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { PlatformLogo } from '@/components/platform-logos'
import { useBrand } from '@/features/schedule/posts-store'
import { report } from '@/lib/remote'

import { ReplaceDialog } from './all-connections'
import {
  connectGcal,
  connectGcalAll,
  disconnectGcal,
  gcalOn,
  peekGcalPickerNext,
  takeGcalPickerNext,
  useGcal,
  useGcalAll,
} from './gcal'
import { CalendarPicker } from './gcal-picker'
import { NotAvailable, reasonOf } from './not-available'
import { RowMenu } from './row-menu'

const failed = (err: unknown) =>
  report(err instanceof Error && err.message ? err.message : 'That did not work.')

/** Why a calendar was not read, in a few words (the job's codes, `gcal.synced`). */
const READ_ERROR: Record<string, string> = {
  GOOGLE_REFUSED: 'Google refused',
  GOOGLE_NOT_FOUND: 'Google no longer shows it',
  GCAL_TOO_MANY: 'too many events',
}

const calendarsWord = (n: number) => `${n} calendar${n === 1 ? '' : 's'}`

function Mark({ on }: { on: boolean }) {
  return (
    <span
      className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-surface ${on ? 'text-ink' : 'text-ink-4'}`}
    >
      <PlatformLogo platform="gcal" size={16} />
    </span>
  )
}

/**
 * Google Calendar on one brand's Connections: Connect (Google's sign-in), then the calendars to
 * read; Change calendars, Use another account and Disconnect behind the row's menu.
 */
export function GcalRow() {
  const { brand } = useBrand()
  const { account, calendars } = useGcal(brand.id)
  // Back from Google's sign-in: the brand picks its calendars.
  const [picking, setPicking] = React.useState(() => peekGcalPickerNext() === 'brand')
  React.useEffect(() => void takeGcalPickerNext(), [])
  // A calendar Google stopped reading: the sign-in to renew, or the last read's refusal.
  const reconnect = calendars.some((c) => c.error === 'GOOGLE_RECONNECT')
  // Only a failure that does not pass on its own: a limit or no answer is read again soon.
  const unread = calendars.find((c) => c.error && READ_ERROR[c.error])
  const status = account ? (calendars.length > 0 && !reconnect ? 'connected' : 'attention') : 'off'
  const connect = () => connectGcal(brand.id).then((now) => now && setPicking(true), failed)

  return (
    <li className="flex items-center gap-3.5 border-t border-line px-4 py-3.5 first:border-t-0 max-md:gap-3 max-md:px-3.5">
      <Mark on={status !== 'off'} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14.5px] font-medium">Google Calendar</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-4">
          {status !== 'off' && (
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${status === 'connected' ? 'bg-(--live)' : 'bg-fail'}`}
            />
          )}
          <span className={`truncate ${status === 'attention' ? 'text-fail-ink' : ''}`}>
            {status === 'off'
              ? 'Your Google events, on the calendar'
              : reconnect
                ? 'Connect Google Calendar again'
                : status === 'attention'
                  ? 'Pick calendars'
                  : unread
                    ? `${unread.name} · not read: ${READ_ERROR[unread.error!]}`
                    : calendars.length === 1
                      ? calendars[0]!.name
                      : `${calendarsWord(calendars.length)} · ${account!.name}`}
          </span>
        </span>
      </span>
      {!gcalOn() ? (
        <NotAvailable reason={reasonOf('Google Calendar')} />
      ) : reconnect ? (
        <span className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label="Reconnect Google Calendar"
            onClick={() => void connect()}
            className="bb-press h-8 shrink-0 rounded-full bg-ink px-3.5 text-[12.5px] font-medium text-page hover:opacity-85"
          >
            Reconnect
          </button>
          <RowMenu
            name="Google Calendar"
            reconnect="Change calendars"
            onReconnect={() => setPicking(true)}
            onDisconnect={() => void disconnectGcal(brand.id).catch(failed)}
          />
        </span>
      ) : status === 'attention' ? (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="bb-press h-8 shrink-0 rounded-full bg-ink px-3.5 text-[12.5px] font-medium text-page hover:opacity-85"
        >
          Pick calendars
        </button>
      ) : status === 'connected' ? (
        <RowMenu
          name="Google Calendar"
          reconnect="Change calendars"
          onReconnect={() => setPicking(true)}
          onSignIn={() => void connect()}
          onDisconnect={() => void disconnectGcal(brand.id).catch(failed)}
        />
      ) : (
        <button
          type="button"
          aria-label="Connect Google Calendar"
          onClick={() => void connect()}
          className="bb-press h-8 shrink-0 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper"
        >
          Connect
        </button>
      )}
      {picking && <CalendarPicker brands={[brand]} onClose={() => setPicking(false)} />}
    </li>
  )
}

/**
 * Google Calendar on All brands: one sign-in for every brand, then each brand's calendars in one
 * picker. Each brand's row says how many calendars it reads. A brand that holds an account now is
 * named first, since another account clears its calendars.
 */
export function GcalAll() {
  const { brands } = useBrand()
  const all = useGcalAll()
  const [asking, setAsking] = React.useState(false)
  const [leaving, setLeaving] = React.useState(false)
  const [picking, setPicking] = React.useState(() => peekGcalPickerNext() === 'all')
  React.useEffect(() => void takeGcalPickerNext(), [])
  const button = React.useRef<HTMLButtonElement>(null)
  const held = brands.filter((b) => all[b.id]?.account)
  const reading = held.filter((b) => (all[b.id]?.count ?? 0) > 0)
  const summary =
    held.length === 0
      ? 'One sign-in for every brand'
      : `${reading.length} of ${brands.length} brands read their calendars`

  function start() {
    setAsking(false)
    setLeaving(true)
    connectGcalAll(brands.map((b) => b.id)).then(
      (now) => {
        setLeaving(false)
        if (now) setPicking(true)
      },
      (err: unknown) => {
        setLeaving(false)
        window.setTimeout(() => button.current?.focus())
        failed(err)
      },
    )
  }

  return (
    <>
      <section aria-label="Google Calendar" className="flex flex-col gap-3">
        <div className="flex flex-col rounded-[18px] bg-page shadow-[0_0_0_1px_var(--line)]">
          <div className="flex flex-wrap items-center gap-3.5 px-4 py-3.5 max-md:gap-3 max-md:px-3.5">
            <Mark on={held.length > 0} />
            <span className="flex min-w-[180px] flex-1 flex-col gap-0.5">
              <span className="truncate text-[14.5px] font-medium">Google Calendar</span>
              <span className="truncate text-[12.5px] text-ink-4">{summary}</span>
            </span>
            {!gcalOn() ? (
              <NotAvailable reason={reasonOf('Google Calendar')} />
            ) : (
              <span className="ml-auto flex shrink-0 items-center gap-1">
                {held.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    className="h-8 rounded-full px-3 text-[12.5px] font-medium text-ink-2 transition-colors hover:text-ink"
                  >
                    Calendars
                  </button>
                )}
                <button
                  ref={button}
                  type="button"
                  aria-label={
                    leaving
                      ? 'Connecting…'
                      : `${held.length ? 'Change' : 'Connect'} Google Calendar on every brand`
                  }
                  disabled={leaving}
                  onClick={() => (held.length > 0 ? setAsking(true) : start())}
                  className="bb-press h-8 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper disabled:opacity-60"
                >
                  {leaving ? 'Connecting…' : held.length ? 'Change' : 'Connect'}
                </button>
              </span>
            )}
          </div>
          <ul
            aria-label="Each brand’s calendars"
            className="flex flex-col border-t border-line px-4 py-1.5"
          >
            {brands.map((b) => {
              const a = all[b.id]
              const n = a?.count ?? 0
              return (
                <li key={b.id} className="flex min-w-0 items-center gap-3 py-2">
                  <BrandMark brandId={b.id} size={22} />
                  <span className="min-w-0 flex-1 truncate text-[13.5px]">{b.name}</span>
                  {!n && a?.account ? (
                    <button
                      type="button"
                      onClick={() => setPicking(true)}
                      className="max-w-[50%] truncate rounded-full text-[12.5px] text-fail-ink underline-offset-2 hover:underline outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)]"
                    >
                      Pick calendars
                    </button>
                  ) : (
                    <span
                      className={`max-w-[50%] truncate text-[12.5px] ${n ? 'text-ink-3' : 'text-ink-5'}`}
                    >
                      {n ? calendarsWord(n) : 'Not connected'}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      </section>
      {asking && (
        <ReplaceDialog
          title="Replace Google Calendar?"
          lead="Another account clears their calendars."
          brands={held.map((b) => ({
            id: b.id,
            name: b.name,
            account: all[b.id]?.account?.name ?? null,
          }))}
          onCancel={() => setAsking(false)}
          onConfirm={start}
        />
      )}
      {picking && held.length > 0 && (
        <CalendarPicker brands={held} onClose={() => setPicking(false)} />
      )}
    </>
  )
}
