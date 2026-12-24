'use client'

import * as React from 'react'

import { Chart, Numbers, PostTable, Tags, figureOf } from './parts'
import { POST_MEASURES, STORY_MEASURES, series, type MeasureId } from './model'
import type { Scene } from './scene'
import { StoryDays } from './stories'

export interface LedgerProps {
  scene: Scene
  show: 'posts' | 'stories'
  tag: string | null
  onTag: (tag: string | null) => void
}

/** The page's measures with the one in the chart. */
function useMeasures({ scene, show }: LedgerProps) {
  const measures = show === 'stories' ? STORY_MEASURES : POST_MEASURES
  const [id, setId] = React.useState<MeasureId>(measures[0]!.id)
  const chosen = measures.find((m) => m.id === id) ?? measures[0]!
  return {
    figures: measures.map((m) => figureOf(m, scene)),
    chosen,
    setId,
    steps: series(chosen, scene.posts, scene.days, scene.period, scene.everyTag),
  }
}

const split = (p: LedgerProps) => ({
  posts: p.scene.everyTag,
  labels: p.scene.labels,
  tag: p.tag,
  onTag: p.onTag,
  stories: p.show === 'stories',
})

/** One brand's numbers: the tags stay at the left as the filter, and the posts have the page. */
export function Ledger(p: LedgerProps) {
  const m = useMeasures(p)
  return (
    <div className="grid grid-cols-[232px_minmax(0,1fr)] gap-14 max-lg:grid-cols-1 max-lg:gap-10">
      <aside aria-label="Tags" className="max-lg:order-2 lg:sticky lg:top-24 lg:self-start">
        <Tags {...split(p)} />
      </aside>
      <div className="flex min-w-0 flex-col gap-10 max-lg:contents">
        <div className="flex flex-col gap-7 max-lg:order-1">
          <Numbers figures={m.figures} chosen={m.chosen.id} onChoose={m.setId} />
          <Chart measure={m.chosen} steps={m.steps} />
        </div>
        <div className="max-lg:order-3">
          {p.show === 'stories' ? <StoryDays scene={p.scene} /> : <PostTable scene={p.scene} />}
        </div>
      </div>
    </div>
  )
}
