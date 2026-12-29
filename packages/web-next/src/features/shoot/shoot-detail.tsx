'use client'

import { useRouter } from 'next/navigation'
import * as React from 'react'

import type { BrandId } from '@/data/brands'
import type { Shoot } from '@/data/shoots'
import { dayLabel } from '@/features/ideate/calendar-slot'
import { useBrand } from '@/features/schedule/posts-store'

import { DeleteQuestion, useOnScreen } from './delete-shoot'
import { replySummary, timeRange } from './model'
import { useReplies } from './shoots-store'

/**
 * A shoot pressed on the calendar: when and where it is, who comes, and the two things to do from
 * there, open its page or delete it.
 */
export function ShootDetail({
  brandId,
  shoot,
  brandName,
  close,
}: {
  brandId: BrandId
  shoot: Shoot
  /** On All brands: whose shoot it is. */
  brandName?: string
  close: () => void
}) {
  const router = useRouter()
  const { brand, setBrandId } = useBrand()
  const replies = useReplies(shoot.id)
  const [asking, setAsking] = React.useState(false)
  const here = useOnScreen()
  // Back from the question, the focus is on Delete again.
  const back = React.useRef(false)
  if (asking) {
    return (
      <DeleteQuestion
        brandId={brandId}
        shoot={shoot}
        onCancel={() => {
          back.current = true
          setAsking(false)
        }}
        // Another card may be open by the time the server has deleted this one.
        onDeleted={() => here.current && close()}
      />
    )
  }
  const asked = shoot.crew.filter((c) => c.invited).map((c) => c.name)
  const people = shoot.crew.length
  const who =
    asked.length > 0
      ? replySummary(asked, replies)
      : people > 0
        ? `${people} ${people === 1 ? 'person' : 'people'}, not invited yet`
        : ''
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        {brandName && <span className="text-[12px] text-ink-4">{brandName}</span>}
        <p className="text-[14px] text-ink-2 tabular-nums">
          {dayLabel(shoot.date)} · {timeRange(shoot)}
        </p>
        {shoot.place && <p className="text-[13px] text-ink-3">{shoot.place}</p>}
        {who && <p className="text-[13px] text-ink-3">{who}</p>}
      </div>
      <div className="flex items-center justify-between">
        <button
          ref={(el) => {
            if (el && back.current) el.focus()
            back.current = false
          }}
          type="button"
          onClick={() => setAsking(true)}
          className="-ml-3 h-9 rounded-full px-3 text-[13px] text-fail-ink transition-colors hover:bg-surface max-md:h-11"
        >
          Delete
        </button>
        <button
          type="button"
          onClick={() => {
            close()
            if (brandId !== brand.id) setBrandId(brandId)
            router.push(`/shoot/${shoot.id}`)
          }}
          className="bb-press h-9 rounded-full bg-ink px-4 text-[13px] font-medium text-page hover:opacity-85 max-md:h-11 max-md:px-5"
        >
          Open shoot
        </button>
      </div>
    </div>
  )
}
