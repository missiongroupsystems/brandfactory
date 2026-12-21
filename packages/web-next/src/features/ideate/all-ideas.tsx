'use client'

import * as React from 'react'

import { CloseIcon, PlusIcon } from '@/components/icons'
import { LoadingDots } from '@/components/loading-dots'
import type { BrandId } from '@/data/brands'
import { boardsOf, moodboardOf, pastedReferences, type Reference } from '@/data/ideas'
import { BrandPicker, BrandTag } from '@/features/all-brands/parts'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'

import { slotsOf, type Slot } from './idea-parts'
import { dealt, foldersOf, IdeaView, Masonry, NEW_IDEA_LINE, usePlanIdea } from './ideate-page'
import { NoIdeas } from './no-ideas'
import {
  addIdeaFromPosts,
  ideasIn,
  ideasLoaded,
  pinsLoading,
  readBoardsOf,
  useAllIdeas,
} from './ideas-store'

/**
 * The ideas page on All brands. Each brand's items are drawn in its own `BrandScope`, so a card's
 * buttons read and write its brand only; the brand row above narrows the page to one brand, with
 * everything the page does for one brand.
 */

const GRID =
  'grid grid-cols-4 gap-x-6 gap-y-10 max-xl:grid-cols-3 max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-7'

/**
 * Every brand's ideas in one grid, by day, each with its brand's logo and name. "New idea" asks
 * which brand first, then opens that brand's moodboard, where an idea starts.
 */
export function AllIdeas({
  onToast,
  onNew,
}: {
  onToast: (t: string) => void
  onNew: (brandId: string) => void
}) {
  const { brands, weeksOf, byId } = useBrand()
  const everyone = useAllIdeas()
  const [asking, setAsking] = React.useState(false)
  // On the core, "No ideas yet" waits for every brand's state: until then the list is not known.
  const ready = brands.every((b) => ideasLoaded(ideasIn(everyone, b.id)))
  const slots = React.useMemo(
    () =>
      brands
        .flatMap((b) =>
          slotsOf(ideasIn(everyone, b.id), false, weeksOf(b.id), byId).map((s) => ({
            ...s,
            brandId: b.id,
          })),
        )
        // By day across brands; unsent ideas after the dated ones.
        .sort((a, b) => (a.date ?? '~').localeCompare(b.date ?? '~')),
    [brands, everyone, weeksOf, byId],
  )
  return (
    <section aria-label="Ideas" className="flex flex-col gap-6">
      {slots.length === 0 && ready ? (
        <NoIdeas ideas line={NEW_IDEA_LINE} action="New idea" onAction={() => setAsking(true)} />
      ) : (
        <ul className={GRID}>
          {slots.map((slot) => (
            <li key={`${slot.brandId}:${slot.card.id}`}>
              <BrandScope brandId={slot.brandId}>
                <OneIdea slot={slot} onToast={onToast} />
              </BrandScope>
            </li>
          ))}
          <li>
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-(--cal-ghost) text-ink-4 transition-colors hover:border-(--line-strong) hover:text-ink"
            >
              <PlusIcon size={14} />
              <span className="text-[13px] font-medium">New idea</span>
            </button>
          </li>
        </ul>
      )}
      {asking && (
        <BrandPicker
          title="New idea for"
          lead="It starts from the brand's moodboard."
          onPick={(id) => {
            setAsking(false)
            onNew(id)
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </section>
  )
}

/** One card, inside its brand's scope: "Plan it" puts it on its own brand's calendar. */
function OneIdea({ slot, onToast }: { slot: Slot; onToast: (t: string) => void }) {
  const plan = usePlanIdea(onToast)
  return (
    <IdeaView
      slot={slot}
      onPlan={() => plan(slot.card)}
      picked={null}
      onPick={() => {}}
      showBrand
    />
  )
}

/**
 * Every brand's moodboard as one board, the brands dealt in turn so each shows near the top, each
 * pin with its brand's logo. An idea grows from one brand's posts: once a pin is picked, the other
 * brands' pins fade and cannot join. Adding a source is one brand's: the brand row does it.
 */
export function AllBoard({
  onPlanned,
  onPick,
}: {
  onPlanned: (id: string, brandId: string) => void
  /** Narrows the page to one brand's moodboard, where its sources are added. */
  onPick: (brandId: string) => void
}) {
  const { brands } = useBrand()
  const [asking, setAsking] = React.useState(false)
  const everyone = useAllIdeas()
  const ids = brands.map((b) => b.id as BrandId)
  // On the core each brand's live Pinterest board is read once, as one brand's page reads its own.
  React.useEffect(() => readBoardsOf(ids), [ids.join(), everyone]) // eslint-disable-line react-hooks/exhaustive-deps
  const [selected, setSelected] = React.useState<string[]>([])

  // `brand:id` keys: one Pinterest account can feed several brands the same pin.
  const entries = new Map<string, { brandId: string; id: string; ref: Reference }>()
  const lists = ids.map((b) => {
    const { references } = moodboardOf(b)
    const folders = foldersOf(
      boardsOf(b),
      references,
      pastedReferences(b),
      ideasIn(everyone, b).sources,
    )
    return dealt(folders.map((f) => f.pins)).flatMap((ref) => {
      const key = `${b}:${ref.id}`
      if (entries.has(key)) return []
      entries.set(key, { brandId: b, id: ref.id, ref })
      return [{ ...ref, id: key }]
    })
  })
  const pins = dealt(lists)
  const picked = selected.flatMap((k) => entries.get(k) ?? [])
  const brandPicked = picked[0]?.brandId

  function toggle(key: string) {
    const entry = entries.get(key)
    if (!entry) return
    if (selected.includes(key)) return setSelected(selected.filter((k) => k !== key))
    if (brandPicked && entry.brandId !== brandPicked) return
    setSelected([...selected, key])
  }

  function plan() {
    if (!brandPicked) return
    const id = addIdeaFromPosts(
      brandPicked as BrandId,
      picked.map((p) => p.ref),
    )
    setSelected([])
    onPlanned(id, brandPicked)
  }

  // Pinterest's pins of some brand still on their way, or a brand's state not in yet: no verdict.
  if (pins.length === 0 && ids.some((b) => pinsLoading(b))) {
    return <LoadingDots label="Loading the moodboard" className="py-24" />
  }
  if (pins.length === 0 && !ids.every((b) => ideasLoaded(ideasIn(everyone, b)))) return null
  if (pins.length === 0) {
    return (
      <>
        <NoIdeas
          line="Pick a brand to bring in its moodboard."
          action="Pick a brand"
          onAction={() => setAsking(true)}
        />
        {asking && (
          <BrandPicker
            title="Moodboard of"
            onPick={(id) => {
              setAsking(false)
              onPick(id)
            }}
            onClose={() => setAsking(false)}
          />
        )}
      </>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="sticky top-(--header) z-30 -mx-10 flex h-[52px] items-center bg-page px-10 max-md:-mx-4 max-md:px-4">
        {picked.length === 0 && (
          <span className="text-[13px] text-ink-4">Pick posts of one brand to plan an idea.</span>
        )}
        {picked.length > 0 && brandPicked && (
          <div role="region" aria-label="Selection" className="flex w-full items-center gap-3">
            <button
              type="button"
              aria-label="Clear the selection"
              onClick={() => setSelected([])}
              className="-ml-2 flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:text-ink"
            >
              <CloseIcon />
            </button>
            <span className="text-[13px] font-medium tabular-nums">{picked.length} selected</span>
            <BrandTag brandId={brandPicked} />
            <button
              type="button"
              onClick={plan}
              className="bb-press ml-auto flex h-9 shrink-0 items-center rounded-full bg-ink px-4 text-[13px] font-medium text-page hover:opacity-85"
            >
              Plan idea from this
            </button>
          </div>
        )}
      </div>
      <BrandScope brandId={brandPicked ?? ids[0]!}>
        <Masonry
          pins={pins}
          selected={selected}
          onToggle={toggle}
          brandOf={(key) => entries.get(key)}
          blocked={(key) => brandPicked !== undefined && entries.get(key)?.brandId !== brandPicked}
        />
      </BrandScope>
    </div>
  )
}
