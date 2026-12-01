'use client'

import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import type { ConnectionStatus } from '@/data/connections'
import { useBrand } from '@/features/schedule/posts-store'
import { remote, report } from '@/lib/remote'

import { TikTokPicture } from '@/features/publish/tiktok-inbox'

import { AllConnections } from './all-connections'
import { setConnectionsAll, useConnectionsAll } from './connections-all'
import { ConnectSheet, SOURCES, SourceMark } from './connect-sheet'
import {
  connect,
  disconnect,
  useAccountName,
  useConnections,
  type SourceKey,
} from './connections-store'
import {
  connectGoogle,
  disconnectGoogle,
  googleOn,
  peekPickerNext,
  takePickerNext,
  useGoogleAccount,
  useGoogleAccounts,
} from './google'
import { LocationPicker } from './google-picker'
import { connectMeta, makeOn, type MakeKey, metaOn, unlinkMake, useMakeAccount } from './make'
import { MakeSheet } from './make-sheet'
import { NotAvailable, notAvailable, reasonOf, SHOWN_ON_CORE } from './not-available'
import { connectTikTok, disconnectTikTok, tiktokOn, useTikTokAccount } from './tiktok'

const EYEBROW = 'font-mono text-[10.5px] tracking-[0.08em] text-ink-4 uppercase'

/** The sources by the job they do, in the order a week uses them. */
const GROUPS: Array<{ label: string; keys: SourceKey[] }> = [
  { label: 'Publishing', keys: ['ig', 'tt', 'fb'] },
  { label: 'Moodboard', keys: ['pinterest'] },
  { label: 'Reviews', keys: ['gbp'] },
  { label: 'Files and calendar', keys: ['drive', 'lark'] },
  { label: 'Insights', keys: ['web', 'res'] },
]

/** The groups with only what the live app shows (`SHOWN_ON_CORE`); a group left empty goes. */
const shownGroups = () =>
  GROUPS.map((g) => ({
    ...g,
    keys: remote ? g.keys.filter((k) => SHOWN_ON_CORE.includes(k)) : g.keys,
  })).filter((g) => g.keys.length > 0)

/**
 * The Connections page (`/brand/connections`): every account and tool the brand in the header
 * has linked, in one list. Each row says what it is linked as and whether it works; one action
 * fixes it. What changes here, the composer, the Drive picker, the call sheet and the moodboard
 * read. Simulated: a Connect is a pretend sign-in (`ConnectSheet`), except Pinterest on the core,
 * which leaves for Pinterest's own sign-in and comes back to the moodboard to pick the board, and
 * TikTok on the core once the server has its app, which leaves for TikTok's sign-in (inbox drafts,
 * and its videos on the Feed: `tiktok.ts`) and comes back here, and Instagram and Facebook on the core once the server posts
 * through Make, which take the account's id and name in a small sheet (`make.ts`), or leave for
 * Facebook's sign-in once the server has our own Meta app. On All brands it shows Pinterest only:
 * one account for every brand (`AllConnections`).
 */
export function ConnectionsPage() {
  const { brand, brands } = useBrand()
  // "All brands" in the header's switcher, on Connections only.
  const all = useConnectionsAll() && brands.length > 1
  // Leaving Connections clears it; the URL has changed once the timer runs.
  React.useEffect(
    () => () => {
      window.setTimeout(() => {
        if (window.location.pathname !== '/brand/connections') setConnectionsAll(false)
      })
    },
    [],
  )
  const status = useConnections(brand.id)
  const [connecting, setConnecting] = React.useState<SourceKey | null>(null)
  const [making, setMaking] = React.useState<MakeKey | null>(null)
  // Back from Google's sign-in: each brand picks the location its reviews come from.
  const [picking, setPicking] = React.useState<'brand' | 'all' | null>(peekPickerNext)
  React.useEffect(() => void takePickerNext(), [])

  function open(key: SourceKey) {
    if (key === 'gbp' && googleOn()) {
      // A real sign-in: the browser leaves for Google and comes back to `/connect/google`.
      connectGoogle(brand.id).catch((err: unknown) =>
        report(err instanceof Error && err.message ? err.message : 'That did not work.'),
      )
    } else if (makeOn(key) && metaOn()) {
      // A real sign-in: the browser leaves for Facebook and comes back to `/connect/meta`.
      connectMeta(brand.id).catch((err: unknown) =>
        report(err instanceof Error && err.message ? err.message : 'That did not work.'),
      )
    } else if (makeOn(key)) setMaking(key)
    else if (remote && key === 'pinterest') connect(brand.id, key)
    else if (key === 'tt' && tiktokOn()) {
      // A real sign-in: the browser leaves for TikTok and comes back to `/connect/tiktok`.
      connectTikTok(brand.id).catch((err: unknown) =>
        report(err instanceof Error && err.message ? err.message : 'That did not work.'),
      )
    } else setConnecting(key)
  }

  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main
        key={all ? 'all' : brand.id}
        className="bb-swap mx-auto flex w-full max-w-[640px] flex-col gap-10 px-4 pb-24 max-md:gap-8"
      >
        <h1 className="pt-6 font-display text-[56px] leading-none tracking-[-0.035em] max-md:pt-2 max-md:text-[34px]">
          Connections
        </h1>

        {all ? (
          <AllConnections />
        ) : (
          shownGroups().map((g) => (
            <section key={g.label} aria-label={g.label} className="flex flex-col gap-3">
              <h2 className={`${EYEBROW} px-1`}>{g.label}</h2>
              <ul className="flex flex-col rounded-[18px] bg-page shadow-[0_0_0_1px_var(--line)]">
                {g.keys.map((key) => (
                  <Row
                    key={key}
                    source={key}
                    status={status[key]}
                    onConnect={() => open(key)}
                    onPick={() => setPicking('brand')}
                  />
                ))}
              </ul>
            </section>
          ))
        )}
      </main>
      {connecting && <ConnectSheet source={connecting} onClose={() => setConnecting(null)} />}
      {making && <Making source={making} onClose={() => setMaking(null)} />}
      {picking && <Picking all={picking === 'all' && all} onClose={() => setPicking(null)} />}
    </div>
  )
}

/** The location picker: the brand in the header, or on All brands every brand the sign-in linked. */
function Picking({ all, onClose }: { all: boolean; onClose: () => void }) {
  const { brand, brands } = useBrand()
  const accounts = useGoogleAccounts()
  const linked = all ? brands.filter((b) => accounts[b.id]) : [brand]
  if (linked.length === 0) return null
  return <LocationPicker brands={linked} onClose={onClose} />
}

function Row({
  source,
  status: stored,
  onConnect,
  onPick,
}: {
  source: SourceKey
  status: ConnectionStatus
  onConnect: () => void
  onPick: () => void
}) {
  const { brand } = useBrand()
  const info = SOURCES[source]
  const linkedName = useAccountName(brand.id, source)
  // TikTok on the core, once the server has its app: the brand's own account: inbox drafts, and its videos on the Feed.
  const tiktok = source === 'tt' && tiktokOn()
  const account = useTikTokAccount(brand.id)
  // Instagram and Facebook through Make: the id and name an owner or admin typed.
  const make = makeOn(source)
  const linked = useMakeAccount(brand.id, source === 'fb' ? 'fb' : 'ig')
  // Google Business Profile on the core, once the server has the Google client: the account, and
  // the location its reviews come from (none yet asks for one).
  const google = source === 'gbp' && googleOn()
  const gAccount = useGoogleAccount(brand.id)
  const status: ConnectionStatus = google
    ? gAccount
      ? gAccount.location
        ? 'connected'
        : 'attention'
      : 'off'
    : tiktok
      ? account
        ? 'connected'
        : 'off'
      : make
        ? linked
          ? 'connected'
          : 'off'
        : stored
  const name = google
    ? (gAccount?.location ?? null)
    : tiktok
      ? (account?.name ?? null)
      : make
        ? (linked?.name ?? null)
        : linkedName
  return (
    <li className="flex items-center gap-3.5 border-t border-line px-4 py-3.5 first:border-t-0 max-md:gap-3 max-md:px-3.5">
      <span
        className={`relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-surface ${status === 'off' ? 'text-ink-4' : 'text-ink'}`}
      >
        {tiktok && account ? (
          <TikTokPicture src={account.avatar} />
        ) : (
          <SourceMark source={source} size={16} />
        )}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14.5px] font-medium">{info.name}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-4">
          {status !== 'off' && (
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${status === 'connected' ? 'bg-(--live)' : 'bg-fail'}`}
            />
          )}
          <span className={`truncate ${status === 'attention' ? 'text-fail-ink' : ''}`}>
            {status === 'off'
              ? google
                ? 'Reviews, and the replies you post'
                : tiktok
                  ? 'Videos to the TikTok inbox'
                  : make
                    ? (metaOn() ? META_BRINGS : MAKE_BRINGS)[source as MakeKey]
                    : info.brings
              : status === 'attention'
                ? google
                  ? 'Pick a location'
                  : 'Signed out · sign in again'
                : (name ?? info.account(brand))}
          </span>
        </span>
      </span>
      {google && status === 'attention' ? (
        <button
          type="button"
          onClick={onPick}
          className="bb-press h-8 shrink-0 rounded-full bg-ink px-3.5 text-[12.5px] font-medium text-page hover:opacity-85"
        >
          Pick location
        </button>
      ) : notAvailable(source) && !tiktok && !make && !google ? (
        <NotAvailable reason={reasonOf(info.name)} />
      ) : status === 'connected' ? (
        <RowMenu
          name={info.name}
          reconnect={google ? 'Change location' : make && !metaOn() ? 'Change' : 'Reconnect'}
          onReconnect={google ? onPick : onConnect}
          onSignIn={google ? onConnect : undefined}
          onDisconnect={() =>
            google
              ? disconnectGoogle(brand.id).catch((err: unknown) =>
                  report(err instanceof Error && err.message ? err.message : 'That did not work.'),
                )
              : tiktok || make
                ? (tiktok
                    ? disconnectTikTok(brand.id)
                    : unlinkMake(brand.id, source as MakeKey)
                  ).catch((err: unknown) =>
                    report(
                      err instanceof Error && err.message ? err.message : 'That did not work.',
                    ),
                  )
                : disconnect(brand.id, source)
          }
        />
      ) : (
        <button
          type="button"
          aria-label={`${status === 'off' ? 'Connect' : 'Reconnect'} ${info.name}`}
          onClick={onConnect}
          className={`bb-press h-8 shrink-0 rounded-full px-3.5 text-[12.5px] font-medium transition-colors ${status === 'off' ? 'bg-surface text-ink hover:bg-paper' : 'bg-ink text-page hover:opacity-85'}`}
        >
          {status === 'off' ? 'Connect' : 'Reconnect'}
        </button>
      )}
    </li>
  )
}

/** What Instagram and Facebook bring through Make: no Stories, which Make cannot post. */
const MAKE_BRINGS: Record<MakeKey, string> = {
  ig: 'Posts and reels',
  fb: 'Posts and reels to the Page',
}

/** What Instagram and Facebook bring through our own Meta app, Stories included. */
const META_BRINGS: Record<MakeKey, string> = {
  ig: 'Posts, reels and stories',
  fb: 'Posts, reels and stories to the Page',
}

/** The Make sheet for the brand in the header, with the account it holds now. */
function Making({ source, onClose }: { source: MakeKey; onClose: () => void }) {
  const { brand } = useBrand()
  const current = useMakeAccount(brand.id, source)
  return <MakeSheet source={source} current={current} onClose={onClose} />
}

/** Reconnect or disconnect: kept behind one quiet button, since nobody does them often. */
function RowMenu({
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
