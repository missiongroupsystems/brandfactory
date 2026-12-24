'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { LoadingDots } from '@/components/loading-dots'
import { usePickBrand } from '@/features/all-brands/hooks'
import { Dropdown } from '@/features/brand/replies/dropdown'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'

import { useInsights } from './insights-store'
import {
  POST_MEASURES,
  STORY_MEASURES,
  said,
  type Measure,
  type MeasureId,
  type Period,
} from './model'
import { Move, figureOf, type Figure } from './parts'
import { sceneOf, type Scene } from './scene'

/** Every brand on the same numbers, sorted by a press on one; a brand's name opens it. */
export function AllBrands({ period, show }: { period: Period; show: 'posts' | 'stories' }) {
  const { brands } = useBrand()
  const pick = usePickBrand()
  const measures = (show === 'stories' ? STORY_MEASURES : POST_MEASURES).filter((m) => !m.more)
  const [by, setBy] = React.useState<MeasureId>(measures[0]!.id)
  const lead = measures.find((m) => m.id === by) ?? measures[0]!
  const got = useInsights(
    brands.map((b) => b.id),
    { from: period.before.from, to: period.to },
  )
  const rows = brands
    .map((brand) => {
      const mine = got[brand.id]!
      const scene = mine.list && sceneOf(mine.list, period, { show, tag: null })
      return {
        brand,
        mine,
        scene,
        figures: scene && measures.map((m) => counted(figureOf(m, scene), scene)),
      }
    })
    .sort((a, b) => {
      const of = (r: typeof a) => r.figures?.find((f) => f.measure.id === lead.id)?.now ?? -1
      return of(b) - of(a)
    })
  const grid =
    'grid grid-cols-[minmax(150px,1.8fr)_repeat(3,minmax(110px,1fr))] items-center gap-5 max-md:grid-cols-[minmax(0,1fr)_auto]'
  return (
    <div className="flex flex-col">
      {/* A phone has room for one number: this chooses it. */}
      <div className="flex justify-end pb-2 md:hidden">
        <Dropdown
          size="sm"
          align="right"
          label="Number"
          value={lead.id}
          choices={measures.map((m) => ({ value: m.id, label: m.label }))}
          onChange={setBy}
        />
      </div>
      <div className={`${grid} h-10 border-b border-line max-md:hidden`}>
        <span />
        {measures.map((m) => (
          <button
            key={m.id}
            type="button"
            title={m.hint}
            aria-pressed={m.id === lead.id}
            onClick={() => setBy(m.id)}
            className={`text-right text-[12px] transition-colors hover:text-ink ${m.id === lead.id ? 'font-medium text-ink' : 'text-ink-4'}`}
          >
            {m.label}
          </button>
        ))}
      </div>
      {rows.length > 1 && rows.every((r) => r.scene) && (
        <div role="group" aria-label="All brands" className={`${grid} border-b border-line py-5`}>
          <span className="text-[15px] font-medium">All brands</span>
          <Cells
            figures={together(
              rows.map((r) => r.scene!),
              period,
              measures,
            )}
            lead={lead.id}
          />
        </div>
      )}
      <ul aria-label="Brands" className="flex flex-col">
        {rows.map(({ brand, mine, scene, figures }) => (
          <li key={brand.id} className="border-b border-(--cal-line)">
            <BrandScope brandId={brand.id}>
              <button
                type="button"
                onClick={() => pick(brand.id)}
                aria-label={`${brand.name}: open its insights.${(figures ?? []).map((f) => ` ${f.measure.label} ${said(f.now, f.measure.unit)}.`).join('')}`}
                className={`${grid} w-full py-5 text-left transition-colors hover:bg-surface-2 max-md:py-4`}
              >
                <span className="flex min-w-0 items-center gap-3.5">
                  <BrandMark brandId={brand.id} size={40} />
                  <span className="truncate text-[15px] font-medium">{brand.name}</span>
                </span>
                {scene && figures ? (
                  <Cells figures={figures} lead={lead.id} />
                ) : mine.failed ? (
                  <span className="text-[13px] text-ink-4">Did not load</span>
                ) : (
                  <LoadingDots label={`Loading ${brand.name}`} />
                )}
              </button>
            </BrandScope>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A row's numbers, each with how it moved under it. A phone shows the chosen one alone. */
const Cells = ({ figures, lead }: { figures: Figure[]; lead: MeasureId }) =>
  figures.map(({ measure: m, now, move }) => (
    <span
      key={m.id}
      className={`flex flex-col items-end gap-1 ${m.id === lead ? '' : 'max-md:hidden'}`}
    >
      <span
        className={`tabular-nums ${m.id === lead ? 'font-display text-[20px] leading-none tracking-[-0.025em]' : 'text-[15px] text-ink-3'}`}
      >
        {said(now, m.unit)}
      </span>
      {m.id === lead && <Move move={move} className="text-[12px]" />}
    </span>
  ))

/** Before a brand's numbers start, no posts is not known to be none: a dash, never 0. */
const counted = (f: Figure, { first, period }: Scene): Figure =>
  first && first > period.to ? { measure: f.measure, now: undefined } : f

/** Every brand's posts counted as one; compared only where every brand can be. */
function together(scenes: Scene[], period: Period, measures: Measure[]): Figure[] {
  const one: Scene = {
    period,
    posts: scenes.flatMap((s) => s.posts),
    ...(scenes.every((s) => s.postsBefore) && {
      postsBefore: scenes.flatMap((s) => s.postsBefore!),
    }),
    everyTag: [],
    days: [],
    labels: [],
    channels: [],
  }
  const none = scenes.every((s) => s.first && s.first > period.to)
  return measures.map((m) => (none ? { measure: m, now: undefined } : figureOf(m, one)))
}
