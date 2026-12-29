import * as React from 'react'

import { usePhone } from '@/components/use-phone'

import { Cards } from './arrange'

/**
 * The cards while their numbers are on their way: the same boxes in the same places, grey, with a
 * light that passes over them. Nothing here has a number or a word, so none is read as a fact.
 */

/** One grey shape: its size and corners are the caller's. */
export function Bone({
  className = '',
  style,
}: {
  className?: string
  style?: React.CSSProperties
}) {
  return <span aria-hidden="true" style={style} className={`block bg-surface ${className}`} />
}

/** What stands in for a chart: no shape that could be read as a trend. */
const BARS = [58, 72, 50, 66, 80, 62, 74, 54, 68, 60, 76, 64]
/** As many as the cards of the best posts. */
const FOUR = [0, 1, 2, 3]
/** As many as the numbers under a post. */
const SIX = [0, 1, 2, 3, 4, 5]

function VerdictBones() {
  return (
    <div className="bb-shine flex flex-col gap-5">
      <div className="flex min-h-8 items-center">
        <Bone className="h-5 w-[280px] rounded-full" />
      </div>
      <div className="grid grid-cols-[232px_minmax(0,1fr)] gap-x-10">
        <div className="flex flex-col">
          {[96, 92, 86, 124, 80, 88].map((w) => (
            <div key={w} className="flex h-11 items-center justify-between">
              <Bone className="h-2.5 rounded-full" style={{ width: w }} />
              <Bone className="h-3.5 w-11 rounded-full" />
            </div>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-h-[200px] flex-1 items-end gap-[3px] pb-[22px]">
            {BARS.map((h, i) => (
              <span key={i} className="flex h-full flex-1 items-end justify-center">
                <Bone
                  className="bb-grow w-full max-w-[38px] rounded-t-[5px]"
                  style={{ height: `${h}%`, '--bb-i': i } as React.CSSProperties}
                />
              </span>
            ))}
          </div>
          <Bone className="h-2.5 w-[240px] rounded-full" />
        </div>
      </div>
    </div>
  )
}

export function BestBones({ story }: { story: boolean }) {
  return (
    <div className="bb-shine flex flex-col gap-5">
      <div className="flex min-h-9 items-center">
        <Bone className="h-5 w-[120px] rounded-full" />
      </div>
      <Bone className="-mt-2 mb-1 h-3 w-[420px] rounded-full" />
      <div className="grid grid-cols-4 gap-x-5 max-lg:gap-x-4">
        {FOUR.map((i) => (
          <div key={i} className="flex min-w-0 flex-col">
            <Bone className={`w-full rounded-[14px] ${story ? 'aspect-[3/4]' : 'aspect-[4/5]'}`} />
            <div className="flex flex-col gap-2.5 pt-4 pb-3">
              {!story && <Bone className="h-3 w-4/5 rounded-full" />}
              <Bone className="h-2.5 w-2/5 rounded-full" />
            </div>
            {(story ? FOUR.slice(1) : SIX).map((r) => (
              <div
                key={r}
                className="flex h-[29px] items-center justify-between border-t border-(--cal-line)"
              >
                <Bone className="h-2.5 w-16 rounded-full" />
                <Bone className="h-2.5 w-8 rounded-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <Bone className="h-10 w-[132px] self-center rounded-full" />
    </div>
  )
}

function TopicBones() {
  return (
    <div className="bb-shine flex flex-col gap-5">
      <Bone className="h-5 w-[140px] rounded-full" />
      <Bone className="h-3 w-[320px] max-w-full rounded-full" />
    </div>
  )
}

const PhoneVerdictBones = () => (
  <div className="bb-shine flex flex-col">
    <div className="flex h-[26px] items-center">
      <Bone className="h-5 w-[240px] rounded-full" />
    </div>
    <div className="flex min-h-11 items-center gap-2 pt-1">
      <Bone className="h-3.5 w-12 rounded-full" />
      <Bone className="h-3 w-24 rounded-full" />
    </div>
  </div>
)

export const PhoneBestBones = () => (
  <div className="bb-shine -mx-4 flex flex-col gap-4 px-4 pb-3">
    <div className="flex min-h-10 items-center">
      <Bone className="h-5 w-[110px] rounded-full" />
    </div>
    <div className="flex gap-2">
      {[0, 1].map((i) => (
        <div key={i} className="relative aspect-[10/9] w-[88%] shrink-0">
          <Bone className="absolute inset-0 rounded-[26px]" />
          <div className="absolute inset-x-2.5 bottom-2.5 flex h-[76px] flex-col justify-center gap-3 rounded-[18px] bg-page px-4">
            <Bone className="h-3 w-3/5 rounded-full" />
            <Bone className="h-5 w-20 rounded-full" />
          </div>
        </div>
      ))}
    </div>
    <Bone className="h-1.5 w-10 self-center rounded-full" />
  </div>
)

/** One brand's cards, in this person's order, until its numbers are here. */
export function CardBones({ story }: { story: boolean }) {
  const phone = usePhone()
  return (
    <div role="status" aria-label="Loading the numbers" className="bb-wait">
      <Cards
        arranging={false}
        wide="topics"
        cards={
          phone
            ? {
                verdict: <PhoneVerdictBones />,
                best: <PhoneBestBones />,
                topics: <Bone className="h-[62px] rounded-[22px]" />,
              }
            : {
                verdict: <VerdictBones />,
                best: <BestBones story={story} />,
                topics: <TopicBones />,
              }
        }
      />
    </div>
  )
}
