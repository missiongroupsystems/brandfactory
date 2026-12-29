'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import * as React from 'react'

import { AppHeader } from '@/components/app-header'
import { Segmented } from '@/components/controls'
import { PlatformLogo } from '@/components/platform-logos'
import { usePhone } from '@/components/use-phone'
import { useAllHere } from '@/features/all-brands/hooks'
import { useBrand } from '@/features/schedule/posts-store'
import { todayDate } from '@/lib/dates'

import { insightsUrl, viewIn, type InsightsView } from './address'
import { AllBrands } from './all-brands'
import { Cards } from './arrange'
import { boardOf, gaugesFor, platformsOf, usualFor, type GaugeId } from './board'
import { CardBones } from './bones'
import {
  Accounts,
  BestPosts,
  TagChip,
  Topics,
  Verdict,
  accountsSay,
  tagged,
  topicsSay,
} from './cards'
import { HiddenPosts } from './hidden'
import { useInsights } from './insights-store'
import {
  CHANNELS,
  NO_TAG,
  SCOPES,
  showOf,
  showsIn,
  wordOf,
  type Channel,
  type InsightList,
  type InsightPost,
  within,
} from './model'
import { CHANNEL_NAME, radioKeys, tagName } from './parts'
import {
  askFrom,
  oldest,
  reachable,
  row,
  spanAt,
  startLabel,
  versusSpan,
  type Span,
  type Versus,
} from './periods'
import { Fold, PhoneBest, PhoneScope, PhoneVerdict, type Against } from './phone'
import { ExportButton } from './report'
import { ScopeBar } from './scope-bar'
import { Updated } from './updated'

/**
 * Insights: how the brand's posts, or its stories, did in a day, a week, a month or any dates,
 * against the average of the posts from any other dates. Each card answers one question; a person
 * puts them in their own order. What is shown stays in the address.
 */
export function InsightsPage() {
  const params = useSearchParams()
  const address = params.toString()
  const [asked, setView] = React.useState<InsightsView>(() => viewIn(params))
  // A link to this page from this page (the nav's Insights) changes only the address: follow it.
  const [seen, setSeen] = React.useState(address)
  if (address !== seen) {
    setSeen(address)
    setView(viewIn(params))
  }
  const go = (next: Partial<InsightsView>) => {
    const v = { ...asked, ...next }
    setView(v)
    window.history.replaceState(null, '', insightsUrl(v, new URLSearchParams(address)))
  }
  const [arranging, setArranging] = React.useState(false)
  const [by, setBy] = React.useState<GaugeId | null>(null)
  const [picked, setPicked] = React.useState<{ of: string; tag: string | null }>()
  const [printing, setPrinting] = React.useState<React.ReactNode>(null)
  const phone = usePhone()
  const all = useAllHere()
  const { brand, brands } = useBrand()
  // All brands has no one platform: the address keeps it for the next single brand.
  const view = React.useMemo(() => (all ? { ...asked, on: undefined } : asked), [all, asked])
  const today = todayDate()
  const whole =
    view.by === 'custom'
      ? view.span!
      : spanAt(view.by, view.at && view.at <= today ? view.at : today)
  const period = reachable(whole, today)
  const versus = versusSpan(view.versus, whole, today)
  // All that the page draws from: the chart's periods, the dates compared with, and up to today.
  const chart = row(view.by, whole, today)
  const need = [today, versus?.from, period?.from, all ? undefined : chart[0]?.from]
  const from = askFrom(need.filter((d) => d !== undefined).sort()[0]!, today)
  const lists = useInsights(all ? brands.map((b) => b.id) : [brand.id], { from, to: today })
  const got = all ? undefined : lists[brand.id]
  const list = got?.list
  const boards = period
    ? Object.values(lists).flatMap((l) =>
        l.list ? boardOf(l.list, { ...view, on: undefined, period, versus, tag: null }) : [],
      )
    : []
  // While older days load, the platforms are the ones last known of this brand.
  const known = all ? undefined : list && platformsOf(list, view.show, view.on)
  const [kept, setKept] = React.useState<{ of: string; channels: Channel[] }>()
  const of = `${brand.id} ${view.show.join()}`
  if (known && (kept?.of !== of || kept.channels.join() !== known.join()))
    setKept({ of, channels: known })
  // A topic is chosen on one brand and one kind of post.
  const tag = !all && picked?.of === of ? picked.tag : null
  const channels = known ?? (!all && kept?.of === of ? kept.channels : undefined)
  // Before the numbers start there are no cards, so nothing to arrange.
  const start = view.on ? boards[0]?.since[view.on] : boards[0]?.first
  const bare = !!list && (!period || !start || start > period.to)
  const failed = !all && !list && got?.failed === true
  const pick = !all && ((channels?.length ?? 0) > 1 || view.on) && (
    <Channels
      channels={channels ?? CHANNELS.filter((c) => c === view.on)}
      on={view.on}
      onPick={(on) => go({ on })}
    />
  )
  const first = Object.values(lists)
    .flatMap((l) => firstDay(l.list) ?? [])
    .sort()[0]
  // What All brands can be read by; one brand has its own, of the dates it still shows.
  const gauges = gaugesFor(
    view.show,
    view.by,
    boards.flatMap((b) => [
      ...b.everyTag.filter((p) => !view.on || p.channel === view.on),
      ...b.usualEveryTag.filter((p) => !view.on || p.channel === view.on),
    ]),
  )
  const gauge = gauges.find((g) => g.id === by) ?? gauges[0]!
  const against = { versus: view.versus, whole, first, onVersus: (v: Versus) => go({ versus: v }) }
  // The report is about what the page shows; it waits until all of that is here.
  const shownBrands = all ? brands : [brand]
  const parts =
    period && shownBrands.every((b) => lists[b.id]?.list)
      ? shownBrands.map((b) => ({
          brand: { id: b.id, name: b.name },
          ...boardFor(
            lists[b.id]!.list!,
            { ...view, period, versus, alone: view.versus === 'none' },
            tag,
          ),
        }))
      : []
  const report = (className: string) => (
    <ExportButton
      parts={parts}
      period={period ?? whole}
      whole={whole}
      show={view.show}
      onPrint={setPrinting}
      gauge={gauge.of ? gauge : gauges[0]!}
      className={className}
    />
  )
  const updated = !all && <Updated key={brand.id} brandId={brand.id} list={list} on={view.on} />
  return (
    <div data-greys className="flex min-h-svh flex-col">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-[1120px] flex-col px-10 pt-6 pb-24 max-md:px-4 max-md:pt-3 max-md:pb-28">
        {phone && (
          <PhoneScope
            view={view}
            period={whole}
            first={first}
            channels={channels ?? CHANNELS.filter((c) => c === view.on)}
            go={go}
            arranging={arranging && !all && !bare && !failed}
            onDone={() => setArranging(false)}
          />
        )}
        {!phone && (
          <div className="contents max-md:hidden">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-3 pb-5">
              <h1 className="font-display text-[40px] leading-none tracking-[-0.03em]">Insights</h1>
              {/* On a tablet the buttons stay beside the title, and the choices have their own row. */}
              <span className="order-2 basis-full lg:hidden" />
              {pick && <div className="max-lg:order-3 max-lg:-ml-3">{pick}</div>}
              <div className="ml-auto w-[340px] max-lg:order-4">
                <Segmented
                  pill
                  label="What to show"
                  options={SCOPES}
                  value={view.show.join()}
                  onChange={(show) => go({ show: showsIn(show) })}
                />
              </div>
              <div className="flex items-center gap-1 max-lg:order-1 max-lg:ml-auto">
                {!bare &&
                  !failed &&
                  report(
                    'h-[38px] rounded-full px-4 text-[13px] font-medium text-ink-2 transition-colors hover:bg-surface hover:text-ink disabled:opacity-40',
                  )}
                {!all && !bare && !failed && (
                  <button
                    type="button"
                    aria-pressed={arranging}
                    onClick={() => setArranging(!arranging)}
                    className={`h-[38px] rounded-full px-4 text-[13px] font-medium transition-colors ${arranging ? 'bg-ink text-page' : 'text-ink-2 hover:bg-surface hover:text-ink'}`}
                  >
                    {arranging ? 'Done' : 'Arrange'}
                  </button>
                )}
              </div>
            </div>
            <div className="pb-4">
              <ScopeBar view={view} period={whole} first={first} go={go} />
              {updated && <div className="flex justify-end pt-1 pr-2">{updated}</div>}
            </div>
          </div>
        )}
        {!period ? (
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-4 text-[15px] text-ink-3">
            {whole.from > today
              ? 'These dates are still to come.'
              : `Insights go back to ${startLabel(oldest(today), today)}.`}
            <button
              type="button"
              onClick={() => go({ by: 'month', at: undefined, span: undefined })}
              className="font-medium text-ink underline"
            >
              Show this month
            </button>
          </p>
        ) : all ? (
          <AllBrands
            key={view.show.join()}
            view={view}
            period={period}
            versus={versus}
            got={lists}
            gauges={gauges}
            gauge={gauge}
            onBy={setBy}
            against={against}
          />
        ) : (
          <OneBrand
            key={`${brand.id} ${view.show.join()}`}
            list={list}
            failed={failed}
            retry={() => got?.retry()}
            whole={whole}
            versus={versus}
            view={view}
            go={go}
            arranging={arranging}
            by={by}
            onBy={setBy}
            against={against}
            tag={tag}
            onTag={(t) => setPicked({ of, tag: t })}
          />
        )}
        {printing}
        {phone && !arranging && !bare && !failed && (
          <div className="flex flex-col items-center pt-4">
            <div className="flex">
              {report(FOOT)}
              {list && (
                <button type="button" onClick={() => setArranging(true)} className={FOOT}>
                  Arrange
                </button>
              )}
            </div>
            {updated}
          </div>
        )}
      </main>
    </div>
  )
}

const FOOT = 'h-11 px-5 text-[14px] font-medium text-ink-4 disabled:opacity-40'

/** The brand's numbers, of one topic where that is on anything here, with the topic's name. */
function boardFor(
  list: InsightList,
  pick: Omit<Parameters<typeof boardOf>[1], 'tag'>,
  tag: string | null,
) {
  const one = tag === null ? undefined : boardOf(list, { ...pick, tag })
  if (!one || one.all.length === 0)
    return { board: { ...boardOf(list, { ...pick, tag: null }), tag: null } }
  const label = one.labels.find((l) => l.id === tag)
  return {
    board: { ...one, tag },
    topic: label ? tagName(label, one.labels) : tag === NO_TAG ? 'No tag' : undefined,
  }
}

/** The first day anything of the brand's is known for. */
const firstDay = (list?: InsightList) =>
  list &&
  [
    ...Object.values(list.since.posts),
    ...Object.values(list.since.stories),
    // A hidden post is shown again from its own dates, so those stay within reach.
    ...(list.hidden ?? []).map((p) => p.day),
  ].sort()[0]

/** All platforms, or one of them by its own mark; the chosen one says its name. */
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
    `flex h-[38px] min-w-[38px] items-center justify-center gap-2 rounded-full px-3 text-[13.5px] font-medium whitespace-nowrap transition-colors ${chosen ? 'bg-surface text-ink' : 'text-ink-3 hover:text-ink'}`
  return (
    <div role="radiogroup" aria-label="Platform" className="flex items-center gap-0.5 pl-3">
      <button
        type="button"
        role="radio"
        aria-checked={!on}
        tabIndex={on ? -1 : 0}
        onKeyDown={radioKeys}
        onClick={() => onPick(undefined)}
        className={pill(!on)}
      >
        All platforms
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
          <PlatformLogo platform={c} size={16} />
          {on === c && <span className="bb-swap max-xl:hidden">{CHANNEL_NAME[c]}</span>}
        </button>
      ))}
    </div>
  )
}

function OneBrand({
  list,
  failed,
  retry,
  whole,
  versus,
  view,
  go,
  arranging,
  by,
  onBy,
  against,
  tag,
  onTag: setTag,
}: {
  list?: InsightList
  failed: boolean
  retry: () => void
  whole: Span
  versus?: Span
  view: InsightsView
  go: (next: Partial<InsightsView>) => void
  arranging: boolean
  /** The number the page is read by, where one was pressed. */
  by: GaugeId | null
  onBy: (id: GaugeId) => void
  /** On a phone: the dates of the average, and their choice. */
  against: Against
  tag: string | null
  onTag: (tag: string | null) => void
}) {
  const today = todayDate()
  const phone = usePhone()
  // While older days load, what is on screen stays, dimmed, so the page does not jump.
  const shown = { list, whole, versus, view }
  const [held, setHeld] = React.useState(shown)
  if (
    list &&
    (held.list !== list ||
      held.whole.from !== whole.from ||
      held.whole.to !== whole.to ||
      held.versus?.from !== versus?.from ||
      held.versus?.to !== versus?.to ||
      held.view !== view)
  )
    setHeld(shown)
  if (!list && failed) return <Failed retry={retry} after={!!held.list} />
  const now = list ? shown : held
  if (!now.list) return <CardBones story={wordOf(view.show) === 'stories'} />
  const pick = {
    by: now.view.by,
    period: reachable(now.whole, today) ?? now.whole,
    versus: now.versus,
    on: now.view.on,
    show: now.view.show,
    alone: now.view.versus === 'none',
  }
  const word = wordOf(pick.show)
  const every = boardOf(now.list, { ...pick, tag: null })
  const { since, days } = now.list
  const hidden = (
    <HiddenPosts
      posts={within(now.list.hidden ?? [], every.period).filter(
        (p) => pick.show.includes(showOf(p)) && (!pick.on || p.channel === pick.on),
      )}
      show={word}
    />
  )
  const kept = days.length + (now.list.hidden ?? []).length
  if (kept + Object.keys({ ...since.posts, ...since.stories }).length === 0)
    return (
      <p className="max-w-[46ch] pt-4 text-[15px] leading-relaxed text-ink-3">
        The numbers arrive once the brand&apos;s accounts are connected.{' '}
        <Link href="/brand/connections" className="font-medium text-ink underline">
          Connect an account
        </Link>
      </p>
    )
  // Before the numbers start, nobody knows whether anything went out.
  if (!every.first || every.first > every.period.to) {
    const who = pick.on ? `${CHANNEL_NAME[pick.on]}’s` : 'The'
    const what = word === 'stories' ? 'story numbers' : 'numbers'
    return (
      <>
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 pt-4 text-[15px] text-ink-3">
          {every.first
            ? `${who} ${what} start on ${startLabel(every.first, today)}.`
            : `There are no ${what}${pick.on ? ` from ${CHANNEL_NAME[pick.on]}` : ''} yet.`}
          {pick.on && (
            <button
              type="button"
              onClick={() => go({ on: undefined })}
              className="font-medium text-ink underline"
            >
              Show all platforms
            </button>
          )}
        </p>
        {hidden}
      </>
    )
  }
  // A tag that is on nothing here (it is gone, or belongs to other dates) filters nothing.
  const { board, topic: tagLabel } = boardFor(now.list, pick, tag)
  const some = board.tag !== null
  const gauges = gaugesFor(pick.show, pick.by, [...every.everyTag, ...every.usualEveryTag])
  const gauge = gauges.find((g) => g.id === by) ?? gauges[0]!
  // How often the brand posts says nothing of one post or one topic: those keep the first number.
  const each = gauge.of ? gauge : gauges[0]!
  const onSpan = (s: Span) =>
    go(now.view.by === 'custom' ? { span: s } : { at: s.to >= today ? undefined : s.from })
  const onClear = () => setTag(null)
  const best = {
    posts: board.posts,
    every: every.posts,
    show: word,
    usualOf: (p: InsightPost) => usualFor(board, p),
    labelsOf: () => board.labels,
    gauge: each,
    gauges,
    onGauge: onBy,
    named: every.channels.length > 1 && !pick.on,
  }
  const verdict = { board, whole: now.whole, gauge, onSpan }
  const chip = { tagLabel, onClear }
  const topics = { board: every, gauge: each, tag: some ? tag : null, onTag: setTag }
  const topicsHere = every.everyTag.length > 0 || some
  const accountsHere = !pick.on && every.channels.length > 1
  return (
    <div
      aria-busy={!list}
      className={`transition-opacity duration-200 ${phone ? '' : 'bb-swap'} ${list ? '' : 'opacity-40'}`}
    >
      {/* Over the cards on a phone: it is about all of them, whichever are hidden. */}
      {phone && tagLabel && !arranging && (
        <div className="pb-3">
          <TagChip label={tagLabel} onClear={onClear} />
        </div>
      )}
      <Cards
        arranging={arranging}
        // One line of words would stand in a tall empty box.
        wide={tagged(every, each) ? undefined : 'topics'}
        cards={
          phone
            ? {
                verdict: (
                  <PhoneVerdict {...verdict} gauges={gauges} onGauge={onBy} against={against} />
                ),
                best: <PhoneBest {...best} />,
                topics: topicsHere && (
                  <Fold title={topicsSay(every, each)}>
                    <Topics {...topics} plain />
                  </Fold>
                ),
                accounts: accountsHere && (
                  <Fold title={accountsSay(board, gauge)}>
                    <Accounts board={board} gauge={gauge} plain />
                  </Fold>
                ),
              }
            : {
                verdict: <Verdict {...verdict} {...chip} gauges={gauges} onGauge={onBy} />,
                best: <BestPosts {...best} {...chip} />,
                topics: topicsHere && <Topics {...topics} />,
                accounts: accountsHere && <Accounts board={board} gauge={gauge} />,
              }
        }
      />
      {!arranging && hidden}
    </div>
  )
}

function Failed({
  retry,
  after,
}: {
  retry: () => void
  /** Cards stood here before. */
  after: boolean
}) {
  const again = React.useRef<HTMLButtonElement>(null)
  // It can take the place of the button in use, such as Done: the keyboard goes on from here.
  React.useEffect(() => {
    if (after && document.activeElement === document.body)
      again.current?.focus({ preventScroll: true })
  }, [after])
  return (
    <p role="alert" className="flex items-baseline gap-3 pt-4 text-[15px] text-ink-3">
      The numbers did not load.
      <button ref={again} type="button" onClick={retry} className="font-medium text-ink underline">
        Try again
      </button>
    </p>
  )
}
