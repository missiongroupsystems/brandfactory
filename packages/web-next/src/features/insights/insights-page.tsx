'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { Segmented } from '@/components/controls'
import { LoadingDots } from '@/components/loading-dots'
import { PlatformLogo } from '@/components/platform-logos'
import { useAllHere } from '@/features/all-brands/hooks'
import { useBrand } from '@/features/schedule/posts-store'
import { todayDate } from '@/lib/dates'

import { insightsUrl, viewIn, type InsightsView } from './address'
import { AllBrands } from './all-brands'
import { useInsights } from './insights-store'
import {
  POST_MEASURES,
  STORY_MEASURES,
  periodOf,
  startLabel,
  tagged,
  type Channel,
  type InsightList,
  type Period,
} from './model'
import { CHANNEL_NAME, More, Numbers, Posts, TagTable, Tags, figureOf, radioKeys } from './parts'
import { LookView, type Look } from './looks'
import { PeriodMenu } from './period-menu'
import { sceneOf } from './scene'

/**
 * Insights: how the brand's posts and its stories did over a period, beside the time before it,
 * and what they were about. Posts and stories are counted apart. On All brands, a row per brand.
 * The period, the channel and the choice of posts or stories stay in the address.
 */
export function InsightsPage() {
  const params = useSearchParams()
  const address = params.toString()
  const [view, setView] = React.useState<InsightsView>(() => viewIn(params))
  // A link to this page from this page (the nav's Insights) changes only the address: follow it.
  const [seen, setSeen] = React.useState(address)
  if (address !== seen) {
    setSeen(address)
    setView(viewIn(params))
  }
  const go = (next: Partial<InsightsView>) => {
    const v = { ...view, ...next }
    setView(v)
    window.history.replaceState(null, '', insightsUrl(v, new URLSearchParams(address)))
  }
  const all = useAllHere()
  const { brand, brands } = useBrand()
  const period = periodOf(view.period, todayDate(), view)
  const lists = useInsights(all ? brands.map((b) => b.id) : [brand.id], {
    from: period.before.from,
    to: period.to,
  })
  const got = all ? undefined : lists[brand.id]
  const list = got?.list
  const scene = list && sceneOf(list, period, { ...view, on: undefined, tag: null })
  const channels = scene?.channels ?? []
  const compared = Object.values(lists).some(
    (l) =>
      l.list &&
      sceneOf(l.list, period, { ...view, on: all ? undefined : view.on, tag: null }).postsBefore
        ?.length,
  )
  const pick = !all && (channels.length > 1 || view.on) && (
    <Channels
      channels={view.on && !channels.includes(view.on) ? [view.on, ...channels] : channels}
      on={view.on}
      onPick={(on) => go({ on })}
    />
  )
  const asked = params.get('look')
  const look: Look | null = !all && (asked === 'a' || asked === 'b' || asked === 'c') ? asked : null
  return (
    <div className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-[960px] flex-col px-10 pt-6 pb-24 max-md:px-4 max-md:pt-2 max-md:pb-28">
        {look ? (
          <>
            <div className="flex items-center justify-between gap-4 pb-8 max-md:pt-3 max-md:pb-5">
              <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
                Insights
              </h1>
              <PeriodMenu
                period={period}
                first={firstDay(list)}
                compared={compared}
                on={view.on}
                onPick={(id, span) => go({ period: id, from: span?.from, to: span?.to })}
              >
                {pick}
              </PeriodMenu>
            </div>
            {look !== 'b' && (
              <div className="mb-5 w-[260px] max-md:mb-4 max-md:w-full">
                <Segmented
                  pill
                  label="Posts or stories"
                  options={[
                    { value: 'posts', label: 'Posts' },
                    { value: 'stories', label: 'Stories' },
                  ]}
                  value={view.show}
                  onChange={(show) => go({ show })}
                />
              </div>
            )}
          </>
        ) : (
          <>
            <h1 className="font-display text-[56px] leading-none tracking-[-0.035em] max-md:text-[34px]">
              Insights
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-8 pb-10 max-md:pt-5 max-md:pb-7">
              <div className="w-[196px] max-md:w-[172px]">
                <Segmented
                  pill
                  label="Posts or stories"
                  options={[
                    { value: 'posts', label: 'Posts' },
                    { value: 'stories', label: 'Stories' },
                  ]}
                  value={view.show}
                  onChange={(show) => go({ show })}
                />
              </div>
              {pick && <div className="max-md:hidden">{pick}</div>}
              <div className="ml-auto">
                <PeriodMenu
                  period={period}
                  first={firstDay(list)}
                  compared={compared}
                  on={all ? undefined : view.on}
                  onPick={(id, span) => go({ period: id, from: span?.from, to: span?.to })}
                >
                  {pick}
                </PeriodMenu>
              </div>
            </div>
          </>
        )}
        {all ? (
          <AllBrands period={period} show={view.show} />
        ) : (
          <OneBrand
            key={`${brand.id} ${view.show}`}
            list={list}
            failed={got?.failed === true}
            retry={() => got?.retry()}
            period={period}
            view={view}
            onAll={() => go({ on: undefined })}
            look={look}
            onShow={(show) => go({ show })}
          />
        )}
      </main>
    </div>
  )
}

/** The first day anything of the brand's is known for. */
const firstDay = (list?: InsightList) =>
  list && [...Object.values(list.since.posts), ...Object.values(list.since.stories)].sort()[0]

/** All channels, or one of them, by its own mark. */
function Channels({
  channels,
  on,
  onPick,
}: {
  channels: Channel[]
  on?: Channel
  onPick: (on: Channel | undefined) => void
}) {
  const pill = (chosen: boolean) =>
    `flex h-[38px] min-w-[38px] items-center justify-center rounded-full px-3 text-[13px] font-medium transition-colors ${chosen ? 'bg-surface text-ink' : 'text-ink-4 hover:text-ink'}`
  return (
    <div role="radiogroup" aria-label="Channel" className="flex items-center gap-0.5">
      <button
        type="button"
        role="radio"
        aria-checked={!on}
        tabIndex={on ? -1 : 0}
        onKeyDown={radioKeys}
        onClick={() => onPick(undefined)}
        className={pill(!on)}
      >
        All
      </button>
      {channels.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={on === c}
          tabIndex={on === c ? 0 : -1}
          onKeyDown={radioKeys}
          aria-label={CHANNEL_NAME[c]}
          title={CHANNEL_NAME[c]}
          onClick={() => onPick(c)}
          className={pill(on === c)}
        >
          <PlatformLogo platform={c} size={15} />
        </button>
      ))}
    </div>
  )
}

function OneBrand({
  list,
  failed,
  retry,
  period,
  view,
  onAll,
  look,
  onShow,
}: {
  list?: InsightList
  failed: boolean
  retry: () => void
  period: Period
  view: InsightsView
  /** Shows every channel again. */
  onAll: () => void
  look: Look | null
  onShow: (show: 'posts' | 'stories') => void
}) {
  const [tag, setTag] = React.useState<string | null>(null)
  // While another period loads, the one on screen stays, dimmed, so the page does not jump.
  const [held, setHeld] = React.useState<{ list: InsightList; period: Period } | null>(null)
  if (
    list &&
    (held?.list !== list || held.period.from !== period.from || held.period.to !== period.to)
  )
    setHeld({ list, period })
  if (!list && failed)
    return (
      <p className="flex items-baseline gap-3 text-[15px] text-ink-3">
        The numbers did not load.
        <button type="button" onClick={retry} className="font-medium text-ink underline">
          Try again
        </button>
      </p>
    )
  const now = list ? { list, period } : held
  const show = { on: view.on, show: view.show }
  const every = now && sceneOf(now.list, now.period, { ...show, tag: null })
  if (!every || (!list && every.posts.length === 0))
    return <LoadingDots label="Loading the numbers" className="py-24" />
  // Before the numbers start, nobody knows whether anything went out.
  const starts =
    every.first && every.first > now.period.to ? startLabel(every.first, todayDate()) : null
  const what = view.show === 'stories' ? 'story' : 'post'
  if (
    view.on &&
    every.posts.length === 0 &&
    sceneOf(now.list, now.period, { show: view.show, tag: null }).posts.length > 0
  )
    return (
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[15px] text-ink-3">
        {starts
          ? `${CHANNEL_NAME[view.on]}’s numbers start on ${starts}.`
          : `No ${what} went out on ${CHANNEL_NAME[view.on]} in these days.`}
        <button type="button" onClick={onAll} className="font-medium text-ink underline">
          Show all channels
        </button>
      </p>
    )
  if (starts)
    return (
      <p className="text-[15px] text-ink-3">
        {view.on ? `${CHANNEL_NAME[view.on]}’s` : 'The'} numbers start on {starts}.
      </p>
    )
  if (every.posts.length === 0) {
    const { since, days } = now.list
    const none = days.length + Object.keys({ ...since.posts, ...since.stories }).length === 0
    return (
      <p className="max-w-[46ch] text-[15px] leading-relaxed text-ink-3">
        {none ? (
          <>
            The numbers arrive once the brand&apos;s accounts are connected.{' '}
            <Link href="/brand/connections" className="font-medium text-ink underline">
              Connect an account
            </Link>
          </>
        ) : (
          `No ${what} went out in these days.`
        )}
      </p>
    )
  }
  // A tag no post here has (another period, or a tag that is gone) filters nothing.
  const some = tagged(every.posts, tag).length > 0
  const scene = some ? sceneOf(now.list, now.period, { ...show, tag }) : every
  const stories = view.show === 'stories'
  const figures = (stories ? STORY_MEASURES : POST_MEASURES).map((m) => figureOf(m, scene))
  const shown = figures.filter((f) => !f.measure.more)
  const rest = figures.filter((f) => f.measure.more)
  // Where the platform gave no main number, the first one that is known leads.
  if (shown[0]!.now === undefined) {
    const known = figures.find((f) => f.now !== undefined && f.now > 0)
    if (known) {
      for (const list of [shown, rest])
        if (list.includes(known)) list.splice(list.indexOf(known), 1)
      rest.unshift(shown.shift()!)
      shown.unshift(known)
    }
  }
  const tags = {
    posts: scene.everyTag,
    labels: scene.labels,
    tag: some ? tag : null,
    onTag: setTag,
    stories,
  }
  if (look)
    return (
      <LookView
        look={look}
        scene={scene}
        stories={stories}
        tag={some ? tag : null}
        onTag={setTag}
        onShow={onShow}
      />
    )
  return (
    <div
      aria-busy={!list}
      className={`bb-swap flex flex-col gap-10 max-md:gap-6 transition-opacity duration-200 ${list ? '' : 'opacity-40'}`}
    >
      <section aria-label="Key numbers" className="flex flex-col gap-8 max-md:gap-6">
        <Numbers figures={shown} />
        <Tags {...tags} />
        <More>
          <Numbers figures={rest} lead={false} />
          <TagTable {...tags} />
        </More>
      </section>
      <Posts scene={scene} stories={stories} />
    </div>
  )
}
