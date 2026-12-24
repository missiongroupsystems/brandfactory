'use client'

// The three structures the owner chooses between (`?look=`). One stays; the others go.
import * as React from 'react'

import { Segmented } from '@/components/controls'
import { ChevronIcon } from '@/components/icons'
import { PlatformLogo } from '@/components/platform-logos'
import { Dropdown } from '@/features/brand/replies/dropdown'
import { dayLabel } from '@/lib/dates'

import {
  POST_MEASURES,
  STORY_MEASURES,
  said,
  sorted,
  tagMix,
  type InsightPost,
  type SortKey,
} from './model'
import { Cover, KIND_NAME, Move, POST, STORY, TagCell, figureOf } from './parts'
import type { Scene } from './scene'

export type Look = 'a' | 'b' | 'c'

interface Props {
  scene: Scene
  stories: boolean
  tag: string | null
  onTag: (t: string | null) => void
  onShow: (s: 'posts' | 'stories') => void
}

const idOf = (p: InsightPost) => `${p.channel} ${p.key}`
const wordsOf = (p: InsightPost) =>
  p.kind === 'story'
    ? `${dayLabel(p.day)}, ${p.time}`
    : p.caption.trim().split('\n')[0]!.trim() || KIND_NAME[p.kind]
const count = (n: number, stories: boolean) =>
  `${n} ${stories ? (n === 1 ? 'story' : 'stories') : n === 1 ? 'post' : 'posts'}`

function Detail({ post, scene, skip }: { post: InsightPost; scene: Scene; skip?: string[] }) {
  const kind = post.kind === 'story' ? STORY : POST
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-x-4 gap-y-3">
        {kind.counts
          .filter((c) => !skip?.includes(c.label) && (!c.has || c.has(post)))
          .map((c) => (
            <div key={c.label} className="flex flex-col">
              <dt className="text-[12px] text-ink-4">{c.label}</dt>
              <dd className="text-[15px] font-medium tabular-nums">{c.of(post)}</dd>
            </div>
          ))}
      </dl>
      <TagCell post={post} labels={scene.labels} />
    </div>
  )
}

const Meta = ({ post, named }: { post: InsightPost; named: boolean }) => (
  <span className="flex items-center gap-1.5 text-[13px] text-ink-4">
    {named && <PlatformLogo platform={post.channel} size={12} />}
    {post.kind === 'story' ? 'Story' : dayLabel(post.day)}
  </span>
)

export function LookView({ look, ...p }: Props & { look: Look }) {
  return look === 'a' ? <Cards {...p} /> : look === 'b' ? <Table {...p} /> : <Photos {...p} />
}

// ── A: grouped cards ─────────────────────────────────────────────────────────────────────────

const card = 'rounded-[18px] border border-line bg-page px-4'

function Cards({ scene, stories, tag, onTag }: Props) {
  const [by, setBy] = React.useState<SortKey>('date')
  const [open, setOpen] = React.useState<string | null>(null)
  const [all, setAll] = React.useState(false)
  const figures = (stories ? STORY_MEASURES : POST_MEASURES).map((m) => figureOf(m, scene))
  const tags = tagMix(scene.everyTag, scene.labels)
  const kind = stories ? STORY : POST
  const rows = sorted(scene.posts, by)
  return (
    <div className="grid grid-cols-[340px_minmax(0,1fr)] items-start gap-5 max-md:grid-cols-1 max-md:gap-3">
      <div className="flex flex-col gap-5 max-md:gap-3">
        <dl className={`${card} divide-y divide-(--cal-line)`}>
          {figures.map(({ measure: m, now, move }) => (
            <div key={m.id} className="flex h-12 items-center gap-3 text-[15px]">
              <dt className="flex-1 text-ink-2">{m.label}</dt>
              <Move move={move} />
              <dd className="w-[64px] text-right font-medium tabular-nums">{said(now, m.unit)}</dd>
            </div>
          ))}
        </dl>
        {tags.length > 0 && (
          <section aria-label="Tags" className={`${card} py-1.5`}>
            <div className="flex h-9 items-center text-[13px] text-ink-4">
              <span className="flex-1">Tags</span>
              <span>{stories ? 'Average reach' : 'Engagement rate'}</span>
            </div>
            {tags.slice(0, 6).map((r) => {
              const id = r.label?.id ?? 'none'
              const on = tag === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onTag(on ? null : id)}
                  className={`flex h-10 w-full items-center gap-3 text-left text-[15px] transition-opacity ${tag && !on ? 'opacity-40' : ''}`}
                >
                  <span className="w-[68px] truncate">{r.label?.name ?? 'No tag'}</span>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface">
                    <span
                      className="block h-full rounded-full bg-(--insight-6)"
                      style={{ width: `${r.share * 100}%` }}
                    />
                  </span>
                  <span className="w-9 text-right text-[13px] text-ink-4 tabular-nums">
                    {Math.round(r.share * 100)}%
                  </span>
                  <span className="w-[52px] text-right font-medium tabular-nums">
                    {stories ? said(r.reach, 'count') : said(r.rate, 'rate')}
                  </span>
                </button>
              )
            })}
          </section>
        )}
      </div>
      <section aria-label="List" className={`${card} py-1.5`}>
        <div className="flex h-11 items-center justify-between text-[15px] font-medium">
          {count(rows.length, stories)}
          <Dropdown
            size="sm"
            align="right"
            label="Order"
            value={by}
            choices={kind.orders}
            onChange={setBy}
          />
        </div>
        {(all ? rows : rows.slice(0, 8)).map((p) => (
          <div key={idOf(p)} className="border-t border-(--cal-line)">
            <button
              type="button"
              aria-expanded={open === idOf(p)}
              onClick={() => setOpen(open === idOf(p) ? null : idOf(p))}
              className="flex w-full items-center gap-3 py-2.5 text-left"
            >
              <span className="relative size-11 shrink-0 overflow-hidden rounded-[9px]">
                <Cover post={p} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px]">{wordsOf(p)}</span>
                {!stories && <Meta post={p} named={scene.channels.length > 1} />}
              </span>
              <span className="text-[15px] font-medium tabular-nums">
                {(kind.counts.find((c) => c.by === by) ?? kind.counts[0]!).of(p)}
              </span>
            </button>
            {open === idOf(p) && (
              <div className="pt-1 pb-4 pl-14">
                <Detail post={p} scene={scene} />
              </div>
            )}
          </div>
        ))}
        {!all && rows.length > 8 && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="h-11 w-full border-t border-(--cal-line) text-[14px] text-ink-3"
          >
            Show all
          </button>
        )}
      </section>
    </div>
  )
}

// ── B: one table ─────────────────────────────────────────────────────────────────────────────

function Table({ scene, stories, tag, onTag, onShow }: Props) {
  const [tags, setTags] = React.useState(false)
  const [by, setBy] = React.useState<SortKey>('date')
  const [open, setOpen] = React.useState<string | null>(null)
  const kind = stories ? STORY : POST
  const cols = kind.counts.filter((c) => !c.has)
  // A phone has room for the two that matter most.
  const small = (l: string) =>
    (stories ? ['Reach', 'Exit rate'] : ['Engagement rate', 'Reach']).includes(l)
      ? ''
      : 'max-md:hidden'
  const rows = sorted(scene.posts, by)
  const figures = new Map(
    (stories ? STORY_MEASURES : POST_MEASURES).map((m) => [m.id as string, figureOf(m, scene)]),
  )
  const total = (l: string) => {
    const id = { 'Engagement rate': 'rate', Reach: stories ? 'story-reach' : 'reach', 'Exit rate': 'exits', Views: 'views', Replies: 'replies' }[l] // prettier-ignore
    if (id) return figures.get(id)
    const name = l.toLowerCase().replace(' ', '_')
    const known = scene.posts.map((p) => p.metrics[name]).filter((n) => n !== undefined)
    return {
      measure: { unit: 'count' as const },
      now: known.length ? known.reduce((a, b) => a + b, 0) : undefined,
      move: undefined,
    }
  }
  const cell = 'w-[92px] text-right tabular-nums max-md:w-[62px]'
  const chosen = scene.labels.find((l) => l.id === tag)?.name ?? (tag ? 'No tag' : null)
  const short = (l: string) => (l === 'Engagement rate' ? 'Engaged' : l)
  return (
    <div className="flex flex-col">
      <div className="mb-3 w-[320px] max-md:w-full">
        <Segmented
          pill
          label="What to list"
          options={[
            { value: 'posts', label: 'Posts' },
            { value: 'stories', label: 'Stories' },
            { value: 'tags', label: 'Tags' },
          ]}
          value={tags ? 'tags' : stories ? 'stories' : 'posts'}
          onChange={(v) => {
            setTags(v === 'tags')
            if (v !== 'tags') onShow(v)
          }}
        />
      </div>
      {tags ? (
        <div>
          <div className="flex h-9 items-center gap-2 px-3.5 text-[12px] text-ink-4">
            <span className="flex-1">Tag</span>
            <span className={cell}>{stories ? 'Stories' : 'Posts'}</span>
            <span className={cell}>{stories ? 'Reach' : 'Engaged'}</span>
          </div>
          {tagMix(scene.everyTag, scene.labels).map((r) => (
            <button
              key={r.label?.id ?? 'none'}
              type="button"
              onClick={() => {
                onTag(r.label?.id ?? 'none')
                setTags(false)
              }}
              className="flex h-[52px] w-full items-center gap-2 px-3.5 border-t border-(--cal-line) text-left text-[15px]"
            >
              <span className="flex-1">{r.label?.name ?? 'No tag'}</span>
              <span className={`${cell} text-ink-3`}>{r.count}</span>
              <span className={`${cell} font-medium`}>
                {stories ? said(r.reach, 'count') : said(r.rate, 'rate')}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div>
          <div className="flex h-9 items-center gap-2 px-3.5 text-[12px] text-ink-4">
            <span className="flex-1" />
            {cols.map((c) => (
              <button
                key={c.label}
                type="button"
                disabled={!c.by}
                onClick={() => setBy(by === c.by ? 'date' : c.by!)}
                className={`${cell} ${small(c.label)} ${by === c.by ? 'font-medium text-ink' : ''}`}
              >
                {short(c.label)}
              </button>
            ))}
          </div>
          <div className="flex min-h-[60px] items-center gap-2 rounded-[12px] bg-surface px-3.5 text-[15px] font-medium">
            <span className="flex-1">
              {count(rows.length, stories)}
              {chosen && (
                <button
                  type="button"
                  onClick={() => onTag(null)}
                  className="ml-2 rounded-full bg-page px-2.5 py-1 text-[12px]"
                >
                  {chosen} ×
                </button>
              )}
            </span>
            {cols.map((c) => {
              const f = total(c.label)
              return (
                <span
                  key={c.label}
                  className={`${cell} ${small(c.label)} flex flex-col items-end `}
                >
                  {f ? said(f.now, f.measure.unit) : '–'}
                  <Move move={f?.move} className="text-[11.5px]" />
                </span>
              )
            })}
          </div>
          {rows.slice(0, 12).map((p, i) => (
            <div key={idOf(p)} className={i ? 'border-t border-(--cal-line)' : ''}>
              <button
                type="button"
                aria-expanded={open === idOf(p)}
                onClick={() => setOpen(open === idOf(p) ? null : idOf(p))}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-[15px]"
              >
                <span className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="relative size-10 shrink-0 overflow-hidden rounded-[8px]">
                    <Cover post={p} />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-[14px]">{wordsOf(p)}</span>
                    {!stories && <Meta post={p} named={scene.channels.length > 1} />}
                  </span>
                </span>
                {cols.map((c) => (
                  <span
                    key={c.label}
                    className={`${cell} ${small(c.label)}  ${small(c.label) ? 'text-ink-3' : ''} `}
                  >
                    {c.of(p)}
                  </span>
                ))}
              </button>
              {open === idOf(p) && (
                <div className="px-3.5 pb-4 md:pl-[66px]">
                  <Detail
                    post={p}
                    scene={scene}
                    skip={cols.filter((c) => !small(c.label)).map((c) => c.label)}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── C: photos first ──────────────────────────────────────────────────────────────────────────

function Photos({ scene, stories, tag, onTag }: Props) {
  const [by, setBy] = React.useState<SortKey>('date')
  const [open, setOpen] = React.useState<InsightPost | null>(null)
  const kind = stories ? STORY : POST
  const rows = sorted(scene.posts, by)
  const figures = (stories ? STORY_MEASURES : POST_MEASURES)
    .filter((m) => !m.more)
    .map((m) => figureOf(m, scene))
  const says: Record<string, string> = {
    rate: 'engaged',
    reach: 'reached',
    posts: 'posts',
    'story-reach': 'average reach',
    exits: 'exit rate',
    stories: 'stories',
  }
  const tags = tagMix(scene.everyTag, scene.labels)
  const main = (p: InsightPost) => (kind.counts.find((c) => c.by === by) ?? kind.counts[0]!).of(p)
  return (
    <div className="flex flex-col">
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
        {figures.map(({ measure: m, now }) => (
          <div key={m.id} className="flex flex-row-reverse gap-1.5">
            <dt className="text-ink-3">{says[m.id]}</dt>
            <dd className="font-medium tabular-nums">{said(now, m.unit)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 mb-3 flex items-center gap-3">
        <Dropdown
          size="sm"
          label="Tag"
          value={tag ?? 'all'}
          choices={[
            { value: 'all', label: 'All tags' },
            ...tags.map((r) => ({
              value: r.label?.id ?? 'none',
              label: r.label?.name ?? 'No tag',
              note: `${Math.round(r.share * 100)}%`,
            })),
          ]}
          onChange={(v) => onTag(v === 'all' ? null : v)}
        />
        <Dropdown size="sm" label="Order" value={by} choices={kind.orders} onChange={setBy} />
      </div>
      <ul
        className={`grid gap-0.5 max-md:-mx-4 md:gap-2 ${stories ? 'grid-cols-4 md:grid-cols-7' : 'grid-cols-3 md:grid-cols-5'}`}
      >
        {rows.slice(0, stories ? 28 : 20).map((p) => (
          <li key={idOf(p)}>
            <button
              type="button"
              aria-label={`${wordsOf(p)}: ${main(p)}`}
              onClick={() => setOpen(p)}
              className={`relative block w-full overflow-hidden md:rounded-[10px] ${stories ? 'aspect-[9/16]' : 'aspect-[4/5]'}`}
            >
              <Cover post={p} sizes="260px" />
              <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/60 to-transparent px-2 pt-6 pb-1.5 text-left text-[13px] font-medium text-white tabular-nums">
                {main(p)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(null)}
            className="absolute inset-0 bg-black/30"
          />
          <div
            role="dialog"
            aria-label={wordsOf(open)}
            className="relative flex w-full max-w-[440px] flex-col gap-5 rounded-t-[22px] bg-page p-5 pb-8 md:rounded-[22px] md:pb-5"
          >
            <div className="flex items-center gap-3">
              <span className="relative size-14 shrink-0 overflow-hidden rounded-[10px]">
                <Cover post={open} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-2 text-[15px] font-medium">{wordsOf(open)}</span>
                <Meta post={open} named />
              </span>
              <button type="button" aria-label="Close" onClick={() => setOpen(null)}>
                <span className="block rotate-0 p-2 text-ink-4">
                  <ChevronIcon open={false} size={14} />
                </span>
              </button>
            </div>
            <Detail post={open} scene={scene} />
          </div>
        </div>
      )}
    </div>
  )
}
