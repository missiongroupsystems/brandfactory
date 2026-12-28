'use client'

import { GoogleG } from '@/components/platform-logos'
import { Sheet } from '@/components/sheet'
import { usePhone } from '@/components/use-phone'
import type { BrandId } from '@/data/brands'
import { ShootDetail } from '@/features/shoot/shoot-detail'
import { useShoots } from '@/features/shoot/shoots-store'
import { dayNumber, MONTH_SHORT, monthOf, WEEKDAY, weekdayOf } from '@/lib/dates'

import { SOURCE_NAME, SourceMark } from './calendar-look'
import { dedupe } from './calendar-dedupe'
import { googleOf, missionOf, openDetail, useDetail, useSources } from './calendar-sources'
import { useCalendarPlace } from './calendar-view'
import { Dialog } from './event-form'
import { useBrand } from './posts-store'

const dayWords = (d: string) =>
  `${WEEKDAY[weekdayOf(d)]} ${dayNumber(d)} ${MONTH_SHORT[monthOf(d).month]}`

/** "Fri 9 Oct · 19:30–22:30", or "Sat 10 – Sun 11 Oct" for days. */
export function whenOf(e: {
  day: string
  lastDay: string
  time: string | null
  endTime?: string | null
}): string {
  const days = e.lastDay > e.day ? `${dayWords(e.day)} – ${dayWords(e.lastDay)}` : dayWords(e.day)
  if (!e.time) return days
  return `${days} · ${e.time}${e.endTime && e.lastDay === e.day ? `–${e.endTime}` : ''}`
}

/**
 * The detail of a Mission event, a Google event or a shoot, mounted once on the calendar: what it
 * is, when, where, and which source it comes from. A Mission event that a Google event copies says
 * "Also in Google Calendar", quietly. A shoot says who comes, and opens or deletes from there. A
 * dialog on a wide screen, a sheet on a phone.
 */
export function EventDetail() {
  const open = useDetail()
  const phone = usePhone()
  const sources = useSources(open?.brandId ?? '')
  const shoots = useShoots((open?.brandId ?? '') as BrandId)
  const { brands } = useBrand()
  // On All brands, the detail names the event's brand too.
  const all = useCalendarPlace().all && brands.length > 1
  if (!open) return null
  const close = () => openDetail(null)
  const mission = open.kind === 'mission' ? missionOf(sources, open.id) : undefined
  const google = open.kind === 'google' ? googleOf(sources, open.id) : undefined
  const shoot = open.kind === 'shoot' ? shoots.find((s) => s.id === open.id) : undefined
  const brandName = all ? brands.find((b) => b.id === open.brandId)?.name : undefined
  if (shoot) {
    const detail = (
      <ShootDetail
        key={shoot.id}
        brandId={open.brandId as BrandId}
        shoot={shoot}
        brandName={brandName}
        close={close}
      />
    )
    return phone ? (
      <Sheet title={shoot.title} onClose={close}>
        {detail}
      </Sheet>
    ) : (
      <Dialog title={shoot.title} onClose={close}>
        {detail}
      </Dialog>
    )
  }
  // An event gone meanwhile (the next read): nothing to show.
  if (!mission && !google) return null
  const calendar = google && sources.calendars.find((c) => c.id === google.calendar)
  const also = mission && dedupe(sources.mission, sources.google).alsoInGoogle.has(mission.id)
  const source = mission ? 'mission' : 'google'
  const title = mission?.name ?? google!.title
  const body = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-[12px] text-ink-4">
          <SourceMark source={source} size={16} />
          {SOURCE_NAME[source]}
          {calendar && ` · ${calendar.name}`}
          {brandName && ` · ${brandName}`}
        </span>
        <p className="text-[14px] text-ink-2">
          {whenOf(mission ?? google!)}
          {(mission?.status ?? google?.status) === 'tentative' && ' · Tentative'}
        </p>
        {mission && (mission.roomName || mission.guestCount) && (
          <p className="text-[13px] text-ink-3">
            {[mission.roomName, mission.guestCount ? `${mission.guestCount} guests` : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
      </div>
      {also && (
        <p className="flex items-center gap-2 border-t border-line pt-3.5 text-[12.5px] text-ink-4">
          <GoogleG size={11} />
          Also in Google Calendar
        </p>
      )}
      {google?.link && (
        <a
          href={google.link}
          target="_blank"
          rel="noreferrer noopener"
          className="self-start text-[13px] font-medium text-ink-2 underline-offset-2 hover:text-ink hover:underline"
        >
          Open in Google Calendar
        </a>
      )}
    </div>
  )
  if (phone) {
    return (
      <Sheet title={title} onClose={close}>
        {body}
      </Sheet>
    )
  }
  return (
    <Dialog title={title} onClose={close}>
      {body}
    </Dialog>
  )
}
