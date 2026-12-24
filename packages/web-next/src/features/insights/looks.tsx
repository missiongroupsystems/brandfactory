'use client'

import * as React from 'react'

import {
  Chart,
  Counts,
  Cover,
  Heading,
  Move,
  Numbers,
  PostMeta,
  PostName,
  PostTable,
  TagCell,
  Tags,
  figureOf,
} from './parts'
import {
  POST_MEASURES,
  STORY_MEASURES,
  engagementRate,
  said,
  series,
  sorted,
  tagMix,
  type MeasureId,
} from './model'
import type { Scene } from './scene'
import { StoryDays } from './stories'

/** Three layouts of the same parts, to choose one from: `?look=a|b|c`. */
export type Look = 'a' | 'b' | 'c'

export interface LookProps {
  scene: Scene
  show: 'posts' | 'stories'
  tag: string | null
  onTag: (tag: string | null) => void
}

/** The page's measures with the one in the chart. */
function useMeasures({ scene, show }: LookProps) {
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

const split = (p: LookProps) => ({
  posts: p.scene.everyTag,
  labels: p.scene.labels,
  tag: p.tag,
  onTag: p.onTag,
  stories: p.show === 'stories',
})

const List = ({ scene, show, narrow }: LookProps & { narrow?: boolean }) =>
  show === 'stories' ? <StoryDays scene={scene} /> : <PostTable scene={scene} narrow={narrow} />

/** A: the numbers in a row, the chart beside the tags, then every post. */
export function Desk(p: LookProps) {
  const m = useMeasures(p)
  return (
    <div className="flex flex-col gap-14 max-md:gap-10">
      <Numbers figures={m.figures} chosen={m.chosen.id} onChoose={m.setId} />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-14 max-lg:grid-cols-1 max-lg:gap-10">
        <Chart measure={m.chosen} steps={m.steps} height="h-[260px] max-md:h-[170px]" />
        <section aria-label="Tags">
          <Tags {...split(p)} />
        </section>
      </div>
      <section className="flex flex-col gap-4">
        <Heading>{p.show === 'stories' ? 'Day by day' : 'Posts'}</Heading>
        <List {...p} />
      </section>
    </div>
  )
}

/** B: one number and what it means, the tags drawn large, then the best posts as pictures. */
export function Story(p: LookProps) {
  const m = useMeasures(p)
  const { scene, show } = p
  const [lead, ...rest] = m.figures
  const best = tagMix(scene.everyTag, scene.labels)
    .filter((r) => r.label && r.rate !== undefined && r.count > 1)
    .sort((a, b) => b.rate! - a.rate!)[0]
  return (
    <div className="flex flex-col gap-20 max-md:gap-12">
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] items-end gap-16 max-lg:grid-cols-1 max-lg:gap-8">
        <div className="flex flex-col gap-4">
          <span className="text-[15px] text-ink-3">{lead!.measure.label}</span>
          <span className="flex items-baseline gap-4">
            <span className="font-display text-[112px] leading-[0.85] tracking-[-0.055em] tabular-nums max-md:text-[72px]">
              {said(lead!.now, lead!.measure.unit)}
            </span>
            <Move move={lead!.move} className="text-[15px]" />
          </span>
          {show === 'posts' && best && p.tag === null && (
            <p className="max-w-[34ch] text-[17px] leading-snug text-ink-2">
              {best.label!.name} did best, at {said(best.rate, 'rate')}.
            </p>
          )}
        </div>
        <Chart measure={m.chosen} steps={m.steps} height="h-[150px]" axis={false} />
      </div>
      <dl className="-mt-6 grid grid-cols-4 gap-6 max-md:mt-0 max-md:grid-cols-2">
        {rest.map(({ measure, now, move }) => (
          <div key={measure.id} className="flex flex-col gap-1 border-t border-line pt-4">
            <dd className="flex items-baseline gap-2">
              <span className="font-display text-[28px] leading-none tracking-[-0.03em] tabular-nums">
                {said(now, measure.unit)}
              </span>
              <Move move={move} />
            </dd>
            <dt className="text-[13px] text-ink-4">{measure.label}</dt>
          </div>
        ))}
      </dl>
      <section className="grid grid-cols-[240px_minmax(0,1fr)] gap-10 max-lg:grid-cols-1 max-lg:gap-4">
        <Heading>Tags</Heading>
        <Tags {...split(p)} tall />
      </section>
      <section className="flex flex-col gap-6">
        <Heading>{show === 'stories' ? 'Day by day' : 'Best first'}</Heading>
        {show === 'stories' ? <StoryDays scene={scene} /> : <Gallery scene={scene} />}
      </section>
    </div>
  )
}

function Gallery({ scene }: { scene: Scene }) {
  const [all, setAll] = React.useState(false)
  const posts = sorted(scene.posts, 'rate')
  return (
    <>
      <ul className="grid grid-cols-4 gap-x-5 gap-y-9 max-lg:grid-cols-3 max-md:grid-cols-2 max-md:gap-x-3">
        {(all ? posts : posts.slice(0, 12)).map((p) => (
          <li key={`${p.channel} ${p.key}`} className="flex min-w-0 flex-col gap-2.5">
            <span className="relative block aspect-[4/5] overflow-hidden rounded-[14px]">
              <Cover post={p} sizes="280px" />
            </span>
            <span className="flex items-baseline justify-between gap-2">
              <span className="font-display text-[22px] leading-none tracking-[-0.03em] tabular-nums">
                {said(engagementRate([p]), 'rate')}
              </span>
              <PostMeta post={p} channels={scene.channels.length} />
            </span>
            <PostName post={p} className="line-clamp-1 text-[13.5px] text-ink-2" />
            <Counts post={p} />
            <TagCell post={p} labels={scene.labels} />
          </li>
        ))}
      </ul>
      {posts.length > 12 && !all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="self-center rounded-full bg-surface px-4 py-2 text-[13px] text-ink-2 hover:text-ink"
        >
          Show all {posts.length}
        </button>
      )}
    </>
  )
}

/** C: the tags stay at the left as the filter, and the posts have the page. */
export function Ledger(p: LookProps) {
  const m = useMeasures(p)
  return (
    <div className="grid grid-cols-[232px_minmax(0,1fr)] gap-14 max-lg:grid-cols-1 max-lg:gap-10">
      <aside aria-label="Tags" className="max-lg:order-2 lg:sticky lg:top-24 lg:self-start">
        <Tags {...split(p)} />
      </aside>
      <div className="flex min-w-0 flex-col gap-10 max-lg:contents">
        <div className="flex flex-col gap-7 max-lg:order-1">
          <Numbers figures={m.figures} chosen={m.chosen.id} onChoose={m.setId} />
          <Chart measure={m.chosen} steps={m.steps} height="h-[120px]" axis={false} />
        </div>
        <div className="max-lg:order-3">
          <List {...p} narrow />
        </div>
      </div>
    </div>
  )
}
