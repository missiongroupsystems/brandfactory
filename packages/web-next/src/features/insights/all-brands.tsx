'use client'

import { BrandMark } from '@/components/brand-mark'
import { LoadingDots } from '@/components/loading-dots'
import { usePhone } from '@/components/use-phone'
import { usePickBrand } from '@/features/all-brands/hooks'
import { BrandScope, useBrand } from '@/features/schedule/posts-store'

import { todayDate } from '@/lib/dates'

import type { InsightsView } from './address'
import { boardOf, stand, usualFor, type Gauge, type GaugeId } from './board'
import { Bar, BestPosts, CARD, HEAD, Mark, leftWords } from './cards'
import type { Loaded } from './insights-store'
import type { InsightPost } from './model'
import { radioKeys } from './parts'
import type { Span } from './periods'
import { ANSWER, PhoneBest } from './phone'

/** Every brand against its own average, the best first, and the best posts of them all. */
export function AllBrands({
  view,
  period,
  versus,
  got,
  gauges,
  gauge,
  onBy,
  onLead,
}: {
  view: InsightsView
  period: Span
  versus?: Span
  got: Record<string, Loaded>
  gauges: Gauge[]
  gauge: Gauge
  onBy: (id: GaugeId) => void
  /** On a phone: the post in front, whose colours the page takes. */
  onLead: (p: InsightPost) => void
}) {
  const { brands } = useBrand()
  const pick = usePickBrand()
  const phone = usePhone()
  const boards = brands.map((brand) => {
    const mine = got[brand.id]!
    return {
      brand,
      failed: mine.failed,
      board:
        mine.list &&
        boardOf(mine.list, { by: view.by, period, versus, show: view.show, tag: null }),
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
    <div className="flex flex-col gap-4 max-md:gap-3">
      <section
        aria-label="Brands against their average"
        className={phone ? 'flex flex-col gap-5 pb-3' : `${CARD} flex flex-col gap-5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <h2 className={phone ? ANSWER : HEAD}>
            {known.length > 0
              ? `${up} of ${known.length} brands ${up === 1 ? 'is' : 'are'} doing better than average`
              : 'Brands'}
          </h2>
          {/* On a phone this is in the sheet, with all the other choices. */}
          {!phone && (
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
        <ul
          aria-label="Brands"
          className="flex flex-col max-md:bb-glass max-md:rounded-[28px] max-md:px-4 max-md:py-1"
        >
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
                  ) : (
                    <span className="col-start-3 justify-self-end text-[13px] text-ink-4 max-md:col-start-2">
                      {failed ? 'Did not load' : <LoadingDots label={`Loading ${brand.name}`} />}
                    </span>
                  )}
                </button>
              </BrandScope>
            </li>
          ))}
        </ul>
        {left.length > 0 && <p className="text-[12.5px] text-ink-3">{left.join(' ')}</p>}
      </section>
      {every.length > 0 &&
        (phone ? (
          <PhoneBest {...best} onLead={onLead} />
        ) : (
          <div className={CARD}>
            <BestPosts {...best} />
          </div>
        ))}
    </div>
  )
}
