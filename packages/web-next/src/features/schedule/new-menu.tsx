'use client'

import * as React from 'react'

import { PlusIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { Sheet } from '@/components/sheet'
import { useMenu } from '@/components/use-menu'
import type { Format } from '@/data/demo'
import { useConnections } from '@/features/connections/connections-store'
import { useStoryAccounts } from '@/features/connections/make'
import { FORMAT_LABEL } from '@/features/publish/model'
import { postersOf, sendsOf } from '@/features/publish/publishers'
import { NewShootForm } from '@/features/shoot/new-shoot'

import { BrandMark } from '@/components/brand-mark'

import { useCalendarPlace } from './calendar-view'
import { Dialog } from './event-form'
import { useBrand } from './posts-store'
import { openTeamEvent } from './team-events'

const FORMATS: Format[] = ['carousel', 'reel', 'story']
const ROW =
  'flex h-9 items-center gap-3 rounded-[8px] px-2.5 text-left text-[13px] transition-colors outline-none hover:bg-surface focus-visible:bg-surface max-md:h-10 max-md:text-[14px]'

/**
 * The one strong button, "New": a menu of what to make, a post, a reel or a story, each with
 * the accounts that post it, then a shoot and an event. A format no linked account can post is
 * greyed and says "Plan only": the composer plans it on the calendar. A shoot opens its form in a
 * dialog (a sheet on a phone), an event the event editor.
 */
export function NewMenu({
  onPost,
  shootDay,
  compact = false,
}: {
  onPost: (format: Format) => void
  /** The day a new shoot or event takes, when the calendar shows one. */
  shootDay?: string
  /** A phone's round "+". */
  compact?: boolean
}) {
  const { brand, brands } = useBrand()
  const all = useCalendarPlace().all && brands.length > 1 && !compact
  const sends = sendsOf(useConnections(brand.id))
  const stories = useStoryAccounts(brand.id)
  const [open, setOpen] = React.useState(false)
  const [shoot, setShoot] = React.useState(false)
  const root = React.useRef<HTMLDivElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)

  useMenu(
    open,
    React.useCallback(() => setOpen(false), []),
    root,
  )

  const pick = (format: Format) => {
    setOpen(false)
    onPost(format)
  }
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={compact ? 'New' : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`bb-press group/new flex items-center rounded-full bg-ink text-page ${compact ? 'size-9 justify-center' : 'h-9 gap-1.5 pr-4 pl-3.5 text-[13px] font-medium whitespace-nowrap transition-[translate,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[0_8px_18px_-8px_rgba(18,18,18,0.55)]'}`}
      >
        {/* On hover the plus turns a quarter; open, it is a cross. */}
        <span
          className={`flex transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${open ? 'rotate-45' : 'group-hover/new:rotate-90'}`}
        >
          <PlusIcon size={compact ? 13 : 12} />
        </span>
        {!compact && 'New'}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="New"
          className="bb-menu absolute top-11 right-0 z-30 flex w-[200px] origin-top-right flex-col rounded-[12px] bg-page p-1 shadow-[0_0_0_1px_var(--line),var(--shadow-pop)]"
        >
          {/* On the calendar of all brands, what is made is for the brand picked last: say so. */}
          {all && (
            <span className="flex items-center gap-2 px-2.5 pt-2 pb-1.5 text-[12px] text-ink-4">
              <BrandMark brandId={brand.id} size={16} />
              {brand.name}
            </span>
          )}
          {FORMATS.map((f) => {
            const posters = postersOf(sends, f, stories)
            // Something posts, but not this: planned on the calendar, never sent.
            const planOnly = sends.length > 0 && posters.length === 0
            return (
              <button
                key={f}
                type="button"
                role="menuitem"
                onClick={() => pick(f)}
                className={`${ROW} ${planOnly ? 'text-ink-4' : 'text-ink'}`}
              >
                <span className="flex-1">{FORMAT_LABEL[f]}</span>
                {planOnly ? (
                  <span className="text-[12px]">Plan only</span>
                ) : (
                  <span className="flex items-center gap-1.5 text-ink-4">
                    {posters.map((k) => (
                      <PlatformLogo key={k} platform={k} size={12} />
                    ))}
                  </span>
                )}
              </button>
            )
          })}
          <span aria-hidden="true" className="mx-2.5 my-1 h-px bg-line" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              setShoot(true)
            }}
            className={`${ROW} text-ink`}
          >
            Shoot
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              openTeamEvent({
                brandId: brand.id,
                date: shootDay,
                returnTo: button.current,
              })
            }}
            className={`${ROW} text-ink`}
          >
            Event
          </button>
        </div>
      )}
      {shoot &&
        (compact ? (
          <Sheet title="New shoot" onClose={() => setShoot(false)}>
            <NewShootForm date={shootDay} />
          </Sheet>
        ) : (
          <Dialog title="New shoot" onClose={() => setShoot(false)} returnTo={button}>
            <NewShootForm date={shootDay} />
          </Dialog>
        ))}
    </div>
  )
}
