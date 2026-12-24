'use client'

import * as React from 'react'

import { PlatformLogo } from '@/components/platform-logos'
import { dayLabel } from '@/lib/dates'

import { CHANNEL_NAME, Cover, TagCell } from './parts'
import {
  keptOf,
  largestDrop,
  percent,
  runsWith,
  short,
  type InsightLabel,
  type InsightPost,
  type StoryRun,
} from './model'
import type { Scene } from './scene'

/** How many days of stories the list starts with. */
const FIRST = 6
/** A fall worth pointing at: smaller ones are only people coming and going. */
const WORTH_SAYING = 0.08

/**
 * The stories as people watched them: a day is a run of frames in their order, and the green band
 * under them is how many people each one reached. It narrows where people left, and the frame that
 * lost the most says so. With a tag chosen, a day that has it still shows whole, its other stories
 * faded: who stayed is only known over all of them.
 */
export function StoryDays({ scene }: { scene: Scene }) {
  const [all, setAll] = React.useState(false)
  const runs = runsWith(scene.everyTag, scene.posts)
  const chosen = new Set(scene.posts)
  const shown = all ? runs : runs.slice(0, FIRST)
  return (
    <div className="flex flex-col">
      <ol className="flex flex-col">
        {shown.map((r) => (
          <Run
            key={`${r.day} ${r.channel}`}
            run={r}
            chosen={chosen}
            labels={scene.labels}
            named={scene.channels.length > 1}
          />
        ))}
      </ol>
      {runs.length > FIRST && !all && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="mt-6 self-center rounded-full bg-surface px-4 py-2 text-[13px] text-ink-2 transition-colors hover:text-ink"
        >
          Show all {runs.length} days
        </button>
      )}
    </div>
  )
}

function Run({
  run,
  chosen,
  labels,
  named,
}: {
  run: StoryRun
  /** The stories the tag filter lets through. */
  chosen: Set<InsightPost>
  labels: InsightLabel[]
  named: boolean
}) {
  const kept = keptOf(run)
  const drop = largestDrop(run)
  const most = Math.max(...run.frames.map((f) => f.metrics.reach ?? 0), 1)
  const part = (f: InsightPost | undefined) => (f?.metrics.reach ?? 0) / most
  return (
    <li className="grid grid-cols-[168px_minmax(0,1fr)] gap-6 border-t border-line py-7 max-md:grid-cols-1 max-md:gap-3 max-md:py-5">
      <div className="flex flex-col gap-1 max-md:flex-row max-md:items-baseline max-md:gap-3">
        <span className="flex items-center gap-2 text-[15px] font-medium">
          {dayLabel(run.day)}
          {named && (
            <span title={CHANNEL_NAME[run.channel]} className="text-ink-4">
              <PlatformLogo platform={run.channel} size={12} />
            </span>
          )}
        </span>
        <span className="text-[13px] text-ink-4">
          {run.frames.length === 1 ? '1 story' : `${run.frames.length} stories`}
        </span>
        {kept !== undefined && (
          <span className="mt-2 flex items-baseline gap-1.5 text-[13px] text-ink-3 max-md:mt-0 max-md:ml-auto">
            <span className="font-display text-[22px] leading-none tracking-[-0.03em] text-ink tabular-nums max-md:text-[16px]">
              {percent(kept)}
            </span>
            to the end
          </span>
        )}
      </div>
      <ol className="flex overflow-x-auto pb-1">
        {run.frames.map((f, i) => {
          const next = run.frames[i + 1]
          const lost =
            i === drop && f.metrics.reach && next?.metrics.reach !== undefined
              ? (f.metrics.reach - next.metrics.reach) / f.metrics.reach
              : 0
          return (
            <Frame
              key={f.key}
              frame={f}
              faded={!chosen.has(f)}
              labels={labels}
              from={part(f)}
              to={next ? part(next) : part(f)}
              lost={lost >= WORTH_SAYING ? lost : undefined}
            />
          )
        })}
      </ol>
    </li>
  )
}

/** The counts of one story, those the platform gave. */
const FACTS = [
  ['exits', 'Exits'],
  ['taps_forward', 'Tapped on'],
  ['taps_back', 'Tapped back'],
  ['replies', 'Replies'],
  ['shares', 'Shares'],
  ['link_clicks', 'Link taps'],
  ['profile_visits', 'Profile visits'],
] as const

function Frame({
  frame,
  faded,
  labels,
  from,
  to,
  lost,
}: {
  frame: InsightPost
  faded: boolean
  labels: InsightLabel[]
  /** The band's height at its left and right edge, 0–1. */
  from: number
  to: number
  lost?: number
}) {
  const facts = FACTS.filter(([k]) => frame.metrics[k] !== undefined)
  const reach = frame.metrics.reach
  const picture = (
    <>
      <Cover post={frame} sizes="104px" />
      {/* What people did on it, over the picture while the pointer or the focus is on it. */}
      {facts.length > 0 && (
        <span className="absolute inset-0 flex flex-col justify-end gap-[3px] bg-ink/75 p-2.5 text-[11px] text-page opacity-0 transition-opacity duration-200 group-hover/frame:opacity-100 group-focus-visible/frame:opacity-100">
          {facts.map(([k, word]) => (
            <span key={k} className="flex justify-between gap-1">
              <span className="truncate text-page/70">{word}</span>
              <span className="tabular-nums">{short(frame.metrics[k]!)}</span>
            </span>
          ))}
        </span>
      )}
    </>
  )
  const box =
    'group/frame relative mr-1.5 block aspect-[9/16] overflow-hidden rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ink/40'
  const name = `Story at ${frame.time}${reach === undefined ? '' : `, reached ${short(reach)}`}${facts.map(([k, w]) => `, ${w.toLowerCase()} ${short(frame.metrics[k]!)}`).join('')}`
  return (
    <li
      className={`flex w-[106px] shrink-0 flex-col transition-opacity ${faded ? 'opacity-35' : ''}`}
    >
      {frame.permalink ? (
        <a
          href={frame.permalink}
          target="_blank"
          rel="noreferrer"
          aria-label={`${name} (opens ${CHANNEL_NAME[frame.channel]})`}
          className={box}
        >
          {picture}
        </a>
      ) : (
        <button type="button" aria-label={name} className={`${box} text-left`}>
          {picture}
        </button>
      )}
      <span aria-hidden="true" className="mt-2.5 block h-9">
        <span
          className={`bb-fade block h-full ${lost ? 'bg-(--insight-5)' : 'bg-(--insight-3)'}`}
          style={{
            clipPath: `polygon(0 ${100 - from * 100}%, 100% ${100 - to * 100}%, 100% 100%, 0 100%)`,
          }}
        />
      </span>
      <span className="flex items-baseline gap-1.5 pt-1.5">
        <span className="text-[13px] font-medium tabular-nums">
          {reach === undefined ? '–' : short(reach)}
        </span>
        {lost !== undefined && (
          <span className="text-[12px] whitespace-nowrap text-fail-ink">
            {Math.round(lost * 100)}% left
          </span>
        )}
      </span>
      <TagCell post={frame} labels={labels} />
    </li>
  )
}
