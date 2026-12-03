/**
 * The demo's Mission events and Google Calendar events, per brand, in the demo's October. Static
 * and invented. Casa Vostra shows every rule of `features/schedule/calendar-dedupe.ts`: a Google
 * copy of a Mission event by its title and time, one by the Mission id in its text, one copy of a
 * team event from our own calendar feed, and Google events of two calendars. On the core none of
 * this shows (`demoOf`): each brand's state brings its own.
 */

import type { GoogleEvent, MissionEvent } from '@/features/schedule/calendar-dedupe'

import type { BrandId } from './brands'

export interface DemoCalendar {
  id: string
  name: string
  colour: string | null
}

export interface DemoSources {
  mission: MissionEvent[]
  google: GoogleEvent[]
  /** The Google account linked for the calendar, and the calendars picked. */
  account: { name: string } | null
  calendars: DemoCalendar[]
}

const TEAM = 'team@missiongroup.com'
const CASA = 'c_casa@group.calendar.google.com'
const KITCHEN = 'c_kitchen@group.calendar.google.com'
const TEMPER = 'c_temper@group.calendar.google.com'

const timed = (
  calendar: string,
  id: string,
  title: string,
  day: string,
  time: string,
  endTime: string,
  extra: Partial<GoogleEvent> = {},
): GoogleEvent => ({
  calendar,
  id,
  uid: `${id}@google.com`,
  title,
  status: 'confirmed',
  allDay: false,
  day,
  lastDay: day,
  time,
  endTime,
  link: `https://www.google.com/calendar/event?eid=${id}`,
  refs: [],
  ...extra,
})

const allDay = (calendar: string, id: string, title: string, day: string, lastDay = day) => ({
  ...timed(calendar, id, title, day, '', ''),
  allDay: true,
  time: null,
  endTime: null,
  lastDay,
})

export const DEMO_CALENDAR_SOURCES: Record<BrandId, DemoSources> = {
  'casa-vostra': {
    account: { name: TEAM },
    calendars: [
      { id: CASA, name: 'Casa Vostra team', colour: '#039be5' },
      { id: KITCHEN, name: 'Kitchen', colour: '#33b679' },
    ],
    mission: [
      {
        id: '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f01',
        name: 'Private dinner: Tan family',
        status: 'confirmed',
        day: '2026-10-07',
        lastDay: '2026-10-07',
        time: '19:00',
        allDay: false,
        roomName: 'Sala grande',
        guestCount: 24,
      },
      {
        id: '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f02',
        name: 'Wine pairing night',
        status: 'confirmed',
        day: '2026-10-09',
        lastDay: '2026-10-09',
        time: '19:30',
        allDay: false,
        roomName: 'Main room',
        guestCount: 40,
      },
      {
        id: '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f03',
        name: 'Corporate lunch: DBS',
        status: 'tentative',
        day: '2026-10-08',
        lastDay: '2026-10-08',
        time: '12:00',
        allDay: false,
        roomName: 'Terrace',
        guestCount: 18,
      },
      {
        id: '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f05',
        name: 'Chef’s table: Grand Hyatt group',
        status: 'confirmed',
        day: '2026-10-14',
        lastDay: '2026-10-14',
        time: '19:00',
        allDay: false,
        roomName: 'Chef’s counter',
        guestCount: 12,
      },
      {
        id: '3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f04',
        name: 'Truffle week',
        status: 'confirmed',
        day: '2026-10-19',
        lastDay: '2026-10-23',
        time: null,
        allDay: true,
        roomName: null,
        guestCount: null,
      },
    ],
    google: [
      timed(CASA, 'g-menu', 'Menu review', '2026-10-06', '10:00', '11:00'),
      timed(CASA, 'g-barolo', 'Supplier tasting: Barolo', '2026-10-08', '15:00', '16:00'),
      // A copy of the Mission event, by its title and its time.
      timed(CASA, 'g-pairing', 'Wine Pairing Night', '2026-10-09', '19:30', '22:30'),
      // A copy of the Mission event, by the Mission id in its description.
      timed(CASA, 'g-dbs', 'DBS lunch (hold)', '2026-10-08', '12:00', '14:00', {
        refs: ['3b1f6a52-8c1e-4f0a-9d7e-2a6c4b8e1f03'],
      }),
      // A copy of a team event, from our own calendar feed: never shown.
      timed(CASA, 'g-feed', 'Casa Vostra · Sommelier takeover', '2026-10-07', '18:00', '19:00', {
        uid: 'team-demo-casa-vostra-0-0@brandbase',
      }),
      allDay(KITCHEN, 'g-chef', 'Chef Marco off', '2026-10-10'),
      timed(KITCHEN, 'g-delivery', 'Fish delivery', '2026-10-13', '08:00', '08:30'),
      timed(CASA, 'g-photos', 'Photographer walk-through', '2026-10-15', '14:00', '15:00'),
    ],
  },
  temper: {
    account: { name: TEAM },
    calendars: [{ id: TEMPER, name: 'Temper', colour: '#8e24aa' }],
    mission: [
      {
        id: '5d2e7b63-9d2f-4a1b-8e8f-3b7d5c9f2a01',
        name: 'Natural wine fair',
        status: 'confirmed',
        day: '2026-10-10',
        lastDay: '2026-10-10',
        time: '17:00',
        allDay: false,
        roomName: 'Bar',
        guestCount: 60,
      },
    ],
    google: [
      timed(TEMPER, 'g-t-1', 'Importer call', '2026-10-07', '11:00', '11:30'),
      timed(TEMPER, 'g-t-2', 'Staff training', '2026-10-12', '15:00', '17:00'),
    ],
  },
  carlitos: {
    account: null,
    calendars: [],
    mission: [
      {
        id: '7f4a9c85-1b3d-4c2e-9a0b-5d9f7e1b4c01',
        name: 'Flamenco night',
        status: 'tentative',
        day: '2026-10-16',
        lastDay: '2026-10-16',
        time: '20:00',
        allDay: false,
        roomName: null,
        guestCount: 35,
      },
    ],
    google: [],
  },
}

/** The calendars the demo's Google account reads, for the picker. */
export const DEMO_GOOGLE_CALENDARS: Array<DemoCalendar & { primary: boolean }> = [
  { id: TEAM, name: TEAM, colour: '#039be5', primary: true },
  { id: CASA, name: 'Casa Vostra team', colour: '#039be5', primary: false },
  { id: KITCHEN, name: 'Kitchen', colour: '#33b679', primary: false },
  { id: TEMPER, name: 'Temper', colour: '#8e24aa', primary: false },
  {
    id: 'en.singapore#holiday@group.v.calendar.google.com',
    name: 'Holidays in Singapore',
    colour: '#0b8043',
    primary: false,
  },
]
