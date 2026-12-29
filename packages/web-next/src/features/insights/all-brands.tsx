'use client'

import * as React from 'react'

import { BrandMark } from '@/components/brand-mark'
import { usePhone } from '@/components/use-phone'
import { usePickBrand } from '@/features/all-brands/hooks'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'

import { todayDate } from '@/lib/dates'

import type { InsightsView } from './address'
import { boardOf, stand, usualFor, type Gauge, type GaugeId } from './board'
import { BestBones, Bone, PhoneBestBones } from './bones'
import { Bar, BestPosts, CARD, HEAD, Mark, leftWords } from './cards'
import type { Loaded } from './insights-store'
import type { InsightPost } from './model'
import { radioKeys } from './parts'
import type { Span } from './periods'
import { ANSWER, AgainstDates, GaugeChoice, PhoneBest, type Against } from './phone'

/** How long the brands are waited for together; one slower than that comes in by itself. */
const TOGETHER_MS = 5_000

/** Every brand against its own average, the best first, and the best posts of them all. */
export function AllBrands({
  view,
  period,
  versus,
  got,
  gauges,
  gauge,
  onBy,
  against: dates,
}: {
  view: InsightsView
  period: Span
  versus?: Span
  got: Record<string, Loaded>
  gauges: Gauge[]
  gauge: Gauge
  onBy: (id: GaugeId) => void
  /** On a phone: the dates of the averages, and their choice. */
  against: Against
}) {
  const { brands } = useBrand()
  const pick = usePickBrand()
  const phone = usePhone()
  // The brands come in together: one by one, the rows would change places under the reader and
  // the title would count only those here so far.
  const here = brands.every((b) => got[b.id]!.list || got[b.id]!.failed)
  const asked = `${period.from} ${period.to} ${versus?.from} ${versus?.to}`
  const [late, setLate] = React.useState<string>()
  React.useEffect(() => {
    if (here) return
    const wait = window.setTimeout(() => setLate(asked), TOGETHER_MS)
    return () => window.clearTimeout(wait)
  }, [here, asked])
  const waiting = !here && late !== asked
  const boards = brands.map((brand) => {
    const mine = got[brand.id]!
    return {
      brand,
      failed: !waiting && mine.failed,
      board:
        waiting || !mine.list
          ? undefined
          : boardOf(mine.list, { by: view.by, period, versus, show: view.show, tag: null }),
    }
  })
  const every = boards.flatMap((b) => b.board?.posts ?? [])
  const rows = boards
    .map((b) => {
      return { ...b, ...(b.board && stand(gauge, b.board)) }
    })
    .sort((x, y) =>
      x.now === undefined || y.now === undefined
        ? Number(x.now === undefined) - Number(y.now === undefined)
        : gauge.lower
          ? x.now - y.now
          : y.now - x.now,
    )
  const known = rows.filter((r) => r.a)
  const up = known.filter((r) => r.a!.tone === 'good').length
  const top = Math.max(...rows.map((r) => Math.max(r.now ?? 0, r.usual ?? 0))) * 1.05 || 1
  const home = new Map<InsightPost, (typeof boards)[number]>()
  for (const b of boards) for (const p of b.board?.posts ?? []) home.set(p, b)
  const homeOf = (p: InsightPost) =>
    home.get(p) ??
    boards.find((b) => b.board?.posts.some((x) => x.key === p.key && x.channel === p.channel))
  const usualOf = (p: InsightPost) => {
    const board = homeOf(p)?.board
    return board ? usualFor(board, p) : []
  }
  const best = {
    posts: every,
    show: view.show,
    usualOf,
    labelsOf: (p: InsightPost) => homeOf(p)?.board?.labels ?? [],
    gauge: gauge.of ? gauge : gauges[0]!,
    brandOf: (p: InsightPost) => homeOf(p)?.brand,
    named: true,
  }
  const today = todayDate()
  const left = boards
    .filter((b) => b.board && b.board.left.length > 0)
    .map((b) => `${b.brand.name}: ${leftWords(b.board!, today)}`)
  return (
    <div aria-busy={!here} className="flex flex-col gap-4 max-md:gap-3">
      <section
        aria-label="Brands against their average"
        className={phone ? 'flex flex-col gap-1' : `${CARD} flex flex-col gap-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 max-md:gap-y-0.5">
          <h2 className={phone ? ANSWER : HEAD}>
            {waiting ? (
              <span className="bb-wait block">
                <span className="sr-only">Brands</span>
                <span className="bb-shine flex h-[26px] flex-col justify-center gap-1.5 max-md:h-[52px]">
                  <Bone className="h-5 w-[300px] rounded-full max-md:w-[240px]" />
                  <Bone className="h-5 w-[190px] rounded-full md:hidden" />
                </span>
              </span>
            ) : known.length > 0 ? (
              `${up} of ${known.length} brands ${up === 1 ? 'is' : 'are'} doing better than average`
            ) : (
              'Brands'
            )}
          </h2>
          {phone ? (
            <GaugeChoice gauges={gauges} gauge={gauge} onGauge={onBy} />
          ) : (
            <div
              role="radiogroup"
              aria-label="Read the page by"
              className="flex rounded-full bg-surface p-[3px]"
            >
              {gauges.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="radio"
                  aria-checked={g.id === gauge.id}
                  tabIndex={g.id === gauge.id ? 0 : -1}
                  onKeyDown={radioKeys}
                  onClick={() => onBy(g.id)}
                  className={`h-8 rounded-full px-3 text-[12.5px] font-medium whitespace-nowrap transition-colors ${g.id === gauge.id ? 'bg-page text-ink shadow-soft' : 'text-ink-3 hover:text-ink'}`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <ul aria-label="Brands" className="flex flex-col">
          {rows.map(({ brand, board, failed, now, usual, a }) => (
            <li key={brand.id} className="border-t border-(--cal-line) first:border-t-0">
              <BrandScope brandId={brand.id}>
                <button
                  type="button"
                  onClick={() => pick(brand.id)}
                  aria-label={`${brand.name}: open its insights`}
                  className="-mx-2 grid w-[calc(100%+16px)] grid-cols-[220px_minmax(0,1fr)_130px] items-center gap-6 rounded-[12px] px-2 py-3.5 text-left transition-colors hover:bg-surface-2 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-3"
                >
                  <span className="flex min-w-0 items-center gap-3.5">
                    <BrandMark brandId={brand.id} size={38} />
                    <span className="truncate text-[15px] font-medium">{brand.name}</span>
                  </span>
                  {board ? (
                    <>
                      <span className="max-md:hidden">
                        <Bar now={now} usual={usual} top={top} a={a} />
                      </span>
                      <span className="flex flex-col items-end">
                        <span className="flex items-center gap-1.5 text-[17px] font-medium tabular-nums">
                          {now === undefined ? '–' : gauge.say(now)}
                          <Mark a={a} />
                        </span>
                        {usual !== undefined && (
                          <span className="text-[12.5px] text-ink-4 tabular-nums">
                            average {gauge.say(usual)}
                          </span>
                        )}
                      </span>
                    </>
                  ) : !failed ? (
                    <RowBones name={brand.name} />
                  ) : (
                    <span className="col-start-3 justify-self-end text-[13px] text-ink-4 max-md:col-start-2">
                      Did not load
                    </span>
                  )}
                </button>
              </BrandScope>
            </li>
          ))}
        </ul>
        {phone && <AgainstDates {...dates} />}
        {left.length > 0 && <p className="text-[12.5px] text-ink-3">{left.join(' ')}</p>}
      </section>
      {waiting && (
        <div aria-hidden="true" className={`bb-wait ${phone ? '' : CARD}`}>
          {phone ? <PhoneBestBones /> : <BestBones story={view.show === 'stories'} />}
        </div>
      )}
      {every.length > 0 &&
        (phone ? (
          <PhoneBest {...best} />
        ) : (
          <div className={CARD}>
            <BestPosts {...best} />
          </div>
        ))}
    </div>
  )
}

/** A brand's bar and its number, on their way: whose they are is known already. */
function RowBones({ name }: { name: string }) {
  return (
    <span
      role="status"
      aria-label={`Loading ${name}`}
      className="bb-wait col-span-2 max-md:col-span-1"
    >
      <span className="bb-shine grid grid-cols-[minmax(0,1fr)_130px] items-center gap-6 max-md:block">
        <Bone className="h-3.5 rounded-r-[4px] max-md:hidden" />
        <span className="flex h-[43px] flex-col items-end justify-center gap-2.5">
          <Bone className="h-4 w-14 rounded-full" />
          <Bone className="h-2.5 w-[84px] rounded-full" />
        </span>
      </span>
    </span>
  )
}
