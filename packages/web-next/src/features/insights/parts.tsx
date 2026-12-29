'use client'

import * as React from 'react'
import { createPortal } from 'react-dom'

import { CheckIcon, PlusIcon } from '@/components/icons'
import { Media } from '@/components/media'
import { PlatformLogo } from '@/components/platform-logos'
import { useMenu } from '@/components/use-menu'
import { useBrand } from '@/features/schedule/posts-store'

import { makeTag, setTags } from './insights-store'
import type { InsightLabel, InsightPost } from './model'

/** What each channel is called. */
export const CHANNEL_NAME = {
  ig: 'Instagram',
  fb: 'Facebook',
  tt: 'TikTok',
  li: 'LinkedIn',
} as const

/** The arrows in a group of radios: to the next one, round the ends, which is then chosen. */
export function radioKeys(e: React.KeyboardEvent<HTMLElement>) {
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
  if (!by) return
  e.preventDefault()
  const group = e.currentTarget.closest('[role="radiogroup"]')
  const all = [...(group?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
  const next = all[(all.indexOf(e.currentTarget) + by + all.length) % all.length]
  next?.focus()
  next?.click()
}

// ── Tags ─────────────────────────────────────────────────────────────────────────────────────

/** A tag's name; two groups may each have a tag of one name, and those say their group. */
export const tagName = (l: InsightLabel, labels: InsightLabel[]) =>
  l.group && labels.some((x) => x.id !== l.id && x.name === l.name)
    ? `${l.group} ${l.name}`
    : l.name
/** The tag menu's size at its longest, with a little air. */
const MENU = { width: 210, height: 300 }

/** Where the menu opens: under its button, or over it where that side has more room; always inside. */
function placeFor(button: HTMLElement): React.CSSProperties {
  const r = button.getBoundingClientRect()
  const left = Math.max(8, Math.min(r.left, window.innerWidth - MENU.width - 8))
  const under = window.innerHeight - r.bottom - 12
  const over = r.top - 12
  return under >= MENU.height || under >= over
    ? { left, top: r.bottom + 4, maxHeight: Math.min(MENU.height, under) }
    : { left, bottom: window.innerHeight - r.top + 4, maxHeight: Math.min(MENU.height, over) }
}

/** A post's tags, and the menu that changes them. */
export function TagCell({ post, labels }: { post: InsightPost; labels: InsightLabel[] }) {
  const { brand } = useBrand()
  const [open, setOpen] = React.useState(false)
  const [name, setName] = React.useState('')
  const root = React.useRef<HTMLDivElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  const menu = React.useRef<HTMLDivElement>(null)
  useMenu(
    open,
    React.useCallback(() => setOpen(false), []),
    root,
    menu,
  )
  // The menu stands on the page's body, not in the row: a row of stories scrolls and would cut it
  // off, and a faded story would fade it. It follows its button, and closes once that is gone,
  // unless a person types in it: a phone's keyboard moves the page too.
  const [at, setAt] = React.useState<React.CSSProperties>({})
  React.useEffect(() => {
    if (!open) return
    const moved = (e: Event) => {
      if (!button.current || (e.target instanceof Node && menu.current?.contains(e.target))) return
      const r = button.current.getBoundingClientRect()
      const gone =
        r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth
      if (!gone) setAt(placeFor(button.current))
      else if (!(document.activeElement instanceof HTMLInputElement)) setOpen(false)
    }
    // Tab leaves the menu for its button, never for the page behind the post.
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      e.preventDefault()
      setOpen(false)
      button.current?.focus()
    }
    window.addEventListener('keydown', tab)
    window.addEventListener('scroll', moved, true)
    window.addEventListener('resize', moved)
    return () => {
      window.removeEventListener('keydown', tab)
      window.removeEventListener('scroll', moved, true)
      window.removeEventListener('resize', moved)
    }
  }, [open])
  const mine = labels.filter((l) => post.labels.includes(l.id))
  const toggle = (id: string) =>
    void setTags(brand.id, post, (now) =>
      now.includes(id) ? now.filter((x) => x !== id) : [...now, id],
    )
  const typed = name.trim()
  const found = labels.filter((l) => l.name.toLowerCase().includes(typed.toLowerCase()))
  const exact = labels.find((l) => l.name.toLowerCase() === typed.toLowerCase())
  return (
    <div ref={root} className="relative flex min-w-0 items-center">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          mine.length > 0 ? `Tags: ${mine.map((l) => tagName(l, labels)).join(', ')}` : 'Add a tag'
        }
        onClick={(e) => {
          setName('')
          setAt(placeFor(e.currentTarget))
          setOpen((o) => !o)
        }}
        className="group/tag flex min-h-8 min-w-0 flex-wrap items-center gap-1 text-left"
      >
        {mine.map((l) => (
          <span
            key={l.id}
            className="truncate rounded-full bg-surface px-2.5 py-[3px] text-[12px] text-ink-2 transition-colors group-hover/tag:bg-paper group-hover/tag:text-ink"
          >
            {tagName(l, labels)}
          </span>
        ))}
        {mine.length === 0 && (
          <span className="flex h-7 items-center gap-1.5 rounded-full bg-surface pr-3 pl-2.5 text-[12.5px] text-ink-2 transition-colors group-hover/tag:text-ink">
            <PlusIcon size={9} />
            Add a tag
          </span>
        )}
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            style={at}
            className="bb-menu fixed z-50 flex w-[210px] flex-col rounded-[12px] bg-page p-1 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)]"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!typed) return
                setName('')
                if (exact) {
                  if (!post.labels.includes(exact.id)) toggle(exact.id)
                  return
                }
                void makeTag(brand.id, typed).then((l) => {
                  if (l)
                    void setTags(brand.id, post, (now) =>
                      now.includes(l.id) ? now : [...now, l.id],
                    )
                })
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-label="Find or add a tag"
                placeholder="Find or add a tag"
                maxLength={60}
                className="h-9 w-full rounded-[8px] bg-surface px-3 text-[13px] outline-none placeholder:text-ink-4 max-md:text-[16px]"
              />
            </form>
            <div
              role="menu"
              aria-label="Tags"
              className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-1"
            >
              {found.map((l) => {
                const on = post.labels.includes(l.id)
                return (
                  <button
                    key={l.id}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={on}
                    onClick={() => toggle(l.id)}
                    className="flex h-9 shrink-0 items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] text-ink outline-none hover:bg-surface focus-visible:bg-surface"
                  >
                    <span className="flex w-3.5 justify-center">
                      {on && <CheckIcon size={11} />}
                    </span>
                    <span className="truncate">{tagName(l, labels)}</span>
                  </button>
                )
              })}
              {typed && !exact && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.preventDefault()
                    e.currentTarget
                      .closest('div[class*=bb-menu]')
                      ?.querySelector('form')
                      ?.requestSubmit()
                  }}
                  className="flex h-9 shrink-0 items-center gap-2.5 rounded-[8px] px-2 text-left text-[13px] text-ink outline-none hover:bg-surface focus-visible:bg-surface"
                >
                  <span className="flex w-3.5 justify-center">
                    <PlusIcon size={10} />
                  </span>
                  <span className="truncate">Add “{typed}”</span>
                </button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}

/** The keyboard goes on from the page itself, where the thing that was pressed is gone. */
export function restOnPage() {
  const main = document.querySelector('main')
  if (!main) return
  main.tabIndex = -1
  main.style.outline = 'none'
  main.focus({ preventScroll: true })
}

// ── Posts ────────────────────────────────────────────────────────────────────────────────────

export const KIND_NAME = {
  photo: 'Photo',
  carousel: 'Carousel',
  reel: 'Reel',
  video: 'Video',
  story: 'Story',
  text: 'Text',
} as const

/** The first line of what a post says, or nothing. */
export const firstLine = (post: InsightPost) => post.caption.trim().split('\n')[0]!.trim()

/** What stands under a cover: its first line, unless the cover already says it. */
export const titleOf = (post: InsightPost) =>
  (post.cover && firstLine(post)) || KIND_NAME[post.kind]

export function Cover({
  post,
  sizes = '64px',
  tall = false,
  small = false,
  lit = false,
}: {
  post: InsightPost
  sizes?: string
  /** Whether its box has a picture's height: more of the words fit. */
  tall?: boolean
  /** A row's thumbnail: its words are beside it, so without a picture it is the mark alone. */
  small?: boolean
  /** One of the few large ones: a light passes over its box until the picture is here. */
  lit?: boolean
}) {
  const [failed, setFailed] = React.useState(false)
  const [here, setHere] = React.useState(false)
  if (post.cover && !failed)
    return (
      <span
        className="absolute inset-0"
        onErrorCapture={() => setFailed(true)}
        onLoadCapture={() => setHere(true)}
        onLoadedDataCapture={() => setHere(true)}
      >
        {lit && !here && (
          <span aria-hidden="true" className="absolute inset-0">
            <span className="bb-shine block size-full" />
          </span>
        )}
        <Media src={post.cover} sizes={sizes} />
      </span>
    )
  // No picture was kept: the first words stand in for it. One that fails to load has its words
  // beside it already.
  const words = !small && !post.cover && firstLine(post)
  return words ? (
    <span className="@container absolute inset-0 bg-surface">
      <span className="block p-4 max-md:p-5 @max-[190px]:p-3.5">
        <span
          className={`font-display text-[17px] @max-[190px]:text-[15px] leading-[1.3] tracking-[-0.01em] wrap-anywhere text-ink-2 ${tall ? 'line-clamp-7 max-lg:line-clamp-5' : 'line-clamp-4 max-lg:line-clamp-2 max-md:line-clamp-3'}`}
        >
          {words}
        </span>
      </span>
    </span>
  ) : (
    <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface text-[12.5px] text-ink-4">
      <PlatformLogo platform={post.channel} size={small ? 16 : 22} />
      {/* Off the middle, for what stands over the foot of a card. */}
      {!small && <span className="mb-8">No picture</span>}
    </span>
  )
}
