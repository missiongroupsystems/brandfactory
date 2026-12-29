'use client'

import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { ChevronIcon, CloseIcon, PlusIcon } from '@/components/icons'
import { Combobox, type Suggestion } from '@/components/suggest'
import { useBrand } from '@/features/schedule/posts-store'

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
  const [busy, setBusy] = React.useState(false)
  const [typed, setTyped] = React.useState('')
  /** The account whose removal waits for a second press. */
  const [removing, setRemoving] = React.useState<string | null>(null)
  /** Whose brands are open to change. */
  const [picking, setPicking] = React.useState<string | null>(null)
  const field = React.useRef<HTMLFormElement>(null)
  const who = React.useId()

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

  async function add(text: string) {
    if (!text.trim()) return
    const handle = usernameOf(text)
    if (!handle) {
      setError('That is not an Instagram username.')
      return
    }
    if (await act(() => allowPerson(brandId, handle))) setTyped('')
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
    <div aria-busy={busy} className="flex flex-col gap-10">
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
              // A person picked by a part of their name waits for Add: Enter on it must not let in
              // someone other than who was typed.
              onPick={(value) =>
                usernameOf(typed) === usernameOf(value) ? void add(value) : setTyped(value)
              }
              submits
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
                  below={
                    picking === p.handle && (
                      <BrandPicks
                        id={`${who}-brands`}
                        label={`Brands @${p.handle} can save to`}
                        brands={own}
                        picked={p.brands ?? null}
                        onPick={(to) => void act(() => letSaveTo(brandId, p.handle, to))}
                      />
                    )
                  }
                >
                  {own.length > 1 && (
                    <button
                      type="button"
                      aria-expanded={picking === p.handle}
                      aria-controls={picking === p.handle ? `${who}-brands` : undefined}
                      aria-label={`Brands @${p.handle} can save to: ${brandsWord(p.brands, own)}`}
                      onClick={() => setPicking((h) => (h === p.handle ? null : p.handle))}
                      className={`${SMALL} ${RING} max-w-[45%] gap-1.5 bg-surface text-ink-2 hover:text-ink`}
                    >
                      <span className="truncate">{brandsWord(p.brands, own)}</span>
                      <span
                        className={`text-ink-4 transition-transform ${picking === p.handle ? 'rotate-180' : ''}`}
                      >
                        <ChevronIcon size={8} />
                      </span>
                    </button>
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
  below,
  children,
}: {
  person: SavePerson
  name: string
  face?: string
  /** What opens under the row. */
  below?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <li className="flex flex-col">
      <div className="flex min-h-12 items-center gap-2">
        <Face handle={p.handle} src={face} />
        <span className="flex min-w-0 flex-1 flex-col pl-1">
          <span className="truncate text-[14px] font-medium">@{p.handle}</span>
          {name && <span className="truncate text-[12.5px] text-ink-4">{name}</span>}
        </span>
        {children}
      </div>
      {below}
    </li>
  )
}

/** "All brands", "Casa Vostra", "3 brands". */
function brandsWord(picked: string[] | null | undefined, brands: { id: string; name: string }[]) {
  if (!picked) return 'All brands'
  if (picked.length === 1) return brands.find((b) => b.id === picked[0])?.name ?? '1 brand'
  return `${picked.length} brands`
}

/** The brands one person may save to, in place under their row: every brand, or the ones ticked. */
function BrandPicks({
  id,
  label,
  brands,
  picked,
  onPick,
}: {
  id: string
  label: string
  brands: { id: string; name: string }[]
  picked: string[] | null
  onPick: (to: string[] | null) => void
}) {
  const chip = (on: boolean) =>
    `flex h-9 max-w-full items-center rounded-full px-3.5 text-[13px] font-medium transition-colors ${RING} ${on ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:text-ink'}`
  return (
    <div id={id} role="group" aria-label={label} className="flex flex-wrap gap-1.5 pt-1 pb-3 pl-11">
      <button
        type="button"
        aria-pressed={picked === null}
        onClick={() => picked !== null && onPick(null)}
        className={chip(picked === null)}
      >
        All brands
      </button>
      {brands.map((b) => {
        const on = picked?.includes(b.id) ?? false
        return (
          <button
            key={b.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              const to = on ? picked!.filter((x) => x !== b.id) : [...(picked ?? []), b.id]
              // The last one stays: none at all is what taking the person off is for.
              if (to.length > 0) onPick(to)
            }}
            className={chip(on)}
          >
            <span className="truncate">{b.name}</span>
          </button>
        )
      })}
    </div>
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
  onSaveTo: (brand: string | null) => void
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
        // The browser's own list under a pill that is as wide as its choice.
        <span className="relative inline-flex max-w-[55%] shrink-0 items-center rounded-full bg-surface text-ink-2 focus-within:shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)] hover:text-ink">
          <span
            aria-hidden="true"
            className="flex h-9 min-w-0 items-center gap-1.5 px-3.5 text-[13px] font-medium"
          >
            <span className="truncate">
              {brands.find((b) => b.id === a.brand)?.name ?? 'Any brand'}
            </span>
            <span className="text-ink-4">
              <ChevronIcon size={8} />
            </span>
          </span>
          <select
            aria-label={`Where @${a.username} saves`}
            value={a.brand ?? ''}
            onChange={(e) => onSaveTo(e.target.value || null)}
            className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
          >
            <option value="">Any brand: it asks which</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </span>
      )}
      <Remove label={`Remove @${a.username}`} onClick={() => onAsk(true)} />
    </li>
  )
}
