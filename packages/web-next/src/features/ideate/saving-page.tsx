'use client'

import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { CloseIcon, PlusIcon } from '@/components/icons'
import { Combobox, type Suggestion } from '@/components/suggest'
import { useBrand } from '@/features/schedule/posts-store'

import { BrandMenu } from './brand-menu'
import {
  allowPerson,
  connectSaving,
  dropPerson,
  letSaveTo,
  loadSaving,
  removeAccount,
  type SaveAccount,
  type SavePerson,
  type Saving,
  saveTo,
  useSaveFaces,
  useSaving,
  useSavingFailed,
} from './capture'
import { Face } from './face'

const RING = 'outline-none focus-visible:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)]'
const SMALL =
  'flex h-9 shrink-0 items-center justify-center rounded-full px-3.5 text-[13px] font-medium transition-colors'

/** The server's words as a sentence. */
const sentence = (err: unknown) => {
  const s = err instanceof Error && err.message ? err.message : 'That did not work.'
  return `${s[0]!.toUpperCase()}${s.slice(1)}${/[.!?]$/.test(s) ? '' : '.'}`
}

const LINK = /^(https?:\/\/)?((www|m)\.)?instagram\.com\//i

/** A username as Instagram spells it, from what a person types or pastes; null when it is none. */
export function usernameOf(typed: string): string | null {
  const link = LINK.test(typed.trim())
  // Another site's link, or no username at all.
  if (!link && typed.includes('/')) return null
  const t = typed
    .trim()
    .replace(LINK, '')
    // A story's link names whose it is.
    .replace(link ? /^stories\/(?!highlights\/)/i : /$^/, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '')
    .toLowerCase()
  // A link to a post names nobody.
  if (link && /^(p|reels?|tv|stories|explore|share)$/.test(t)) return null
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
 * Save by DM (`/saving`, from the menu under the person's own picture): the company's Instagram
 * accounts that take shared reels and posts, and the trusted senders they answer. For its owners
 * and admins. Each change is kept at once.
 */
export function SavingPage() {
  const { brand, companies } = useBrand()
  const saving = useSaving(brand.id)
  const failed = useSavingFailed(brand.id)
  const company = companies.find((c) => c.id === brand.orgId)
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main
        key={brand.orgId}
        className="bb-swap mx-auto flex w-full max-w-[480px] flex-col gap-10 px-4 pt-10 pb-24 max-md:pt-4"
      >
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">
            Save by DM
            {companies.length > 1 && company && (
              <span className="font-normal text-ink-4"> {company.name}</span>
            )}
          </h1>
          <p className="text-[14px] leading-[1.45] text-balance text-ink-3">
            Share a reel or a post to your Instagram account, and it lands in Ideas.
          </p>
        </div>
        {!saving && failed && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-[14px] text-ink-2">
              This page did not load.
            </p>
            <button
              type="button"
              onClick={() => void loadSaving(brand.id).catch(() => undefined)}
              className={`${SMALL} ${RING} bg-surface text-ink hover:bg-surface-2`}
            >
              Try again
            </button>
          </div>
        )}
        {saving &&
          (saving.manage ? (
            <Settings brandId={brand.id} saving={saving} />
          ) : (
            <p className="text-[14px] text-ink-3">
              {company
                ? 'Instagram is not set up for this company yet.'
                : 'Only an owner or admin can change this.'}
            </p>
          ))}
      </main>
    </div>
  )
}

function Settings({ brandId, saving }: { brandId: string; saving: Saving }) {
  const { brand, brands } = useBrand()
  const own = brands.filter((b) => b.orgId === brand.orgId)
  const faces = useSaveFaces(brandId, saving)
  const [error, setError] = React.useState<string | null>(null)
  /** How many changes are on their way. */
  const [busy, setBusy] = React.useState(0)
  const last = React.useRef<Promise<unknown>>(Promise.resolve())
  const [typed, setTyped] = React.useState('')
  /** The account whose removal waits for a second press. */
  const [removing, setRemoving] = React.useState<string | null>(null)
  const field = React.useRef<HTMLFormElement>(null)
  const who = React.useId()

  /** One change after another, in the order pressed; a refusal shows here. */
  function act(run: () => Promise<unknown>): Promise<boolean> {
    setBusy((n) => n + 1)
    setError(null)
    const done = last.current.then(run).then(
      () => true,
      (err: unknown) => {
        setError(sentence(err))
        return false
      },
    )
    last.current = done
    return done.finally(() => setBusy((n) => n - 1))
  }

  async function add(text: string) {
    if (!text.trim()) return
    const handle = usernameOf(text)
    if (!handle) {
      setError('That is not an Instagram username.')
      return
    }
    // Empty at once: a second Enter must not send what was typed before the pick.
    setTyped('')
    if (!(await act(() => allowPerson(brandId, handle)))) setTyped((t) => t || text)
  }

  const { accounts, people, asking } = saving
  const some = accounts.length > 0
  const name = (p: SavePerson) =>
    p.name || faces.recent.find((r) => r.handle === p.handle)?.name || ''
  // To pick from: who messaged one of the accounts and is not on the list.
  const options: Suggestion[] = faces.recent
    .filter((r) => ![...people, ...asking].some((p) => p.handle === r.handle))
    .map((r) => ({
      value: `@${r.handle}`,
      ...(r.name && { name: r.name, detail: `@${r.handle}` }),
      initials: r.handle[0]!.toUpperCase(),
      ...(r.picture && { picture: r.picture }),
    }))

  return (
    <div aria-busy={busy > 0} className="flex flex-col gap-10">
      <section aria-label="Accounts" className="flex flex-col gap-3">
        {some && (
          <ul className="flex flex-col gap-1">
            {accounts.map((a) => (
              <Account
                key={a.id}
                account={a}
                picture={faces.accounts[a.id]}
                brands={own}
                asked={removing === a.id}
                onSaveTo={(to) => act(() => saveTo(brandId, a.id, to))}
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
        <button
          type="button"
          onClick={() => void act(() => connectSaving(brandId))}
          className={`${SMALL} ${RING} w-fit gap-2 ${some ? 'bg-surface text-ink hover:bg-surface-2' : 'bg-ink text-page hover:opacity-85'}`}
        >
          <PlusIcon size={11} />
          Add an account
        </button>
        {error && !some && (
          <p role="alert" className="text-[13px] text-fail-ink">
            {error}
          </p>
        )}
      </section>

      {some && (
        <section aria-labelledby={who} className="flex flex-col gap-3">
          <h2 id={who} className="text-[15px] font-semibold">
            Trusted senders
          </h2>
          <form
            ref={field}
            onSubmit={(e) => {
              e.preventDefault()
              void add(typed)
            }}
            className="flex h-11 items-center rounded-[12px] bg-surface pr-1 focus-within:shadow-[0_0_0_2px_var(--line-strong)]"
          >
            <Combobox
              aria-label="Instagram username"
              placeholder="Add an Instagram username"
              value={typed}
              onChange={(text) => {
                setTyped(text)
                setError(null)
              }}
              options={options}
              create={(text) => {
                const handle = usernameOf(text)
                return handle ? `@${handle}` : ''
              }}
              anchor={field}
              onPick={(value) => void add(value)}
              strict
              className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-[14px] text-ink outline-none placeholder:text-ink-4 max-md:text-[16px]"
            />
            {typed.trim() && (
              <button
                type="submit"
                className={`${SMALL} ${RING} bg-ink text-page hover:opacity-85`}
              >
                Add
              </button>
            )}
          </form>
          {error && (
            <p role="alert" className="text-[13px] text-fail-ink">
              {error}
            </p>
          )}
          {asking.length + people.length > 0 ? (
            <ul aria-label="Trusted senders" className="flex flex-col gap-1">
              {asking.map((p) => (
                <Person
                  key={p.handle}
                  person={p}
                  name="Shared a post"
                  face={faces.people[p.handle]}
                >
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
                </Person>
              ))}
              {people.map((p) => (
                <Person
                  key={p.handle}
                  person={p}
                  name={name(p)}
                  face={faces.people[p.handle]}
                  wrong={!accounts.some((a) => !a.brand || !p.brands || p.brands.includes(a.brand))}
                >
                  {own.length > 1 && (
                    <BrandMenu
                      many
                      label={`Brands @${p.handle} can save to`}
                      brands={own}
                      picked={p.brands ?? null}
                      every="All brands"
                      onPick={(to) => act(() => letSaveTo(brandId, p.handle, to))}
                    />
                  )}
                  <Remove
                    label={`Remove @${p.handle}`}
                    onClick={() => void act(() => dropPerson(brandId, p.handle))}
                  />
                </Person>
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
  )
}

/** Someone on the list, or who asks to be: their picture, username and name. */
function Person({
  person: p,
  name,
  face,
  wrong,
  children,
}: {
  person: SavePerson
  name: string
  face?: string
  /** Each account saves to a brand they may not. */
  wrong?: boolean
  children: React.ReactNode
}) {
  return (
    <li className="flex min-h-12 items-center gap-2">
      <Face handle={p.handle} src={face} />
      <span className="flex min-w-0 flex-1 flex-col pl-1">
        <span className="truncate text-[14px] font-medium">@{p.handle}</span>
        {wrong ? (
          <span className="text-[12.5px] text-fail-ink">No account saves to their brands</span>
        ) : (
          name && <span className="truncate text-[12.5px] text-ink-4">{name}</span>
        )}
      </span>
      {children}
    </li>
  )
}

/** One save account: its name, the brand it saves to, and its removal in two presses. */
function Account({
  account: a,
  picture,
  brands,
  asked,
  onSaveTo,
  onAsk,
  onRemove,
  onAgain,
}: {
  account: SaveAccount
  picture?: string
  brands: { id: string; name: string }[]
  asked: boolean
  onSaveTo: (brand: string | null) => Promise<boolean>
  onAsk: (on: boolean) => void
  onRemove: () => void
  onAgain: () => void
}) {
  if (asked) {
    return (
      <li className="flex min-h-12 items-center gap-2">
        <Face handle={a.username} src={picture} />
        <span className="min-w-0 flex-1 truncate pl-1 text-[14px]">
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
  return (
    <li className="flex min-h-12 items-center gap-2">
      <Face handle={a.username} src={picture} />
      <span className="flex min-w-0 flex-1 flex-col pl-1">
        <span className="truncate text-[14px] font-medium">@{a.username}</span>
        {a.dead && <span className="text-[12.5px] text-fail-ink">Stopped working</span>}
      </span>
      {a.dead ? (
        <button
          type="button"
          onClick={onAgain}
          className={`${SMALL} ${RING} bg-surface text-ink hover:bg-surface-2`}
        >
          Connect again
        </button>
      ) : (
        <BrandMenu
          label={`Where @${a.username} saves`}
          brands={brands}
          picked={a.brand ? [a.brand] : null}
          every="Any brand"
          onPick={(to) => onSaveTo(to?.[0] ?? null)}
        />
      )}
      <Remove label={`Remove @${a.username}`} onClick={() => onAsk(true)} />
    </li>
  )
}
