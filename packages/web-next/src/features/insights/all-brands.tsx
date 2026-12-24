'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { LoadingDots } from '@/components/loading-dots'
import { usePickBrand } from '@/features/all-brands/hooks'
import { Dropdown } from '@/features/brand/replies/dropdown'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'

import { useInsights } from './insights-store'
import { POST_MEASURES, STORY_MEASURES, said, series, type MeasureId, type Period } from './model'
import { Move, figureOf } from './parts'
import { sceneOf } from './scene'

/** Every brand on the same numbers, sorted by a press on one; a brand's name opens it. */
export function AllBrands({ period, show }: { period: Period; show: 'posts' | 'stories' }) {
  const { brands } = useBrand()
  const pick = usePickBrand()
  const measures = show === 'stories' ? STORY_MEASURES : POST_MEASURES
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
      return { brand, mine, scene, figures: scene && measures.map((m) => figureOf(m, scene)) }
    })
    .sort((a, b) => {
      const of = (r: typeof a) => r.figures?.find((f) => f.measure.id === lead.id)?.now ?? -1
      return of(b) - of(a)
    })
  const grid =
    'grid grid-cols-[minmax(180px,1.5fr)_minmax(120px,1fr)_repeat(5,minmax(92px,0.8fr))] items-center gap-5 max-lg:grid-cols-[minmax(150px,1.5fr)_repeat(5,minmax(80px,1fr))] max-md:grid-cols-[minmax(0,1fr)_auto]'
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
        <span className="max-lg:hidden" />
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
                  <>
                    <span aria-hidden="true" className="flex h-8 items-end gap-[2px] max-lg:hidden">
                      <Spark
                        values={series(lead, scene.posts, scene.days, period, scene.everyTag).map(
                          (s) => s.value,
                        )}
                      />
                    </span>
                    {figures.map(({ measure: m, now, move }) => (
                      <span
                        key={m.id}
                        className={`flex flex-col items-end gap-1 ${m.id === lead.id ? '' : 'max-md:hidden'}`}
                      >
                        <span
                          className={`tabular-nums ${m.id === lead.id ? 'font-display text-[22px] leading-none tracking-[-0.03em]' : 'text-[14px] text-ink-2'}`}
                        >
                          {said(now, m.unit)}
                        </span>
                        {m.id === lead.id && <Move move={move} className="text-[12px]" />}
                      </span>
                    ))}
                  </>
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

/** A brand's number over the period, as a shape: its steps, on its own scale. */
function Spark({ values }: { values: Array<number | undefined> }) {
  const known = values.filter((v) => v !== undefined)
  const max = Math.max(...known, 0)
  // A level (followers) barely moves against zero: its own range is drawn instead.
  const min = known.length > 1 && Math.min(...known) > max * 0.8 ? Math.min(...known) * 0.995 : 0
  return values.map((v, i) => (
    <span
      key={i}
      className="max-w-[8px] min-w-px flex-1 rounded-t-[2px] bg-(--insight-3)"
      style={{ height: v && max > min ? `${Math.max(4, ((v - min) / (max - min)) * 100)}%` : 0 }}
    />
  ))
}
