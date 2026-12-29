'use client'

import * as React from 'react'

import { Fold } from '@/components/controls'
import { ChevronIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { ProfilePicture } from '@/components/profile-picture'
import { useBrand } from '@/features/schedule/posts-store'
import { report } from '@/lib/remote'

import {
  connectMeta,
  disconnectMeta,
  type MakeAccount,
  type MakeKey,
  peekMetaLinked,
  takeMetaLinked,
  useMakeAccount,
  useMetaPictures,
} from './make'
import { RowMenu } from './row-menu'

const failed = (err: unknown) =>
  report(err instanceof Error && err.message ? err.message : 'That did not work.')

const LABEL: Record<MakeKey, string> = { ig: 'Instagram', fb: 'Facebook Page' }

/**
 * Instagram and Facebook through our own Meta app, as one row: one Facebook sign-in links a Page
 * and its Instagram account together, and Disconnect forgets both. The row opens on the two
 * accounts, by name and picture. It is open already when the person comes back from the sign-in,
 * so they see what they linked, and
 * where only one of the two is linked, so the other's Connect shows.
 */
export function MetaRow() {
  const { brand } = useBrand()
  const ig = useMakeAccount(brand.id, 'ig')
  const fb = useMakeAccount(brand.id, 'fb')
  const pictures = useMetaPictures(brand.id)
  // What the person last chose; until then it is folded, or open where one of the two is missing.
  const [chosen, setChosen] = React.useState(() => (peekMetaLinked() === brand.id ? true : null))
  React.useEffect(() => void takeMetaLinked(), [])
  const list = React.useId()
  const on = Boolean(ig || fb)
  const open = chosen ?? Boolean(ig) !== Boolean(fb)
  const connect = () => void connectMeta(brand.id).catch(failed)

  const head = (
    <>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-[11px] bg-surface ${on ? 'text-ink' : 'text-ink-4'}`}
      >
        <PlatformLogo platform="meta" size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14.5px] font-medium">Meta</span>
        <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-4">
          {on && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-(--live)" />}
          <span className="truncate">
            {ig && fb
              ? 'Connected'
              : ig
                ? 'Only Instagram connected'
                : fb
                  ? 'Only Facebook connected'
                  : 'Instagram and Facebook'}
          </span>
        </span>
      </span>
    </>
  )

  return (
    <li className="border-t border-line first:border-t-0">
      <div className="flex items-center gap-1 px-4 py-3.5 max-md:px-3.5">
        {on ? (
          <>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={list}
              onClick={() => setChosen(!open)}
              className="group/meta flex min-w-0 flex-1 items-center gap-3.5 rounded-[11px] text-left max-md:gap-3"
            >
              {head}
              <span className="flex size-9 shrink-0 items-center justify-center text-ink-4 transition-colors group-hover/meta:text-ink">
                <ChevronIcon open={open} size={11} />
              </span>
            </button>
            <RowMenu
              name="Meta"
              onReconnect={connect}
              onDisconnect={() => void disconnectMeta(brand.id).catch(failed)}
            />
          </>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3.5 max-md:gap-3">
            {head}
            <button
              type="button"
              aria-label="Connect Meta"
              onClick={connect}
              className="bb-press h-8 shrink-0 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper"
            >
              Connect
            </button>
          </div>
        )}
      </div>
      {on && (
        <div id={list}>
          <Fold open={open}>
            <ul
              aria-label="Linked accounts"
              className="flex flex-col gap-3 px-4 pt-0.5 pb-4 max-md:px-3.5"
            >
              <Linked source="ig" account={ig} picture={pictures.ig} onConnect={connect} />
              <Linked source="fb" account={fb} picture={pictures.fb} onConnect={connect} />
            </ul>
          </Fold>
        </div>
      )}
    </li>
  )
}

/** One of the two accounts: its picture, its name and where it is, or the way to link it. */
function Linked({
  source,
  account,
  picture,
  onConnect,
}: {
  source: MakeKey
  account: MakeAccount | null
  picture?: string
  onConnect: () => void
}) {
  const name =
    account && (source === 'ig' ? `@${account.name.trim().replace(/^@+/, '')}` : account.name)
  return (
    <li className="flex items-center gap-3.5 max-md:gap-3">
      <span className="flex w-10 shrink-0 justify-center">
        <ProfilePicture
          src={account ? picture : undefined}
          size={32}
          placeholder
          className="rounded-full"
        >
          <span
            className={`flex size-8 items-center justify-center rounded-full bg-surface ${account ? 'text-ink' : 'text-ink-4'}`}
          >
            <PlatformLogo platform={source} size={14} />
          </span>
        </ProfilePicture>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13.5px]">{name ?? LABEL[source]}</span>
        <span className="truncate text-[12.5px] text-ink-4">
          {account ? LABEL[source] : 'Not connected'}
        </span>
      </span>
      {!account && (
        <button
          type="button"
          aria-label={`Connect ${source === 'ig' ? 'Instagram' : 'Facebook'}`}
          onClick={onConnect}
          className="bb-press h-8 shrink-0 rounded-full bg-surface px-3.5 text-[12.5px] font-medium text-ink transition-colors hover:bg-paper"
        >
          Connect
        </button>
      )}
    </li>
  )
}
