/**
 * The demo's Insights: twenty-one months of posts, stories and followers for its three brands, made
 * up by a rule from fixed seeds, so every visit shows the same numbers. No real account's count
 * is in it, and a brand on the core never shows it (`features/insights/insights-store.ts`).
 */
import type {
  Channel,
  InsightDay,
  InsightLabel,
  InsightList,
  InsightPost,
  Kind,
} from '@/features/insights/model'
import { DEMO_TODAY, addDays, weekdayOf } from '@/lib/dates'

import type { BrandId } from './brands'

export const DEMO_LABELS: InsightLabel[] = [
  'Food',
  'Drinks',
  'Events',
  'Staff',
  'Space',
  'Offers',
].map((name) => ({ id: name.toLowerCase(), group: '', name, colour: null }))

const DAYS = 644

/** A caption, its picture and its tags; `pull` is how well the subject does against the rest. */
interface Subject {
  caption: string
  cover: string
  tags: string[]
  pull: number
}

interface World {
  seed: number
  followers: number
  /** Feed posts a week. */
  weekly: number
  subjects: Subject[]
}

const CV = '/demo/casa-vostra'
const TP = '/demo/temper'
const CL = '/demo/carlitos'
const s = (caption: string, cover: string, tags: string, pull: number): Subject => ({
  caption,
  cover,
  tags: tags ? tags.split(' ') : [],
  pull,
})

const WORLDS: Record<BrandId, World> = {
  'casa-vostra': {
    seed: 11,
    followers: 21_400,
    weekly: 4,
    subjects: [
      s('Margherita, oven to table in 90 seconds.', `${CV}/margherita-reel.jpg`, 'food', 1.5),
      s('Ravioli, filled by hand.', `${CV}/ravioli.jpg`, 'food staff', 1.3),
      s('Watch the dough become tagliatelle.', `${CV}/tagliatelle.jpg`, 'food', 1.15),
      s('Wine pairing night, this Saturday.', `${CV}/wine-night.jpg`, 'events drinks', 0.75),
      s('The final touch. Watch the crust.', '/demo/crust.jpg', 'food', 1.1),
      s('Meet Marco, who makes the dough at 5am.', '/demo/pasta.jpg', 'staff', 1.6),
      s('Lunch set, two courses for 28.', '/demo/dish.jpg', 'offers food', 0.55),
      s('A quiet table by the window.', `${CV}/wine-night.jpg`, 'space', 0.8),
      s('Five pastas, one dough.', '/demo/pasta.jpg', '', 0.95),
    ],
  },
  temper: {
    seed: 23,
    followers: 9_850,
    weekly: 3,
    subjects: [
      s('Six pours, all from one hillside.', `${TP}/pour.jpg`, 'drinks', 1.2),
      s('The room, ten minutes before doors.', `${TP}/room.jpg`, 'space', 1.35),
      s('What to open on a Tuesday.', `${TP}/glass.jpg`, 'drinks staff', 1.1),
      s('Live jazz, first Thursday of the month.', `${TP}/room.jpg`, 'events', 0.8),
      s('Two glasses for one, until 7pm.', `${TP}/glass.jpg`, 'offers drinks', 0.6),
      s('Our sommelier on natural wine.', `${TP}/pour.jpg`, 'staff', 1.4),
    ],
  },
  carlitos: {
    seed: 37,
    followers: 14_200,
    weekly: 5,
    subjects: [
      s('Croquetas, the way abuela made them.', `${CL}/croquetas.jpg`, 'food', 1.4),
      s('Pintxos at the bar from 5pm.', `${CL}/pintxos.jpg`, 'food offers', 0.9),
      s('Bravas with the sauce people ask about.', `${CL}/bravas.jpg`, 'food', 1.25),
      s('Bombas, straight from the fryer.', `${CL}/bombas.jpg`, 'food', 1.1),
      s('Jamón, carved to order.', `${CL}/jamon.jpg`, 'food staff', 1.3),
      s('Flamenco night is back.', `${CL}/pintxos.jpg`, 'events', 1.05),
      s('Sangria by the jug, all weekend.', `${CL}/bravas.jpg`, 'drinks offers', 0.7),
      s('The team, five minutes after service.', `${CL}/bombas.jpg`, 'staff', 1.55),
    ],
  },
}

/** A small seeded generator (mulberry32): the same seed always gives the same run of numbers. */
function seeded(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

function make({ seed, followers, weekly, subjects }: World): InsightList {
  const roll = seeded(seed)
  const around = (n: number, by = 0.3) => Math.max(0, Math.round(n * (1 - by + roll() * by * 2)))
  const posts: InsightPost[] = []
  const days: InsightDay[] = []
  let ig = followers * 0.72
  let fb = followers * 0.4
  for (let i = DAYS - 1; i >= 0; i--) {
    const day = addDays(DEMO_TODAY, -i)
    const weekend = weekdayOf(day) >= 4
    ig += (followers * 0.28 * (0.4 + roll() * 1.2)) / DAYS
    fb += (followers * 0.04 * (0.2 + roll() * 1.6)) / DAYS
    days.push({ channel: 'ig', day, metrics: { followers: Math.round(ig) } })
    days.push({ channel: 'fb', day, metrics: { followers: Math.round(fb) } })

    if (roll() < weekly / 7) {
      const subject = subjects[Math.floor(roll() * subjects.length)]!
      const kind: Kind = roll() < 0.45 ? 'reel' : roll() < 0.5 ? 'carousel' : 'photo'
      const time = ['11:30', '12:00', '17:30', '18:00', '19:15'][Math.floor(roll() * 5)]!
      const put = (channel: Channel, scale: number) => {
        const reach = around(ig * 0.34 * scale * (kind === 'reel' ? 1.7 : 1) * subject.pull, 0.4)
        const likes = around(reach * 0.038 * subject.pull)
        posts.push({
          channel,
          key: `demo-${seed}-${channel}-${day}`,
          kind,
          at: `${day}T${time}:00+08:00`,
          day,
          time,
          caption: subject.caption,
          permalink: null,
          cover: `${subject.cover}#photo`,
          metrics: {
            reach,
            views: around(reach * 1.4, 0.15),
            likes,
            comments: around(likes * 0.06, 0.6),
            shares: around(likes * 0.12, 0.6),
            // Facebook counts no saves: absent, never 0.
            ...(channel === 'ig' && { saves: around(likes * 0.16, 0.5) }),
          },
          measuredAt: `${DEMO_TODAY}T01:00:00.000Z`,
          labels: subject.tags,
        })
      }
      put('ig', 1)
      if (roll() < 0.7) put('fb', 0.22)
    }

    // Stories come as a day's run of frames, and each one reaches fewer people than the last.
    if (roll() < (weekend ? 0.75 : 0.45)) {
      const frames = 2 + Math.floor(roll() * 5)
      const subject = subjects[Math.floor(roll() * subjects.length)]!
      let reach = around(ig * 0.075, 0.25)
      for (let f = 0; f < frames; f++) {
        const views = around(reach * 1.08, 0.04)
        const cut = 0.04 + roll() * 0.13
        const other = subjects[(subjects.indexOf(subject) + f) % subjects.length]!
        posts.push({
          channel: 'ig',
          key: `demo-${seed}-story-${day}-${f}`,
          kind: 'story',
          day,
          at: `${day}T${11 + f}:${f % 2 ? '40' : '05'}:00+08:00`,
          time: `${11 + f}:${f % 2 ? '40' : '05'}`,
          caption: '',
          permalink: null,
          cover: `${other.cover}#photo`,
          metrics: {
            reach,
            views,
            exits: Math.round(views * cut),
            taps_forward: around(views * 0.62, 0.15),
            taps_back: around(views * 0.05, 0.4),
            replies: roll() < 0.5 ? Math.floor(roll() * 5) : 0,
            shares: Math.floor(roll() * 6),
          },
          measuredAt: `${day}T15:40:00.000Z`,
          labels: subject.tags.slice(0, 1),
        })
        reach = Math.round(reach * (1 - cut * 1.2))
      }
    }
  }
  const first = addDays(DEMO_TODAY, 1 - DAYS)
  return {
    posts: posts.reverse(),
    days,
    labels: DEMO_LABELS,
    since: { posts: { ig: first, fb: first }, stories: { ig: first } },
  }
}

const made = new Map<string, InsightList>()

/** A demo brand's insights, made the first time they are asked for; none for another brand. */
export function demoInsights(brandId: string): InsightList | undefined {
  const world = (WORLDS as Partial<Record<string, World>>)[brandId]
  if (!world) return undefined
  const had = made.get(brandId)
  if (had) return had
  const list = make(world)
  made.set(brandId, list)
  return list
}
