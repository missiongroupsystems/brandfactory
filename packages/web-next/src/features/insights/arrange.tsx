'use client'

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import * as React from 'react'

import { usePhone } from '@/components/use-phone'

import { CARD } from './cards'

export type CardId = 'verdict' | 'best' | 'topics' | 'accounts'
const ALL: CardId[] = ['verdict', 'best', 'topics', 'accounts']
export const CARD_NAME: Record<CardId, string> = {
  verdict: 'Overview',
  best: 'Best posts',
  topics: 'Topics',
  accounts: 'Accounts',
}
/** These two stand side by side where they meet. */
const HALF = new Set<CardId>(['topics', 'accounts'])

interface Layout {
  order: CardId[]
  hidden: CardId[]
}
const START: Layout = { order: ALL, hidden: [] }
const KEY = 'bb-insights-cards'

/** What was kept, with any card it does not know of yet put at the end. */
export function layoutIn(kept: string | null): Layout {
  try {
    const { order, hidden } = JSON.parse(kept ?? '') as Partial<Layout>
    const mine = [...new Set(order ?? [])].filter((id) => ALL.includes(id))
    return {
      order: [...mine, ...ALL.filter((id) => !mine.includes(id))],
      hidden: (hidden ?? []).filter((id) => ALL.includes(id)),
    }
  } catch {
    return START
  }
}

let layout: Layout | undefined
const listeners = new Set<() => void>()
function current(): Layout {
  if (layout) return layout
  let kept: string | null = null
  try {
    kept = window.localStorage.getItem(KEY)
  } catch {
    // A browser that keeps nothing: the usual order.
  }
  return (layout = layoutIn(kept))
}
function keep(next: Layout) {
  layout = next
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // It stands for this visit.
  }
  listeners.forEach((l) => l())
}

/** This person's order of the cards, kept in this browser. */
export function useLayout(): Layout {
  return React.useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => {
        listeners.delete(l)
      }
    },
    current,
    () => START,
  )
}

/** The cards in this person's order; while arranging, each is short, with a handle to drag it by. */
export function Cards({
  cards,
  arranging,
  wide,
}: {
  /** One that takes a whole line here, though it could share it. */
  wide?: CardId
  /** What each card holds; a card with nothing to say is left out. */
  cards: Partial<Record<CardId, React.ReactNode>>
  arranging: boolean
}) {
  const { order, hidden } = useLayout()
  const half = (id?: CardId) => !!id && id !== wide && HALF.has(id)
  const phone = usePhone()
  const there = order.filter((id) => cards[id])
  // On a phone the answer has the number and the dates that the other cards are read by: it stays.
  const stays = (id: CardId) => phone && id === 'verdict'
  const shown = there.filter((id) => stays(id) || !hidden.includes(id))
  if (shown.length === 0 && there.length > 0 && !arranging)
    return (
      <p className="pt-4 text-[15px] text-ink-3">Every card is hidden. Arrange brings them back.</p>
    )
  if (arranging) return <Arrange cards={cards} there={there} hidden={hidden} order={order} />
  return (
    <div className="grid grid-cols-2 items-stretch gap-4 max-lg:grid-cols-1 max-md:flex max-md:flex-col max-md:gap-3">
      {shown.map((id, i) => {
        // Two halves that follow each other share a line; one alone takes all of it.
        let run = 0
        while (half(shown[i - 1 - run])) run++
        const paired = half(id) && (run % 2 === 1 || half(shown[i + 1]))
        return (
          <div
            key={id}
            data-card={id}
            className={
              phone
                ? `min-w-0 ${id === 'verdict' && i > 0 ? 'pt-4' : ''}`
                : `${CARD} min-w-0 ${paired ? '' : 'lg:col-span-2'}`
            }
          >
            {cards[id]}
          </div>
        )
      })}
    </div>
  )
}

function Arrange({
  cards,
  there,
  hidden,
  order,
}: Layout & { cards: Partial<Record<CardId, React.ReactNode>>; there: CardId[] }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const phone = usePhone()
  const said = (id: string | number) => CARD_NAME[id as CardId]
  return (
    <DndContext
      id="insights-cards"
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${said(active.id)}.`,
          onDragOver: ({ active, over }) =>
            over ? `${said(active.id)} is at the place of ${said(over.id)}.` : undefined,
          onDragEnd: ({ active }) => `${said(active.id)} was put down.`,
          onDragCancel: ({ active }) => `${said(active.id)} was put back.`,
        },
      }}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return
        keep({
          hidden,
          order: arrayMove(
            order,
            order.indexOf(active.id as CardId),
            order.indexOf(over.id as CardId),
          ),
        })
      }}
    >
      <SortableContext items={there} strategy={verticalListSortingStrategy}>
        <ul aria-label="Cards" className="flex flex-col gap-3">
          {there.map((id) => (
            <Handle
              key={id}
              id={id}
              off={hidden.includes(id) && !(phone && id === 'verdict')}
              onOff={
                phone && id === 'verdict'
                  ? undefined
                  : () =>
                      keep({
                        order,
                        hidden: hidden.includes(id)
                          ? hidden.filter((h) => h !== id)
                          : [...hidden, id],
                      })
              }
            >
              {cards[id]}
            </Handle>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function Handle({
  id,
  off,
  onOff,
  children,
}: {
  id: CardId
  off: boolean
  /** Absent on a card that always stays. */
  onOff?: () => void
  children: React.ReactNode
}) {
  const {
    setNodeRef,
    attributes,
    listeners: drag,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })
  const name = CARD_NAME[id]
  const phone = usePhone()
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={`relative overflow-hidden border bg-page ${phone ? 'rounded-[22px]' : 'rounded-[18px]'} ${isDragging ? 'z-10 border-line-strong shadow-lift' : 'border-line'}`}
    >
      <div className="flex items-center gap-2 pr-3">
        {/* The whole line lifts the card: a small grip is hard to hold on a phone. */}
        <button
          type="button"
          {...attributes}
          {...drag}
          aria-label={`Move ${name}`}
          className="flex h-14 min-w-0 flex-1 cursor-grab touch-none items-center gap-3 pl-4 text-left text-[15px] font-medium active:cursor-grabbing"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="text-ink-4">
            <path
              d="M2 5.5h12M2 10.5h12"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className={off ? 'text-ink-4' : ''}>{name}</span>
        </button>
        {onOff && (
          <button
            type="button"
            onClick={onOff}
            aria-label={`${off ? 'Show' : 'Hide'} ${name}`}
            className="h-9 rounded-full bg-surface px-4 text-[13px] font-medium transition-colors hover:bg-track"
          >
            {off ? 'Show' : 'Hide'}
          </button>
        )}
      </div>
      {/* What the card is, at a glance: a look at its top, not to be pressed. */}
      {!off && !phone && (
        <div inert className="relative h-[112px] overflow-hidden px-4">
          <div className="origin-top-left scale-[0.6] [&_h2]:hidden" style={{ width: '166.7%' }}>
            {children}
          </div>
          <span className="absolute inset-0 bg-linear-to-b from-transparent to-page" />
        </div>
      )}
    </li>
  )
}
