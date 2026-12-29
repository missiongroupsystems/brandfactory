'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import * as React from 'react'
import { setAllBrands } from '@/features/all-brands/all-brands'
import { createPortal } from 'react-dom'

import { Confetti } from '@/components/confetti'
import { Fold, Segmented, Switch } from '@/components/controls'
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronIcon,
  CloseIcon,
  CropIcon,
  PencilIcon,
  PhotosIcon,
  PlusIcon,
  SparkIcon,
  UploadIcon,
} from '@/components/icons'
import { isVideo } from '@/components/media'
import { PlatformLogo } from '@/components/platform-logos'
import { ProfilePicture } from '@/components/profile-picture'
import { Sheet } from '@/components/sheet'
import { Combobox, useMention, type Suggestion } from '@/components/suggest'
import { usePhone } from '@/components/use-phone'
import type { Format, Post, Stage } from '@/data/demo'
import { CAPTION_DRAFTS, HASHTAGS, VENUE } from '@/data/publish'
import { dayLabel } from '@/features/ideate/calendar-slot'
import { MonthArrows, useMonthPages } from '@/features/ideate/day-picker'
import { channelsOf, composeChannels, sentChannels } from '@/features/schedule/calendar-items'
import { brandToday, dayOf, storyTaken, tooSoon } from '@/features/schedule/move-post'
import { ConnectSheet } from '@/features/connections/connect-sheet'
import { useConnections, useConnected } from '@/features/connections/connections-store'
import { makeOn, useMakeAccount, useNameOn, useStoryAccounts } from '@/features/connections/make'
import { NotAvailable } from '@/features/connections/not-available'
import { editIdea, useIdeas } from '@/features/ideate/ideas-store'
import { useBrand, useMoveToDrafts } from '@/features/schedule/posts-store'
import { PEOPLE_LIMIT } from '@/features/roster/people'
import { awaitPicture, loadRoster } from '@/features/roster/roster-store'
import { noteUsed as noteRecent } from '@/features/roster/recent'
import { type FaceOf, useFaceOf, usePeople } from '@/features/roster/use-people'
import type { PostingTimes } from '@/features/schedule/remote-calendar'
import {
  demoOf,
  loadBrand,
  newId,
  quietly,
  remote,
  RemoteError,
  report,
  request,
  sent,
  sentence,
} from '@/lib/remote'
import { addDays, dayNumber, monthOf, todayDate, weekdayOf } from '@/lib/dates'
import { mediaItem, srcOf } from '@/lib/remote-days'

import { CropEditor } from './crop-editor'
import { PublicNote } from './account-check'
import { cutPhoto, knownCut } from './cut'
import { postReason, reasonFor } from './reasons'
import { failedOn, isPartlyOut } from '@/features/schedule/failed-menu'
import { useInvites } from './invites'
import { DriveGlyph, DrivePicker, trap } from './drive-picker'
import { DropZone } from './drop-zone'
import { PendingTile, PreviewWaits, UnreadNote, useJpegAdds, type Pending } from './jpeg-adds'
import {
  activeChannels,
  blockers,
  COLLAB_MAX,
  defaultCrop,
  FORMAT_LABEL,
  frameRatio,
  handleOf,
  improveCaption,
  initialDraft,
  inviteNote,
  isUncut,
  kindOn,
  lengthFor,
  linkedChannels,
  makeBlockers,
  parseTime,
  EARLIEST_POST,
  PRIVACY,
  shapeFix,
  shotOf,
  boxRatio,
  TAG_MAX,
  textFor,
  tiktokConsent,
  tiktokSettings,
  youtubeTitle,
  type Aspect,
  type ChannelKey,
  type Crop,
  type Draft,
  type Outcome,
  type Shot,
  cutBox,
  feedFrames,
  reframe,
  sameBox,
  WHOLE,
  type Box,
} from './model'
import { PhoneMock, type People } from './phone-mocks'
import { PostedPost } from './posted'
import { postersOf, PUBLISHERS, sendsOf } from './publishers'
import { TypeBadge } from './preview-media'
import { ratioOf, ShotView } from './shot'
import { TikTokInbox } from './tiktok-inbox'
import {
  AUTO_SAVE_MS,
  clearUnsaved,
  clearUnsavedMade,
  copyKey,
  readUnsaved,
  writeUnsaved,
  type Work,
} from './unsaved'
import { LocationPicker } from './location-picker'
import { hashtagsOf, labelsOf, peopleOf } from './suggestions'
import { addCollaborator, useCollaborators } from './collaborators-store'
import {
  lastAccounts,
  saveLastAccounts,
  saveTikTokDefault,
  tiktokDefault,
  usePublishDraft,
  type PublishDraftApi,
  type Sound,
  type TikTokDefault,
} from './use-publish-draft'

/** What an auto-save did: stored the work, had nothing to store, or could not store it. */
type AutoResult = 'saved' | 'skipped' | 'failed'

/** Posts deleted from their own page: it shows nothing while it goes back to the calendar. */
export const leaving = new Set<string>()

// On a phone a card is bare: the page is white, and a card opens in a sheet that has its own frame.
const CARD =
  'flex flex-col gap-4 rounded-[18px] bg-page p-6 shadow-[0_0_0_1px_var(--line)] max-md:gap-5 max-md:rounded-none max-md:p-0 max-md:shadow-none'
/** A row of chips that scrolls sideways on a phone instead of wrapping. */
const STRIP = 'max-md:-mx-4 max-md:flex-nowrap max-md:overflow-x-auto max-md:px-4'
/** A segmented control's options grow to a thumb's height on a phone. */
const TAP = 'max-md:[&_button]:h-10'

const NAME: Record<ChannelKey, string> = {
  ig: 'Instagram',
  tt: 'TikTok',
  yt: 'YouTube',
  li: 'LinkedIn',
  fb: 'Facebook',
}

/** The parts of the day Insights scores, as the time each one posts at. */
const DAYPART_TIME = ['09:00', '12:00', '15:00', '18:00', '21:00']
const MEDIA_MAX: Record<Format, number> = { reel: 1, carousel: 10, story: 10 }
/** The format a set of media asks for: one video is a Reel, anything else a photo post. */
const formatOf = (media: Shot[]): Format =>
  media.length === 1 && isVideo(media[0]!.src) ? 'reel' : 'carousel'
const MEDIA_RULE: Record<Format, string> = {
  reel: 'One video, vertical, up to 90 seconds',
  carousel: 'Up to 10 photos or videos',
  story: 'Up to 10 frames, each shown for a few seconds',
}

type WhenChoice = 'now' | 'schedule'

/** Which accounts a detail is sent to. A detail with none of them selected stays hidden. */
const DETAIL_ON: Record<'comment' | 'location' | 'tags' | 'collab', ChannelKey[]> = {
  comment: ['ig', 'fb'],
  location: ['ig', 'fb'],
  tags: ['ig'],
  collab: ['ig'],
}

/**
 * The composer: one post for every platform. In Brandwatch a post belongs to one network and is
 * copied by hand to the next; here the brand's accounts are ticked together, the shared fields are
 * written once, and only what one platform truly needs is asked inside that account's row. The
 * publish rules live in `model.ts`; this page reads them. UI only: the send is simulated.
 */
/** The composer's own fields, as it keeps them with a post on the server. */
type Shots = NonNullable<KeptDraft['shots']>

/** How a save sends: now, at the slot, its waiting jobs again (`again`), or not at all. */
type Send = 'now' | 'slot' | 'again' | null

interface KeptDraft {
  overrides?: Draft['overrides']
  youtubeTitle?: string | null
  madeForKids?: boolean
  privacy?: Draft['privacy']
  interactions?: Draft['interactions']
  promo?: Draft['promo']
  details?: { comment: string; location: string; collab: string[]; aiLabel: boolean }
  labels?: string[]
  extra?: {
    ytVisibility: string
    fbAudience: string
    liVisibility: string
    igShareToFeed: boolean
    ttSound: Sound
  }
  /**
   * Each file's crop and tags. A cropped photo is sent as its cut (the post's media, kept as
   * `cut`); `original` is the whole photo it was cut from, which the editor opens again while the
   * post's file is still that cut. `frame` is the part of the photo Instagram shows and the tags
   * sit on (`feedFrames`).
   */
  shots?: (Pick<Shot, 'crop' | 'tags'> & {
    original?: string
    cut?: string
    /** The part `cut` was made of; a post saved before 2.75.2 has none (`frame` then stands in). */
    cutAt?: Box
    frame?: Box
    /** The person's crop, cut for Facebook when Instagram cuts it further (the media's `source`). */
    source?: string
  })[]
}

export function Composer({
  post,
  start,
  posted,
}: {
  post?: Post
  /** A posted post opened from Posted: the account it opens on. */
  posted?: ChannelKey
  /** A new post started from an empty day or hour on the calendar. */
  start?: { day?: string; time?: string; format?: Format }
}) {
  const router = useRouter()
  const {
    brand,
    weeks,
    captions,
    byId,
    planPost,
    reschedule,
    setStage,
    setChannels,
    unplanPost,
    saved: savedOf,
    keep,
    forget,
    times,
  } = useBrand()
  // The idea this post was planned from, if any: deleting the post puts it back on its day.
  const fromCard = useIdeas(brand.id).ideas.find((c) => post && c.postId === post.id)
  // Redrawn every 30 seconds, so a time picked for later today says when it has gone.
  const [, tick] = React.useReducer((n: number) => n + 1, 0)
  React.useEffect(() => {
    const t = window.setInterval(tick, 30_000)
    return () => window.clearInterval(t)
  }, [])
  // What the composer kept with this post on the server: its caption and the rest of the draft.
  const kept = post ? savedOf(post.id) : undefined
  const keptDraft = (kept?.draft ?? {}) as KeptDraft
  // The accounts linked on the Connections page. One that needs signing in again still shows,
  // with Reconnect; one disconnected there is gone from the composer.
  const links = useConnections(brand.id)
  // On the core with no account set up to post, a post is planned on the brand's own platforms,
  // and Schedule dates it on the calendar without sending anything (`post.mark`, no job). Once
  // the server posts to Instagram and Facebook through Make, those are sent at their time, and the
  // others (TikTok) stay planned only: always offered, never sent.
  // Through Make an account is sent only once the brand has linked it; until then it is planned.
  const sends = sendsOf(links)
  // The accounts that post a Story: linked through our own Meta app.
  const stories = useStoryAccounts(brand.id)
  const planOnly = sends.length === 0
  const plans = planOnly
    ? []
    : PUBLISHERS.filter((k) => !sends.includes(k) && (brand.platforms ?? PUBLISHERS).includes(k))
  const publishing = planOnly
    ? PUBLISHERS.filter((k) => (brand.platforms ?? PUBLISHERS).includes(k))
    : PUBLISHERS.filter((k) => plans.includes(k) || links[k] !== 'off')
  const api = usePublishDraft({
    // A new post is a photo post until a video comes in or the person picks a format.
    format: post?.format ?? start?.format ?? 'carousel',
    hook: post?.hook ?? '',
    caption: post ? kept?.caption || captions[post.id] || post.hook : '',
    // A failed post is retried on the account it failed on; on the core it is planned again on
    // all of its own, not narrowed to that one. A new post starts on the accounts that really
    // post; a planned-only one (TikTok through Make) is offered, not ticked.
    selected: post
      ? remote
        ? channelsOf(post)
        : composeChannels(post)
      : planOnly
        ? undefined
        : sends.filter((k) => publishing.includes(k)),
    linked: publishing,
    connected: planOnly
      ? publishing
      : publishing.filter((k) => plans.includes(k) || links[k] === 'connected'),
    tiktok:
      keptDraft.privacy !== undefined && keptDraft.interactions && keptDraft.promo
        ? {
            privacy: keptDraft.privacy,
            interactions: keptDraft.interactions,
            promo: keptDraft.promo,
          }
        : tiktokDefault(brand.id),
  })
  // A new post starts on the accounts the brand's last new post went to, where those still post.
  // Read after the first paint: the server cannot see this browser's memory.
  React.useEffect(() => {
    if (post || planOnly) return
    // Only the accounts that post this format: a hidden account is never ticked.
    const usual = postersOf(sends, api.draft.format, stories).filter((k) =>
      (publishing as readonly ChannelKey[]).includes(k),
    )
    const last = lastAccounts(brand.id)?.filter((k) => usual.includes(k))
    if (last && last.length > 0) api.update({ selected: last })
    // Once, as a new post opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [reconnected, setReconnected] = React.useState(false)
  // A failed post's note: the page opens on it, wherever the scroll was left.
  const failNote = React.useRef<HTMLDivElement>(null)
  const failedNow = post?.stage === 'failed'
  React.useEffect(() => {
    const note = failNote.current
    if (!failedNow || !note) return
    const top = note.getBoundingClientRect().top
    if (top < 0 || top > window.innerHeight * 0.6) {
      note.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
    }
  }, [failedNow, post?.id])
  // The post as it opened: after a retry the live post is no longer failed, and a second send
  // (after "Edit post") must still keep the accounts it had reached.
  const [opened] = React.useState(post)
  const failedKey = post?.failedOn ?? 'ig'
  const failedName = NAME[failedKey]
  // On the core a post can fail on several accounts: the banner names each.
  const failedAll = post ? failedOn(post) : []
  // Each account's own reason, from its own job: one sentence when they failed alike.
  const failedWhy = post ? postReason(post) : null
  // A post live on one account cannot go back to drafts: the core keeps what went out.
  const partlyOut = post ? isPartlyOut(post) : false
  const moveToDrafts = useMoveToDrafts()
  const { draft, update, phase } = api

  // The media, and one line under the strip when the last add could not take everything. One
  // state, so the line always speaks of the list the strip shows.
  const [strip, setStrip] = React.useState<{ media: Shot[]; note: string | null }>(() => ({
    media: (post?.images ?? []).map((src, i) => {
      const shot = shotOf(src)
      const was = keptDraft.shots?.[i]
      if (!was) return shot
      // The part of the photo the tags sit on, as saved; a post saved before has none.
      const tagBox = was.frame && { tagBox: was.frame }
      // A cut photo opens on the whole photo, with the cut it has remembered for the next save.
      if (was.original && was.cut === src) {
        const part = was.cutAt ?? was.frame ?? (was.crop ? cutBox(was.crop) : null)
        if (part) knownCut(was.original, part, src)
        // The crop Facebook gets, as uploaded: the next save sends the same file, not a new one.
        if (was.crop && was.source) knownCut(was.original, cutBox(was.crop), was.source)
        return { ...shotOf(was.original), crop: was.crop, tags: was.tags, ...tagBox }
      }
      return { ...shot, crop: was.crop, tags: was.tags, ...tagBox }
    }),
    note: null,
  }))
  const media = strip.media
  const leftOut = strip.note
  // A failed post was due already: the fix is to send it now.
  const [when, setWhen] = React.useState<WhenChoice>(
    post?.stage === 'failed' && !remote ? 'now' : 'schedule',
  )
  // Where a new post starts, worked out once: the day and the time belong together.
  const [slot] = React.useState(() => nextSlot(brand.id, times))
  const [pastFail] = React.useState(() => {
    const day = post?.stage === 'failed' ? dayOf(weeks, post.id) : null
    return !!day && day < brandToday(brand.id)
  })
  const [date, setDate] = React.useState<string>(() => {
    const day = (post && dayOf(weeks, post.id)) || start?.day || slot.date
    // A failed post's day has gone: it opens on the next free slot, so Schedule works at once.
    if (pastFail) return slot.date
    // A Story from the New menu, with no day of its own, starts on the first day with no story
    // out, as a Story picked in the composer moves to one.
    if (post || start?.day || start?.format !== 'story') return day
    let free = day
    for (let i = 0; i < 60 && storyTaken(weeks, free); i++) free = addDays(free, 1)
    return free
  })
  const [time, setTime] = React.useState(() => {
    if (pastFail) return slot.time
    if (post?.slot.split(', ')[1]) return post.slot.split(', ')[1]!
    if (start?.time) return start.time
    // A day from the calendar with no hour: the brand's best time on it, or what is left of it.
    if (start?.day && start.day !== slot.date) return times?.best ?? '18:00'
    return slot.time
  })
  // A new post, once placed: a second send after "Edit post" moves it instead of placing another.
  const [madeId, setMadeId] = React.useState<string | null>(null)
  // The same id at once, for a save that follows another before the page draws again.
  const madeRef = React.useRef<string | null>(null)
  // The post's version on the server as this page last stored it, or as it opened; unknown
  // off the core. A background save is stored only over it.
  // The store keeps the version each save stored (`keep`), so a draft opened again starts on it.
  const versionRef = React.useRef<number | undefined>(post ? savedOf(post.id)?.version : undefined)
  // The new post was made on the server: a later failed save keeps it on the calendar.
  const madeOnServer = React.useRef(false)
  // The last refusal of a save to the server, as it came: a lost network or a rule.
  const lastRefusal = React.useRef<unknown>(null)
  // Whether the format was chosen: by the person, by the idea, or by the post as it opened.
  const [formatChosen, setFormatChosen] = React.useState(
    post !== undefined || start?.format !== undefined,
  )
  // A Story moved off a day that has one: where it came from, to go back if Story is left.
  const storyMove = React.useRef<{ from: string; to: string } | null>(null)
  /** The first day from `day` on with no story out, for a Story; any other format keeps the day. */
  const freeDay = (day: string, format: Format = draft.format) => {
    if (format !== 'story') return day
    const self = post?.id ?? madeId ?? undefined
    for (let i = 0; i < 60 && storyTaken(weeks, day, self); i++) day = addDays(day, 1)
    return day
  }
  /**
   * The person's format. A new post with no day of its own moves a Story off a day that has one,
   * and comes back when Story is left; a post with a day keeps it, and the blocker says why.
   */
  function pickFormat(format: Format) {
    // An existing post keeps its format: a save does not change it, so the page never offers to.
    if (post) return
    setFormatChosen(true)
    // An account that cannot take the format is not shown, so it is not kept ticked either.
    update({ format, selected: draft.selected.filter((k) => kindOn(format, k) !== null) })
    // What the last add left out was said for the format of then.
    setStrip((st) => (st.note ? { ...st, note: null } : st))
    const moved = storyMove.current
    if (format !== 'story') {
      if (moved && date === moved.to) setDate(moved.from)
      storyMove.current = null
      return
    }
    if (post || start?.day || moved) return
    const day = freeDay(date, 'story')
    if (day !== date) {
      storyMove.current = { from: date, to: day }
      setDate(day)
    }
  }
  /** The media as the person edits it: a crop, a tag, a removal. The line about an add goes. */
  const setMedia = (next: Shot[]) =>
    setStrip({ media: next.map(({ shown: _shown, ...m }) => m), note: null })
  // What Instagram shows of each photo (`feedFrames`): the tag editor, the preview and the files the
  // post sends all show that part. When it changes (a crop, a new first slide), the tags move with
  // the photo, and a tag left outside is taken off (`reframe`).
  const ratios = useRatios(media)
  const onIg = activeChannels(draft).some((c) => c.key === 'ig')
  const frames = feedFrames(media, ratios, draft.format, onIg)
  const reframed = reframe(media, frames)
  if (reframed) setStrip({ media: reframed, note: strip.note })
  const shown = media.map((m, i) => (frames[i] ? { ...m, shown: frames[i]! } : m))
  // Until a format is picked it follows the media: one video is a Reel, anything else a photo
  // post, so nobody has to fix it after. A chosen format stays whatever comes in.
  React.useEffect(() => {
    if (!formatChosen && media.length > 0) update({ format: formatOf(media) })
  }, [formatChosen, media, update])
  /**
   * Media added from the picker, a drop, an idea or Drive, in order. What the post holds
   * stays; the new ones come in as far as the format's limit allows, and a line says what was
   * left out. A chosen Reel takes the last video of the add and keeps its own against photos.
   */
  function addMedia(added: Shot[]) {
    setStrip(({ media: m }) => {
      if (formatChosen && draft.format === 'reel') {
        const video = added.filter((a) => isVideo(a.src)).at(-1)
        const out = added.length - (video ? 1 : 0)
        const what = video
          ? `${out} left out`
          : out === 1
            ? 'the photo was left out'
            : `${out} photos were left out`
        return {
          media: video ? [video] : m,
          note: out > 0 ? `A Reel takes one video: ${what}.` : null,
        }
      }
      const all = [...m, ...added]
      const format = formatChosen ? draft.format : formatOf(all)
      const max = MEDIA_MAX[format]
      const out = all.length - max
      return {
        media: all.slice(0, max),
        note:
          out > 0 ? `A ${FORMAT_LABEL[format].toLowerCase()} takes ${max}: ${out} left out.` : null,
      }
    })
  }
  // Files and picks come in as JPEG photos (`useJpegAdds`), each on a pending tile meanwhile.
  const {
    pending,
    unread,
    addFiles,
    addSrcs,
    remove: removePending,
  } = useJpegAdds(addMedia, brand.id)
  /** How many more the post takes, for the Drive picker: a file on its way in counts. */
  const room =
    formatChosen && draft.format === 'reel'
      ? // A Reel's one video can always be swapped for another.
        1
      : (formatChosen ? MEDIA_MAX[draft.format] : MEDIA_MAX.carousel) -
        media.length -
        pending.length
  // A post off the calendar's weeks is shown, not changed. A posted one has its own view below.
  const readOnly = Boolean(post && !dayOf(weeks, post.id))
  const [details, setDetails] = React.useState(
    () =>
      keptDraft.details ?? {
        comment: '',
        location: demoOf(VENUE, brand.id) ?? '',
        collab: [] as string[],
        aiLabel: false,
      },
  )
  const [labels, setLabels] = React.useState<string[]>(() => keptDraft.labels ?? [])
  const [extra, setExtra] = React.useState(
    () =>
      keptDraft.extra ?? {
        ytVisibility: 'Public',
        fbAudience: 'Everyone',
        liVisibility: 'Anyone',
        igShareToFeed: true,
        ttSound: tiktokDefault(brand.id)?.sound ?? ('own' as Sound),
      },
  )
  // The rest of the saved draft goes back into the model once, as it opens.
  React.useEffect(() => {
    if (keptDraft.overrides || keptDraft.youtubeTitle !== undefined) {
      update({
        overrides: keptDraft.overrides ?? {},
        youtubeTitle: keptDraft.youtubeTitle ?? null,
        madeForKids: keptDraft.madeForKids ?? false,
      })
    }
    // Once, as the composer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // One key per send: a repeat of it, a double press or a retry after an answer that never
  // arrived, returns its first answer, never a second send. The server keeps a key only once the
  // send is stored, so a refused send can be tried again under the same key.
  const sendKey = React.useRef('')
  /** The post this page saved last: the one a live send follows. */
  const [sentId, setSentId] = React.useState<string | null>(null)
  // Post now was pressed while something stopped it: the line under the buttons says what.
  const [nowAsked, setNowAsked] = React.useState(false)
  // A new post the server has stored: from then on a save moves it instead of making it.
  const created = React.useRef(false)
  // Sent and on the way back to the calendar: a second press in that moment sends nothing.
  const submitted = React.useRef(false)
  // The day and the time the post opened on: a save that keeps them is not a move.
  // Save keeps them; Reschedule shows once either changes.
  const [openedAt] = React.useState({ date, time })
  const moved = date !== openedAt.date || time !== openedAt.time
  // On a phone each card opens in a sheet from its row; one sheet at a time.
  const [sheet, setSheet] = React.useState<SheetKey | null>(null)
  const closeSheet = () => setSheet(null)
  // One caption for every account, until the person asks in More options for one per account.
  const [perAccountAsked, setPerAccountAsked] = React.useState(false)
  // Save draft was pressed on a post with nothing in it: the reason shows at the button.
  const [emptyNote, setEmptyNote] = React.useState(false)
  // A save or a send on its way to the server.
  const [waiting, setWaiting] = React.useState<'send' | 'save' | null>(null)

  const active = activeChannels(draft)
  const story = draft.format === 'story'
  // The accounts the post really goes out on, as it opened and as it is now. A scheduled post
  // whose set changed must be sent again: a PATCH drops a removed account's job, but only a send
  // makes one for an added account.
  const [openedOn] = React.useState(() => activeChannels(api.draft).map((c) => c.key))
  const sendsTo = (keys: readonly string[]) =>
    keys
      .filter((k) => (sends as readonly string[]).includes(k))
      .sort()
      .join(' ')
  const accountsChanged = sendsTo(active.map((c) => c.key)) !== sendsTo(openedOn)
  // A scheduled post is sent again when its day, its time or its accounts changed.
  const resend = moved || accountsChanged
  // The accounts that really post this: set up for posting, and for a Story, linked through our
  // own Meta app (Make posts no Story).
  const goes = (key: string) =>
    (sends as readonly string[]).includes(key) &&
    (draft.format !== 'story' || (stories as readonly string[]).includes(key))
  // Planned, not sent: nothing ticked goes, and the planned-only accounts (TikTok) never go.
  const planned = planOnly || (remote && active.every((c) => !goes(c.key)))
  // Planned only on the platforms the composer offers: a post's others (YouTube, LinkedIn) are
  // kept on every save, here and on the calendar, not dropped. One the brand no longer uses goes:
  // the core refuses a save that names it.
  const others = remote
    ? (opened?.channels ?? []).filter(
        (k) =>
          !(PUBLISHERS as readonly string[]).includes(k) && (brand.platforms ?? [k]).includes(k),
      )
    : []
  const targetId = post?.id ?? madeId
  /** What stops a send now or at the slot: the day rules apply to a schedule only. */
  const blockersFor = (choice: WhenChoice) => {
    const storyDay = choice === 'now' ? todayDate() : date
    return [
      ...(readOnly ? ['Not on the calendar: it can be viewed, not changed.'] : []),
      // On the core a failed account is retried as it is: the job's error says what to fix.
      ...(post?.stage === 'failed' && !reconnected && !planOnly && !remote
        ? [`Reconnect ${failedName} first.`]
        : []),
      // 6. A planned post needs a platform: the core refuses a scheduled post with none.
      ...(planOnly && active.length === 0 ? ['Pick an account.'] : []),
      ...(pending.length > 0 ? ['Wait for the photo to get ready.'] : []),
      ...(media.length === 0 && pending.length === 0 ? ['Add a photo or video.'] : []),
      ...(media.length > MEDIA_MAX[draft.format]
        ? [`A ${draft.format} takes ${MEDIA_MAX[draft.format]}: remove the extra media.`]
        : []),
      ...(draft.format === 'story' && storyTaken(weeks, storyDay, targetId ?? undefined)
        ? ['A story is already on that day: pick another.']
        : []),
      ...blockers(draft, { tiktokDraft: remote }),
      ...(choice === 'schedule' && !date ? ['Pick a day.'] : []),
      // A draft can sit on a day that has since passed: a schedule needs a day ahead.
      ...(choice === 'schedule' && date && date < brandToday(brand.id)
        ? ['Pick a day ahead.']
        : []),
      // Later today is fine; a time already gone would go out at once.
      ...(choice === 'schedule' && tooSoon(brand.id, date, time) ? ['Pick a time ahead.'] : []),
      // What Make's Instagram and Facebook modules cannot post, before the server says so at its time.
      ...(remote && !planned
        ? makeBlockers(
            draft.format,
            active.map((c) => c.key).filter(goes),
            media.map((m) => ({ src: m.src, video: isVideo(m.src) })),
          )
        : []),
    ]
  }
  const blocked = blockersFor(when)
  // Post now is checked by its own rules, so a past day never stops it.
  const blockedNow = blockersFor('now')
  // Nothing can go out: a read-only post, or a blocker (a draft may still be saved unfinished).
  const stuck = readOnly || blocked.length > 0
  const stuckNow = readOnly || blockedNow.length > 0
  // A retry names its accounts by their logos, so the button shows exactly where it goes again.
  // Before the reconnect, the account that failed is not ticked yet: the button names it anyway.
  const retryOn = active.length > 0 ? active.map((c) => c.key) : reconnected ? [] : [failedKey]
  const retry = retryOn.length > 0 && when === 'now' && post?.stage === 'failed'
  const label = retry
    ? 'Retry on'
    : active.length === 0
      ? // On the core no account can be picked yet: nothing to ask for.
        remote && draft.linked.length === 0
        ? 'No platform listed'
        : 'Pick an account'
      : when === 'now'
        ? 'Post now'
        : // On the edit page "Schedule" would mean a fourth thing: a scheduled post is moved
          // (Reschedule), or sent again where its accounts changed (Save and send).
          post?.stage === 'scheduled'
          ? moved
            ? 'Reschedule'
            : 'Save and send'
          : 'Schedule'
  // A send names its accounts by their logos, so the button shows exactly where the post goes.
  const logos = retry ? retryOn : active.map((c) => c.key)

  /** The words a new post is known by on the calendar. */
  const newHook = () =>
    (draft.format !== 'story' && draft.caption.split(/[.!?\n]/)[0]?.trim()) ||
    (draft.format === 'story' ? 'New story' : 'New post')

  /**
   * The server's side of a save or a send, in order: the post is made or moved, everything the
   * composer holds is kept with it, then it is sent. The stage then comes from the send's jobs,
   * never from a hand mark, so "Post now" is posted once each account says so.
   */
  function toServer(id: string, isNew: boolean, send: Send, quiet = false) {
    // Resolves to the server's refusal in words, or null once everything is stored.
    const b = brand.id
    // A Story has no caption, and its box is hidden: words typed before are not sent. An existing
    // post keeps its own format whatever the switch shows, so its caption stays.
    const isStory = (post?.format ?? draft.format) === 'story'
    const day = date
    const content = {
      // Only a post that is a Story: an existing post's format is not saved by a switch.
      caption: isStory ? '' : draft.caption,
      channels: [
        ...(retry ? retryOn : active.map((c) => c.key)),
        // Planned only on the platforms the composer offers: a post's others (YouTube, LinkedIn)
        // are kept, not dropped by a save.
        ...others,
      ] as string[],
      // A photo's `source` is the file Facebook takes instead (pack 1.20.0), named on the way out.
      media: media.map((m) => mediaItem(m.src)) as Array<
        ReturnType<typeof mediaItem> & { source?: string }
      >,
      draft: {
        overrides: isStory ? {} : draft.overrides,
        youtubeTitle: draft.youtubeTitle,
        madeForKids: draft.madeForKids,
        privacy: draft.privacy,
        interactions: draft.interactions,
        promo: draft.promo,
        details,
        labels,
        extra,
        shots: media.map((m, i) => {
          const frame = m.tagBox ?? frames[i]?.box
          return { crop: m.crop, tags: m.tags, ...(frame && { frame }) } as Shots[number]
        }),
      },
    }
    // The brand's posts link the people they name: the roster loads again once the post is saved.
    // A background save (`quiet`) keeps a refusal off the message line.
    // Its refusal is kept as it came (`lastRefusal`): a lost network is tried again, a rule's is not.
    const store = (job: () => Promise<unknown>) =>
      sent(
        b,
        () =>
          job().catch((err: unknown) => {
            lastRefusal.current = err
            throw err
          }),
        { quiet },
      )
    /** The post's version from a stored change's answer; unknown when the answer names none. */
    const versionFrom = (answer: unknown) => {
      const v = (answer as { version?: unknown } | null)?.version
      versionRef.current = typeof v === 'number' ? v : undefined
    }
    // A background save is stored only over the version it started from (`post.current_version`).
    const patch = () =>
      request('PATCH', `/brands/${b}/posts/${id}`, {
        ...content,
        ...(quiet && versionRef.current !== undefined && { ifVersion: versionRef.current }),
      }).then(versionFrom)
    const saved = store(async () => {
      // The frames as they are now: a photo not measured yet is measured first, so the cut that
      // goes out and the part its tags sit on are one (`reframe`). One that cannot load goes as it
      // was, cropped or whole.
      const measured = { ...ratios }
      // Only where a frame can be: a feed post that Instagram gets.
      const framing = onIg && draft.format === 'carousel'
      await Promise.all(
        media.map(async (m) => {
          if (!framing || isVideo(m.src) || m.crop || measured[m.src] !== undefined) return
          // A photo that hangs is not waited for past SAVE_WAIT_MS: it goes as it was.
          const r = await Promise.race([
            ratioOf(m.src),
            new Promise<null>((done) => window.setTimeout(() => done(null), SAVE_WAIT_MS)),
          ])
          if (r !== null) measured[m.src] = r
        }),
      )
      const framesNow = feedFrames(media, measured, draft.format, onIg)
      const out = reframe(media, framesNow) ?? media
      // A photo goes out as the preview shows it: the part Instagram shows (or its crop), cut and
      // uploaded once; a photo shown whole goes as it is.
      const parts = out.map((m, i) =>
        isVideo(m.src) ? WHOLE : (framesNow[i]?.box ?? (m.crop ? cutBox(m.crop) : WHOLE)),
      )
      const files = await Promise.all(
        out.map((m, i) =>
          isVideo(m.src) || sameBox(parts[i]!, WHOLE) ? m.src : cutPhoto(b, m.src, parts[i]!),
        ),
      )
      // A save that asks no new yes of a send that waits (one too close to its time keeps the old
      // send) leaves each file it does not change as it was saved, with or without its source: a
      // source added now would change Facebook's payload, and void its yes, with no new yes asked.
      // A post saved before 2.75.1 gains its source at its next save that asks a new yes. A file
      // saved with a source names it again as the crop now gives it: the same crop gives the same
      // source (its cut is known again on load), and a changed crop its own one, even when
      // Instagram's cut of both is the same file.
      const keepsYes = send === null && (post?.waiting?.length ?? 0) > 0
      // Facebook shows a photo of any shape whole: a photo the post cut by itself to Instagram's
      // part also names the file it was cut from (`source`), the whole photo or the person's own
      // crop, which Facebook's sender takes. Nothing more is uploaded when no such cut was made.
      const sources = await Promise.all(
        out.map((m, i) => {
          if (keepsYes && post?.images.includes(files[i]!) && !kept?.sources?.[files[i]!])
            return undefined
          const shown = framesNow[i]
          if (isVideo(m.src) || !shown) return undefined
          const own = m.crop ? cutBox(m.crop) : WHOLE
          if (sameBox(own, shown.box)) return undefined
          return sameBox(own, WHOLE) ? m.src : cutPhoto(b, m.src, own)
        }),
      )
      content.media = files.map((src, i) => ({
        ...mediaItem(src),
        ...(sources[i] && { source: sources[i] }),
      }))
      content.draft.shots = out.map((m, i) => {
        // The part the tags sit on stays with the post, also while Instagram is off.
        const frame = m.tagBox ?? framesNow[i]?.box
        return {
          crop: m.crop,
          tags: m.tags,
          ...(frame && { frame }),
          // The part the cut was made of, which can differ from the tags' part: on load, the same
          // part is known to give the same cut, so a save with no change uploads nothing new.
          ...(files[i] !== m.src && { original: m.src, cut: files[i], cutAt: parts[i] }),
          ...(sources[i] && sources[i] !== m.src && { source: sources[i] }),
        }
      })
      if (isNew) {
        versionFrom(
          await request('POST', `/brands/${b}/posts`, {
            id,
            format: draft.format,
            hook: newHook(),
            ...(send !== 'now' && { day, time }),
          }),
        )
        madeOnServer.current = true
      } else if (send === 'slot' || (send !== 'now' && moved)) {
        // A plain save that keeps the day and the time is a PATCH alone, not a move.
        versionFrom(await request('POST', `/brands/${b}/posts/${id}/move`, { day, time }))
      }
      try {
        await patch()
      } catch (err) {
        if (!refusesSource(err)) throw err
        // The core's live pack predates `source` (pack 1.20.0): saved as before it, Facebook then
        // gets Instagram's cut. The refusal changed nothing, so the save goes again once.
        content.media = content.media.map(({ source: _source, ...item }) => item)
        await patch()
      }
      // The store keeps what was stored, with its version, until the brand loads again: a quiet
      // save loads nothing, and the post opened again must start where this save left it.
      // Each file that names a source, by its src as the calendar reads it (`calendarOf`).
      const named = content.media.flatMap((m) =>
        typeof m.source === 'string' ? [[srcOf(m), m.source] as const] : [],
      )
      keep(id, {
        caption: content.caption,
        draft: content.draft,
        ...(named.length > 0 && { sources: Object.fromEntries(named) }),
        ...(versionRef.current !== undefined && { version: versionRef.current }),
      })
      if (send === 'again') {
        // A saved change to a scheduled post: its waiting sends again, at their slot, with a new
        // yes. The others are left as they are.
        const waits: string[] = post?.waiting ?? []
        const again = content.channels.filter((c) => waits.includes(c))
        if (again.length > 0) {
          await request(
            'POST',
            `/brands/${b}/posts/${id}/send`,
            { when: 'slot', channels: again },
            { 'idempotency-key': sendKey.current },
          )
        }
        return
      }
      // Only the accounts the server posts to are sent; the planned-only ones stay on the post.
      const sending = planned ? [] : content.channels.filter(goes)
      if (send && sending.length === 0) {
        // Planned, not sent: the post is scheduled on the calendar and no job will publish it.
        await request('POST', `/brands/${b}/posts/${id}/mark`, { stage: 'scheduled' })
      } else if (send) {
        await request(
          'POST',
          `/brands/${b}/posts/${id}/send`,
          { when: send, channels: sending },
          { 'idempotency-key': sendKey.current },
        )
      }
    })
    void saved.then((refused) => {
      if (remote && !refused && !quiet) void loadRoster()
    })
    return saved
  }

  // The post as the calendar has it now. A refused first save reloads the brand without it, so
  // the next press makes it again, under the same id.
  const live = targetId && byId(targetId) ? targetId : null

  /** The post on the calendar: moved and restaged if it exists, placed if it is new. */
  function toCalendar(stage: Stage, choice: WhenChoice = when): string | null {
    const day = choice === 'now' ? todayDate() : date
    // On the core the calendar holds exactly what the save sends.
    const channels = remote
      ? [...active.map((c) => c.key), ...others]
      : sentChannels(
          opened,
          active.map((c) => c.key),
        )
    // A new post an auto-save placed a moment ago, before the page drew it.
    const made = madeId ?? madeRef.current
    const here = live ?? (made && byId(made) ? made : null)
    if (here) {
      reschedule(here, day, time)
      setStage(here, stage)
      setChannels(here, channels)
      return here
    }
    const hook = newHook()
    const id = planPost(
      {
        format: draft.format,
        hook,
        image: media[0]?.src,
        channels,
        ...(made && { postId: made }),
      },
      day,
      time,
      stage,
    )
    madeRef.current = id
    setMadeId(id)
    return id
  }

  /**
   * On the API, a save or a send waits for the server: only a stored change moves on. A refusal
   * keeps the composer open with everything in it, and the app's message line says why.
   */
  async function stored(stage: Stage, send: Send): Promise<boolean> {
    // From what the server stored, not from the calendar, which a reload may not have reached yet.
    // A create sent again is safe: the server returns the post its id already names.
    const isNew = !post && !created.current
    const id = quietly(() => toCalendar(stage, send === 'now' ? 'now' : when))
    if (!id) return false
    setSentId(id)
    setWaiting(send ? 'send' : 'save')
    const refused = await toServer(id, isNew, send)
    setWaiting(null)
    if (refused !== null) return false
    created.current = true
    if (send) {
      sendKey.current = ''
      // The calendar learns the post's jobs from the server: the next Save reads what waits.
      void loadBrand(brand.id).catch(() => undefined)
    }
    return true
  }

  async function primary(choice: WhenChoice = when) {
    if ((choice === 'now' ? stuckNow : stuck) || waiting || submitted.current) return
    // The clock moved on since the page last drew: check the time again before it goes out.
    if (choice === 'schedule' && tooSoon(brand.id, date, time)) return tick()
    const how = choice === 'now' ? 'now' : 'slot'
    update({ when: how })
    if (remote) {
      sendKey.current ||= newId()
      // On the core a post sent now is Scheduled until its accounts answer: the page follows them.
      if (!(await stored('scheduled', how))) return
    } else {
      toCalendar(choice === 'now' ? 'posted' : 'scheduled', choice)
    }
    remember()
    savedNow()
    // Scheduled: back to the calendar, where the post now sits, with a word on when. The demo's
    // "Post now" and a new planned-only post keep the Outcomes page: the sends, or the note
    // that nothing is sent. A scheduled post moved goes back to the calendar either way.
    if (how === 'slot' && (!planned || post?.stage === 'scheduled')) {
      submitted.current = true
      const word = post?.stage !== 'scheduled' ? 'Scheduled for' : moved ? 'Moved to' : 'Saved for'
      report(`${word} ${dayLabel(date)}, ${time}`)
      router.push('/')
      return
    }
    // On the core only the accounts that post get a job: the others are planned only.
    api.send(how, remote ? (retry ? retryOn : active.map((c) => c.key)).filter(goes) : undefined)
  }

  // A post already past draft keeps its stage when saved: saving a caption must not unschedule it.
  const keeps = post !== undefined && post.stage !== 'draft'
  // A scheduled post has one save action: Save (a PATCH alone) while its day, time and accounts
  // are as they were; Reschedule or Save and send, which send it again, once one changed.
  const oneAction = post?.stage === 'scheduled' && when === 'schedule'

  // A scheduled post with no platform cannot be kept scheduled: the core refuses it.
  const unsaveable = readOnly || (remote && post?.stage === 'scheduled' && active.length === 0)

  // A new post with no media and no caption has nothing to keep.
  // A Story may be kept as a draft with nothing in it (it is scheduled only with media).
  const empty =
    !post && !story && media.length === 0 && pending.length === 0 && draft.caption.trim() === ''
  // A photo still on its way in would be lost by a save: Save waits for it, as the send does.
  const loading = pending.length > 0

  /** The accounts a new post went to, for the next one. A Story's (Instagram only) are not. */
  function remember() {
    if (post || story) return
    saveLastAccounts(
      brand.id,
      active.map((c) => c.key),
    )
  }

  /** Saves and goes back to the calendar, with a line that says where the post sits. */
  async function saveDraft() {
    if (empty) return setEmptyNote(true)
    if (unsaveable || loading || waiting || submitted.current) return
    if (remote) {
      // A person's yes covers exactly what a job sends, so a scheduled post's change goes with a
      // new yes: its jobs are sent again at their slot. Without it the job is refused at its time.
      // One too close to its time keeps the old send (a PATCH alone), as before.
      // Only the sends that wait are sent again: a post marked scheduled by hand has none and
      // stays planned, and no waiting job is ever dropped by a save.
      const again =
        post?.stage === 'scheduled' &&
        (post.waiting?.length ?? 0) > 0 &&
        !tooSoon(brand.id, date, time)
      if (again) sendKey.current ||= newId()
      if (!(await stored(keeps ? post.stage : 'draft', again ? 'again' : null))) return
    } else {
      const id = toCalendar(keeps ? post.stage : 'draft')
      if (id) keepInDemo(id)
    }
    remember()
    savedNow()
    submitted.current = true
    report(`${keeps ? 'Saved for' : 'Draft saved for'} ${dayLabel(date)}, ${time}`)
    router.push('/')
  }

  /**
   * A scheduled or failed post back to a draft: its waiting sends are cancelled. The calendar
   * changes, and the line says so, only once the server has it; then the page goes back to the
   * calendar. A refusal shows its own line and keeps the page.
   */
  async function unschedule() {
    if (!post || post.stage === 'posted' || post.stage === 'draft' || waiting) return
    setWaiting('save')
    const moved = await moveToDrafts(post.id)
    setWaiting(null)
    if (!moved) return
    submitted.current = true
    clearUnsaved(brand.id, copyKey(post.id))
    // Back to the calendar, as Schedule, Reschedule and Save draft go. No Undo: scheduling it
    // again is a new send, which the post page's Schedule makes on purpose.
    report(post.stage === 'failed' ? 'Moved to drafts' : 'Unscheduled: it is a draft now')
    router.push('/')
  }

  /**
   * The post leaves the calendar once the server has deleted it. One planned from an idea gives
   * its day back to the idea (the core does the same). A refusal keeps the page as it was.
   */
  async function remove() {
    if (!post || post.stage === 'posted' || waiting || submitted.current) return
    const b = brand.id
    setWaiting('save')
    const refused = await sent(b, () => request('DELETE', `/brands/${b}/posts/${post.id}`))
    if (remote && !refused) void loadRoster()
    setWaiting(null)
    if (refused !== null) return
    submitted.current = true
    clearUnsaved(brand.id, copyKey(post.id))
    clearUnsavedMade(brand.id, post.id)
    // Gone on purpose: the page goes back to the calendar, not to "not in the demo".
    leaving.add(post.id)
    router.push('/')
    quietly(() => {
      if (fromCard) {
        const src = fromCard.source
        const why =
          src.kind === 'moment' ? src.title : src.kind === 'insight' ? src.line : 'Team idea'
        unplanPost(post.id, { format: fromCard.format, hook: fromCard.hook, why })
        editIdea(brand.id, fromCard.id, { postId: undefined })
      } else {
        unplanPost(post.id)
      }
    })
    report(fromCard ? 'Deleted: the idea is back on its day' : 'Deleted')
  }

  // Auto-save. A new post or a draft saves itself as a draft: 2 s after the last change, when the
  // tab is hidden or closed, when the network comes back, and when the person leaves the page by
  // any way in the app. A scheduled, failed or posted post never changes unasked: its edits stay
  // in this browser's copy (`unsaved.ts`) until the person saves them.
  const work: Work = {
    format: draft.format,
    caption: draft.caption,
    selected: draft.selected,
    overrides: draft.overrides,
    youtubeTitle: draft.youtubeTitle,
    madeForKids: draft.madeForKids,
    privacy: draft.privacy,
    interactions: draft.interactions,
    promo: draft.promo,
    media: media.map((m) => ({ src: m.src, crop: m.crop, tags: m.tags })),
    details,
    labels,
    extra,
    date,
    time,
  }
  const sig = JSON.stringify(work)
  const sigRef = React.useRef(sig)
  // Which copy this page keeps: the post's own, or a new post's with the format and day it began on.
  const copy = copyKey(post?.id, start)
  // Nothing to keep: no media ready and no caption. A photo still converting is not waited for.
  const blank = media.length === 0 && draft.caption.trim() === ''
  const autoSaves = !readOnly && (!post || post.stage === 'draft')
  // `base` is the work as the page opened (once its own restores settled; '' after a restore from
  // this browser's copy, which is unsaved by definition); `saved` the work as last stored.
  // `stopped`: the server refused a save for a reason a retry does not change.
  const auto = React.useRef<{
    base: string | null
    saved: string | null
    busy: Promise<AutoResult> | null
    stopped: boolean
  }>({ base: null, saved: null, busy: null, stopped: false })
  const changed = (s: string) => {
    const last = auto.current.saved ?? auto.current.base
    return last !== null && s !== last
  }

  /** The work is stored: nothing more to save, and the browser's copy goes. */
  function savedNow() {
    auto.current.saved = sig
    clearUnsaved(brand.id, copy)
  }

  /** The demo has no server: the store keeps the caption and the rest of the draft. */
  function keepInDemo(id: string) {
    if (remote) return
    keep(id, {
      caption: draft.caption,
      draft: {
        overrides: draft.overrides,
        youtubeTitle: draft.youtubeTitle,
        madeForKids: draft.madeForKids,
        privacy: draft.privacy,
        interactions: draft.interactions,
        promo: draft.promo,
        details,
        labels,
        extra,
      },
    })
  }

  /**
   * A refused background save. A lost network, a server that is down or a session that lapsed is
   * tried again on the next change. A post changed elsewhere, or a rule the post breaks, stops the
   * auto-save for this page, with one line.
   */
  function refusedNow(err: unknown, id: string) {
    const retry =
      !(err instanceof RemoteError) || err.status >= 500 || [401, 408, 429].includes(err.status)
    if (retry) return
    auto.current.stopped = true
    if (err.code === 'STALE') {
      clearUnsaved(brand.id, copy)
      void loadBrand(brand.id).catch(() => undefined)
      report('This post changed elsewhere. Your edits were not saved.')
    } else if (err.code === 'NOT_FOUND') {
      // Deleted elsewhere: it leaves this calendar, and its copy goes with it.
      forget(id)
      clearUnsaved(brand.id, copy)
      report(sentence(err))
    } else {
      report(sentence(err))
    }
  }

  /**
   * Saves the work as a draft, with no word on screen: the first save of a new post makes one
   * draft, each later one updates it. A lost network says nothing; the next change, or the network
   * coming back, tries again.
   */
  async function autoSave(): Promise<AutoResult> {
    const a = auto.current
    // One save at a time: the next one starts from the newest page.
    if (a.busy) {
      await a.busy
      return autoSaveRef.current()
    }
    if (!autoSaves || a.stopped || blank || submitted.current) return 'skipped'
    if (phase !== 'compose' || waiting || !changed(sig)) return 'skipped'
    // A post this page made that is no longer a draft (scheduled elsewhere) is never made one again.
    const target = post?.id ?? madeId ?? madeRef.current
    const now = target ? byId(target) : undefined
    if (now && now.stage !== 'draft') return 'skipped'
    const s = sig
    const run = (async (): Promise<AutoResult> => {
      try {
        if (remote) {
          const isNew = !post && !created.current
          const id = quietly(() => toCalendar('draft'))
          if (!id) return 'failed'
          lastRefusal.current = null
          if ((await toServer(id, isNew, null, true)) !== null) {
            // A new post the server never made leaves the calendar; the next save makes it under
            // the same id (`madeRef`).
            if (isNew && !madeOnServer.current) forget(id)
            refusedNow(lastRefusal.current, id)
            return 'failed'
          }
          created.current = true
        } else {
          const id = toCalendar('draft')
          if (!id) return 'failed'
          keepInDemo(id)
        }
      } catch {
        return 'failed'
      }
      a.saved = s
      // A change made while the save was on its way keeps its copy.
      if (sigRef.current === s) clearUnsaved(brand.id, copy)
      return 'saved'
    })()
    a.busy = run
    try {
      return await run
    } finally {
      a.busy = null
    }
  }
  const autoSaveRef = React.useRef(autoSave)
  // What a save on leave says, from the page as it was last drawn.
  const leaveRef = React.useRef({ pending: 0, compose: true })
  React.useEffect(() => {
    autoSaveRef.current = autoSave
    sigRef.current = sig
    leaveRef.current = {
      pending: pending.length,
      compose: phase === 'compose' && !submitted.current,
    }
  })

  // As the page opens, after its own restores: this browser's copy of unsaved work comes back, and
  // the work as it then stands is what a change is measured against. A copy of a post that moved on
  // since (another version on the server) is dropped. A copy is claimed as it comes back: it leaves
  // the browser's storage, and this page writes it again at its next change.
  React.useEffect(() => {
    const a = auto.current
    const t = window.setTimeout(() => {
      if (a.base !== null) return
      a.base = sigRef.current
      const kept = readOnly || post?.stage === 'posted' ? null : readUnsaved(brand.id, copy)
      const w = kept?.work
      if (!kept || !w) return
      const server = post
        ? savedOf(post.id)?.version
        : kept.made
          ? savedOf(kept.made)?.version
          : undefined
      // Dropped only when the server is known to hold a newer version, or there is nothing in it.
      const moved = kept.version !== undefined && server !== undefined && server > kept.version
      if (moved || (w.media.length === 0 && w.caption.trim() === '')) {
        clearUnsaved(brand.id, copy)
        return
      }
      // Claimed: this page writes it again at its next change.
      clearUnsaved(brand.id, copy)
      if (post && kept.version !== undefined) {
        versionRef.current = Math.max(kept.version, server ?? kept.version)
      }
      a.base = ''
      // The post a new post's copy made, only while it is still a draft; else the words alone.
      if (!post && kept.made && byId(kept.made)?.stage === 'draft') {
        madeRef.current = kept.made
        setMadeId(kept.made)
        // A draft on the server already: the next save edits it, and a failed one keeps it.
        madeOnServer.current = true
        created.current = true
        versionRef.current =
          kept.version !== undefined ? Math.max(kept.version, server ?? 0) : server
      }
      // An existing post, or a New post started as a format, keeps its own format.
      if (!post && !start?.format) setFormatChosen(true)
      update({
        ...(!post && !start?.format && { format: w.format }),
        caption: w.caption,
        selected: w.selected,
        overrides: w.overrides,
        youtubeTitle: w.youtubeTitle,
        madeForKids: w.madeForKids,
        privacy: w.privacy,
        interactions: w.interactions,
        promo: w.promo,
      })
      setStrip({
        media: w.media.map((m) => ({ ...shotOf(m.src), crop: m.crop, tags: m.tags })),
        note: null,
      })
      setDetails(w.details as typeof details)
      setLabels(w.labels)
      setExtra(w.extra as typeof extra)
      // A new post opened from a day on the calendar keeps that day.
      if (!start?.day) {
        setDate(w.date)
        setTime(w.time)
      }
      report('Restored your unsaved changes')
    }, 0)
    return () => window.clearTimeout(t)
    // Once, as the composer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Each change: the browser keeps a copy at once, and the server gets it 2 s after the last one.
  React.useEffect(() => {
    if (auto.current.base === null || readOnly || post?.stage === 'posted') return
    if (blank || !changed(sig)) clearUnsaved(brand.id, copy)
    else
      writeUnsaved(brand.id, copy, {
        at: Date.now(),
        made: madeRef.current ?? undefined,
        version: versionRef.current,
        work,
      })
    // The copy follows the work alone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  React.useEffect(() => {
    if (!autoSaves) return
    const t = window.setTimeout(() => void autoSaveRef.current(), AUTO_SAVE_MS)
    return () => window.clearTimeout(t)
  }, [sig, autoSaves])

  // A hidden tab (another app, a phone that sleeps), a closed tab, the network back: save now.
  React.useEffect(() => {
    const now = () => void autoSaveRef.current()
    const hidden = () => {
      if (document.visibilityState === 'hidden') now()
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', now)
    window.addEventListener('online', now)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', now)
      window.removeEventListener('online', now)
    }
  }, [])

  // Leaving the page by any way in the app (a link, Back, another brand) saves the work, with one
  // quiet line once it is stored. A photo still getting ready is dropped as the page goes: the
  // line says so. A save that still fails says so once.
  React.useEffect(
    () => () => {
      const was = leaveRef.current
      const lost = was.pending > 0 && was.compose
      const brandId = brand.id
      const photo = 'A photo was still getting ready and was not saved.'
      void autoSaveRef.current().then((r) => {
        if (r === 'saved') report(lost ? `Draft saved. ${photo}` : 'Draft saved')
        else if (r === 'failed') {
          const kept = readUnsaved(brandId, copy)
            ? 'Not saved yet: your changes are kept in this browser.'
            : 'Draft not saved.'
          report(lost ? `${kept} ${photo}` : kept)
        } else if (lost) report(photo)
      })
    },
    // Once, as the composer closes: the brand and the post are the page's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  // A post sent now on the core: the page follows its jobs until each account answers. The brand
  // reloads every 4 s while one is still sending, for at most 5 minutes (Meta may take 2½).
  const followed = remote && phase === 'publishing' && sentId ? byId(sentId) : null
  // Reads made since the send: the post in memory still has its state from before it (a failed
  // job sent again reads failed until the server is asked).
  const [reads, setReads] = React.useState(0)
  // Past the 5 minutes: the page stops reading and says the calendar will show the answer.
  const [slow, setSlow] = React.useState(false)
  React.useEffect(() => {
    if (!remote || phase !== 'publishing') return
    const until = Date.now() + 5 * 60_000
    const t = setInterval(() => {
      if (Date.now() > until) {
        setSlow(true)
        return clearInterval(t)
      }
      void loadBrand(brand.id).then(
        () => setReads((n) => n + 1),
        () => undefined,
      )
    }, 4_000)
    return () => clearInterval(t)
  }, [phase, brand.id])
  React.useEffect(() => {
    if (reads === 0 || !followed?.sends) return
    const next: Partial<Record<ChannelKey, Outcome>> = {}
    for (const [k, job] of Object.entries(followed.sends) as [
      ChannelKey,
      { status: string; error?: string },
    ][]) {
      if (!(k in api.outcomes)) continue
      next[k] =
        job.status === 'live'
          ? { state: 'live' }
          : job.status === 'failed'
            ? { state: 'failed', reason: job.error ?? 'It did not go out.' }
            : { state: 'sending' }
    }
    api.follow(next)
    // Each new read of the post; the outcomes it starts from are the page's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followed, reads])
  // A posted post's collaborators, with where each Instagram invite stands, read from Instagram.
  const invites = useInvites(
    brand.id,
    remote && post?.stage === 'posted' && (keptDraft.details?.collab ?? []).length > 0
      ? post.id
      : null,
  )
  if (phase !== 'compose') {
    return (
      <Outcomes
        api={api}
        media={media}
        people={{ collabs: details.collab, tags: media[0]?.tags ?? [] }}
        slot={`${dayLabel(date)}, ${time}`}
        planned={planned}
        plannedOn={[
          ...plans,
          // On the core, an account that cannot post this (a Story where only some can) is planned.
          ...(remote
            ? active
                .map((c) => c.key)
                .filter((k) => !goes(k) && !(plans as readonly string[]).includes(k))
            : []),
        ]}
        slow={slow}
        onBack={() => router.push('/')}
      />
    )
  }

  /** What stops the post, each on its own line; the phone has room for the first alone. */
  // What the button shown waits for: a plain Save waits only for an account; a send for all.
  const reasons = [
    ...(emptyNote && empty ? ['Nothing to save yet: add a photo or a caption.'] : []),
    // Post now was pressed and something stops it: its own first reason, above the others.
    ...(nowAsked && blockedNow[0] && !blocked.includes(blockedNow[0]) ? [blockedNow[0]] : []),
    ...(oneAction && !resend
      ? [
          ...(unsaveable && !readOnly ? ['Pick an account.'] : []),
          ...(loading ? ['Wait for the photo to get ready.'] : []),
        ]
      : blocked),
  ]
  const hint = (all: boolean) =>
    reasons.slice(0, all ? undefined : 1).map((b) => (
      <span key={b} className="flex min-w-0 items-center gap-1.5">
        <span className="size-1.5 shrink-0 rounded-full bg-ink" />
        <span className="min-w-0 truncate">{b}</span>
      </span>
    ))
  /** The send button: what it does and where, never what stops it. */
  const send = (
    <button
      type="button"
      aria-disabled={stuck}
      aria-label={logos.length > 0 ? `${label} ${namesOf(logos)}` : undefined}
      aria-busy={waiting === 'send'}
      onClick={() => void primary()}
      className={`flex h-10 min-w-0 shrink-0 items-center justify-center gap-2 rounded-full px-5 text-[14px] font-medium transition-[background-color,box-shadow] max-md:h-12 max-md:flex-1 max-md:text-[14px] ${stuck ? 'cursor-not-allowed bg-surface text-ink-4' : 'bb-press bg-ink text-page hover:shadow-lift'}`}
    >
      {waiting === 'send' ? (
        'Sending…'
      ) : (
        <>
          {label}
          {logos.length > 0 && (
            <span className="flex items-center gap-1.5">
              {logos.map((k) => (
                <PlatformLogo key={k} platform={k} size={13} />
              ))}
            </span>
          )}
        </>
      )}
    </button>
  )
  // A post that became planned only (its last account that posts unticked) cannot go now.
  if (remote && planned && when === 'now') setWhen('schedule')
  // A post can also go out at once, but not where nothing would be sent: a planned-only post, or
  // one that cannot change. A quiet button beside the main one: it sends at once.
  const canNow = !(remote && planned) && !readOnly
  const nowButton = canNow && when === 'schedule' && (
    <button
      type="button"
      aria-disabled={stuckNow}
      onClick={() => {
        // Stopped: say why under the buttons. Otherwise the page follows the send.
        if (stuckNow) return setNowAsked(true)
        void primary('now')
      }}
      className={`flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium transition-colors max-md:h-12 ${stuckNow ? 'cursor-not-allowed text-ink-4' : 'bg-surface text-ink-2 hover:bg-paper hover:text-ink'}`}
    >
      Post now
    </button>
  )
  /** The quiet way out: the post goes on the calendar as a draft, finished or not, or keeps its stage. */
  const draftButton = (
    <button
      type="button"
      aria-disabled={unsaveable || empty || loading}
      aria-busy={waiting === 'save'}
      onClick={saveDraft}
      className={`flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium transition-colors max-md:h-12 ${unsaveable || empty || loading ? 'cursor-not-allowed text-ink-4' : 'bg-surface text-ink-2 hover:bg-paper hover:text-ink'}`}
    >
      {waiting === 'save' ? 'Saving…' : keeps ? 'Save' : 'Save draft'}
    </button>
  )
  // A scheduled post whose day, time and accounts are as they were: Save is the one button. It
  // keeps the stage, and on the core sends the jobs again at their slot with a new yes (a PATCH
  // alone when the time is too close).
  // Once one of them changes, the send takes its place: Reschedule, or Save and send.
  const saveMain = (
    <button
      type="button"
      aria-disabled={unsaveable || loading}
      aria-busy={waiting !== null}
      onClick={saveDraft}
      className={`flex h-10 min-w-0 shrink-0 items-center justify-center rounded-full px-5 text-[14px] font-medium transition-[background-color,box-shadow] max-md:h-12 max-md:flex-1 ${unsaveable || loading ? 'cursor-not-allowed bg-surface text-ink-4' : 'bb-press bg-ink text-page hover:shadow-lift'}`}
    >
      {waiting !== null ? 'Saving…' : 'Save'}
    </button>
  )
  // A scheduled post has no second save button beside its one action.
  const actions = oneAction ? (
    <>
      {nowButton}
      {resend ? send : saveMain}
    </>
  ) : (
    <>
      {draftButton}
      {nowButton}
      {send}
    </>
  )
  // What Instagram shows of the people: the collaborators in its name line, the first photo's tags.
  const people = {
    collabs: draft.format === 'story' ? [] : details.collab,
    tags: draft.format === 'story' ? [] : (media[0]?.tags ?? []),
  }
  const counts = post?.metrics && { on: post.channels?.[0], metrics: post.metrics }
  // Posted is final: the same page as any post, every field filled in as text, nothing to change.
  if (post?.stage === 'posted') {
    // Only the accounts it went out on, its first one open; none recorded, no preview.
    // On the core a post with no account recorded shows none; the demo's archive posts carry
    // none and preview on the format's usual ones, as before.
    const went = post.wentOn ?? post.channels ?? (remote ? [] : channelsOf(post))
    const day = dayOf(weeks, post.id)
    const year = day ? monthOf(day).year : 0
    const on = day
      ? `${dayLabel(day)}${year !== monthOf(todayDate()).year ? ` ${year}` : ''}`
      : post.slot.split(', ')[0]!
    return (
      <PostedPost
        v={{
          post,
          media,
          went,
          on,
          at: post.slot.split(', ')[1] ?? '',
          // Its own caption: the title never stands in for one it did not have.
          caption: kept?.caption || captions[post.id] || '',
          // Only what was kept with the post: no demo venue stands in for a location it never had.
          collabs: keptDraft.details?.collab ?? [],
          invites,
          tagged: taggedIn(media),
          location: keptDraft.details?.location ?? '',
          labels: keptDraft.labels ?? [],
          ...(posted && { asked: posted }),
        }}
      />
    )
  }
  // A caption per account is offered where there are two accounts and a caption to split. A post
  // that already has its own text for an account shows the tabs by the caption instead.
  const ownText = activeChannels(draft).some((c) =>
    c.key === 'yt' ? draft.youtubeTitle !== null : draft.overrides[c.key] !== undefined,
  )
  const offerPerAccount =
    !perAccountAsked && !ownText && draft.format !== 'story' && activeChannels(draft).length > 1
  // The sheet a phone row opened, over the same cards the desktop shows in place.
  const more = (
    <MoreOptions
      onPerAccount={
        offerPerAccount
          ? () => {
              setPerAccountAsked(true)
              // On a phone the sheet closes on the caption, where the tabs now are.
              closeSheet()
            }
          : undefined
      }
      api={api}
      details={details}
      setDetails={setDetails}
      labels={labels}
      setLabels={setLabels}
      media={shown}
      setMedia={setMedia}
      extra={extra}
      setExtra={setExtra}
    />
  )
  const inSheet: Record<SheetKey, { title: string; body: React.ReactNode }> = {
    accounts: {
      title: 'Post to',
      body: <Accounts api={api} sends={sends} saved={post ? channelsOf(post) : []} />,
    },
    more: { title: 'More options', body: more },
    when: {
      title: 'When',
      body: (
        // The same day, time and hours as the desktop's panel, without its card.
        <WhenPanel
          date={date}
          setDate={setDate}
          time={time}
          setTime={setTime}
          freeDay={freeDay}
          bare
        />
      ),
    },
    preview: {
      title: 'Preview',
      body: (
        <Preview
          api={api}
          media={shown}
          people={people}
          onFiles={addFiles}
          waiting={pending.length}
          counts={counts}
          self={post?.id}
        />
      ),
    },
  }
  const whenText = when === 'now' ? 'Now' : `${dayLabel(date)}, ${time}`
  const moreText = moreSummary(draft, labels, media)
  const moreNeeds = active.some((c) => summaryOf(draft, extra)[c.key].needs)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        {/* A post that exists says where it is; a new one is new, as its title says. */}
        {post && (
          <span className="flex items-center justify-between gap-3">
            <span className="rounded-full bg-surface px-2 py-[2px] text-[12px] font-medium text-ink-2">
              {STAGE_LABEL[post.stage]}
            </span>
            {!readOnly && (
              <PostMenu
                onUnschedule={
                  post.stage === 'scheduled' || post.stage === 'failed' ? unschedule : undefined
                }
                onDelete={remove}
                ideaBack={Boolean(fromCard)}
              />
            )}
          </span>
        )}
        <h1 className="font-display text-[34px] leading-none tracking-[-0.035em] max-md:text-[28px] max-md:leading-[1.05]">
          {post ? post.hook : 'New post'}
        </h1>
      </header>
      {/* On a phone the send bar sits at the bottom, under the thumb, and stays there. */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex flex-col gap-2 border-t border-line bg-page px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] md:hidden">
        {reasons.length > 0 && (
          <span aria-live="polite" className="flex flex-col text-[13px] text-ink-3">
            {hint(false)}
          </span>
        )}
        <div className="flex items-center gap-2">{actions}</div>
      </div>

      {post?.stage === 'failed' && (
        <div
          role="alert"
          ref={failNote}
          // It comes in from above with two soft red rings, so the eye goes to the top first.
          className={`flex items-center gap-3 rounded-[18px] bg-page px-5 py-4 shadow-[0_0_0_1px_var(--line)] max-md:flex-wrap ${reconnected ? '' : 'bb-attn'}`}
        >
          {reconnected ? (
            <span className="mt-px flex size-4 shrink-0 items-center justify-center self-start rounded-full bg-(--insight-5) text-page">
              <CheckIcon size={8} strokeWidth={2.4} />
            </span>
          ) : (
            <span className="bb-beacon mt-[7px] size-1.5 shrink-0 self-start rounded-full bg-fail" />
          )}
          <span className="flex flex-1 flex-col gap-0.5 text-[13.5px] leading-[1.4] max-md:basis-[calc(100%-36px)]">
            <span className="font-medium text-ink">
              {reconnected ? `${failedName} is connected again.` : `Not posted on ${post.slot}`}
            </span>
            <span className="flex flex-wrap items-center gap-x-1.5 text-ink-3">
              {reconnected
                ? 'Press Retry to post it now.'
                : planOnly
                  ? 'Pick a day and press Schedule to plan it again.'
                  : remote && failedWhy
                    ? failedWhy.text
                    : post.error}
              {remote && !planOnly && failedWhy?.connect && (
                <ConnectLink label={failedAll.length === 1 ? `Connect ${failedName}` : 'Connect'} />
              )}
            </span>
          </span>
          {/* On the core: post it again with Post now, or clear it here by taking it to drafts
              (not once one account has it: that is kept). */}
          {remote && !partlyOut && (
            <button
              type="button"
              onClick={() => void unschedule()}
              className="bb-press h-9 shrink-0 rounded-full bg-surface px-4 text-[13px] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink max-md:h-11 max-md:w-full"
            >
              Move to drafts
            </button>
          )}
          {!reconnected && !planOnly && !remote && (
            <button
              type="button"
              onClick={() => {
                setReconnected(true)
                // The account that failed is connected again, and the post goes to it.
                if (!draft.connected.includes(failedKey)) api.connect(failedKey)
              }}
              className="bb-press h-9 shrink-0 rounded-full bg-surface px-4 text-[13px] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink max-md:h-11 max-md:w-full"
            >
              Reconnect {failedName}
            </button>
          )}
        </div>
      )}

      {post && <TikTokInbox post={post} />}

      <div className="grid grid-cols-[minmax(0,1fr)_400px] items-start gap-6 max-lg:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-4 max-md:gap-7">
          <div className="max-md:hidden">
            <Accounts api={api} sends={sends} saved={post ? channelsOf(post) : []} />
          </div>
          <Content
            api={api}
            media={media}
            setMedia={setMedia}
            onFiles={addFiles}
            addSrcs={addSrcs}
            removePending={removePending}
            pending={pending}
            unread={unread}
            leftOut={leftOut}
            room={room}
            pickFormat={pickFormat}
            formatLocked={post !== undefined}
            perAccountAsked={perAccountAsked}
            framed={frames.map((f) => f !== null)}
          />
          {/* What a post often changes stays in view; the rest folds into More options. */}
          <KeyDetails>
            <Details
              api={api}
              details={details}
              setDetails={setDetails}
              labels={labels}
              setLabels={setLabels}
              media={shown}
              setMedia={setMedia}
              part="main"
            />
          </KeyDetails>
          {/* The phone's list: every other card as a row that says its answer and opens it. */}
          <div className="flex flex-col border-t border-(--cal-line) md:hidden">
            <Row
              label="Post to"
              value={
                active.length > 0 ? (
                  <span className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5">
                      {active.map((c) => (
                        <PlatformLogo key={c.key} platform={c.key} size={12} />
                      ))}
                    </span>
                  </span>
                ) : remote ? (
                  'No platform listed'
                ) : (
                  'No account'
                )
              }
              dot={active.length === 0}
              onClick={() => setSheet('accounts')}
            />
            <Row
              label="When"
              value={whenText}
              onClick={() => {
                if (when === 'now') setWhen('schedule')
                setSheet('when')
              }}
            />
            <Row
              label="More options"
              value={moreText}
              dot={moreNeeds}
              onClick={() => setSheet('more')}
            />
            <Row label="Preview" value="" onClick={() => setSheet('preview')} />
          </div>
          <div className="flex min-w-0 flex-col gap-4 max-md:hidden">
            <MoreCard summary={moreText} needs={moreNeeds}>
              {more}
            </MoreCard>
          </div>
        </div>
        {/* The send sits under the preview and stays in view with it, as 2.46.0 had it. */}
        <div className="sticky top-[calc(var(--header)+24px)] flex flex-col gap-3 max-lg:static max-md:hidden">
          <Preview
            api={api}
            media={shown}
            people={people}
            onFiles={addFiles}
            waiting={pending.length}
            counts={counts}
            self={post?.id}
          />
          {/* The demo can post at once: then there is no day or hour to pick. */}
          {when === 'schedule' && (
            <WhenPanel
              date={date}
              setDate={setDate}
              time={time}
              setTime={setTime}
              freeDay={freeDay}
            />
          )}
          <div className="flex items-center justify-end gap-2">{actions}</div>
          <div
            aria-live="polite"
            className="flex min-h-[18px] flex-col gap-1 px-1 text-[13px] text-ink-3"
          >
            {hint(true)}
          </div>
        </div>
      </div>
      {sheet && inSheet[sheet] && (
        <Sheet title={inSheet[sheet].title} onClose={closeSheet}>
          {inSheet[sheet].body}
        </Sheet>
      )}
    </div>
  )
}

type SheetKey = 'accounts' | 'more' | 'when' | 'preview'

/** One line of the phone's list: what it is, its answer so far, and a chevron into its sheet. */
function Row({
  label,
  value,
  dot = false,
  onClick,
}: {
  label: React.ReactNode
  value: React.ReactNode
  /** The row still needs an answer before the post can go. */
  dot?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-[54px] w-full items-center gap-3 border-b border-(--cal-line) py-2 text-left"
    >
      <span className="shrink-0 text-[16px] font-medium">{label}</span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-2 text-[14px] text-ink-3">
        {dot && <span className="size-1.5 shrink-0 rounded-full bg-ink" />}
        <span className="truncate">{value}</span>
      </span>
      <span className="-rotate-90 text-ink-4">
        <ChevronIcon size={11} />
      </span>
    </button>
  )
}

/**
 * A desktop's modal: a card in the middle of the page. Escape or a click outside closes it. It
 * draws on the body, so a sticky or scrolling ancestor never paints over it.
 */
function Dialog({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string
  onClose: () => void
  /** Room for a grid of photos. */
  wide?: boolean
  children: React.ReactNode
}) {
  const card = React.useRef<HTMLDivElement>(null)
  const close = React.useEffectEvent(onClose)
  React.useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    // Focus goes into the dialog, and back to the control that opened it when it closes.
    const opener = document.activeElement as HTMLElement | null
    card.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      else if (e.key === 'Tab' && card.current) trap(e, card.current)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [])
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="bb-fade absolute inset-0 bg-ink/30"
      />
      <div
        ref={card}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`bb-rise relative max-h-[calc(100svh-48px)] max-w-full overflow-y-auto rounded-[18px] bg-page p-5 shadow-sheet outline-none ${wide ? 'w-[560px]' : 'w-[460px]'}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}

const STAGE_LABEL: Record<Stage, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  posted: 'Posted',
  failed: 'Failed',
}

// ── Accounts and format ──────────────────────────────────────────────────────────────────────

/**
 * The brand's accounts that post this format, ticked together. Chips on a desktop, on the line
 * that sends; on a phone a list in its own sheet, one account a row, the tick at the right.
 */
function Accounts({
  api,
  sends,
  saved,
}: {
  api: PublishDraftApi
  /** The accounts a post is really sent to; the others are planned only. */
  sends: readonly ChannelKey[]
  /** The accounts a saved post is on: each stays in view, so it can be unticked and ticked again. */
  saved: readonly ChannelKey[]
}) {
  const { brand, companies } = useBrand()
  const { draft, toggleChannel, connect } = api
  // Only an owner or admin of the brand's company links its accounts (`companies` holds those).
  const manages = companies.some((c) => c.id === brand.orgId)
  // A platform the brand posts on that the brand can link itself: Make or our own Meta app.
  const selfServe = PUBLISHERS.some((k) => makeOn(k) && (brand.platforms ?? PUBLISHERS).includes(k))
  // With at least one account that posts this format, only those show: a planned-only account
  // (TikTok beside Make) is not offered beside one that posts. With none (nothing set up, or a
  // Story on the core, which Make cannot post), the post is planned on every account.
  const stories = useStoryAccounts(brand.id)
  const posters = postersOf(sends, draft.format, stories)
  // A Reel to the Page through our own Meta app is public: Meta asks that the person is told
  // (Reels Publishing API, "Sharing Disclosure" and "Privacy / Who can see this?").
  const fbViaMeta = useMakeAccount(brand.id, 'fb')?.via === 'meta'
  const names = { ig: useNameOn(brand, 'ig'), fb: useNameOn(brand, 'fb') }
  const reelPublic =
    remote &&
    fbViaMeta &&
    draft.format === 'reel' &&
    draft.selected.includes('fb') &&
    draft.connected.includes('fb')
  const planOnly = posters.length === 0
  // An account that cannot take the format (TikTok takes no Story) is never shown.
  const shown = linkedChannels(draft).filter((c) =>
    planOnly
      ? kindOn(draft.format, c.key) !== null
      : posters.includes(c.key) ||
        saved.includes(c.key) ||
        // A ticked account that posts, but not a Story (Make): shown, so it can be unticked.
        (draft.format === 'story' && draft.selected.includes(c.key) && sends.includes(c.key)),
  )
  // On the core beside Instagram and Facebook through Make, a Story is planned, not posted. The
  // note depends on the format and the brand's accounts alone, so a tick never moves anything.
  const storyPlanned = remote && sends.length > 0 && draft.format === 'story' && planOnly
  /** Why an account is planned only, or null when it really posts. */
  const plannedOnly = (key: ChannelKey) =>
    !remote || sends.length === 0
      ? null
      : !sends.includes(key)
        ? `${NAME[key]} isn’t set up for posting: Schedule plans it on the calendar.`
        : draft.format === 'story' && !posters.includes(key)
          ? `Make can’t post a Story to ${NAME[key]}: Schedule plans it on the calendar.`
          : null
  return (
    <section
      aria-label="Accounts"
      className="flex flex-wrap items-center gap-2 max-md:flex-col max-md:items-stretch max-md:gap-0"
    >
      {shown.map((c) => {
        const connected = draft.connected.includes(c.key)
        const on = connected && draft.selected.includes(c.key)
        const planned = plannedOnly(c.key)
        if (!connected) {
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => connect(c.key)}
              className="flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] text-ink-3 shadow-[inset_0_0_0_1px_var(--cal-ghost)] transition-colors hover:text-ink max-md:h-14 max-md:rounded-none max-md:border-b max-md:border-(--cal-line) max-md:px-0 max-md:text-[15px] max-md:shadow-none"
            >
              <PlatformLogo platform={c.key} size={14} />
              {c.name}
              <span className="text-[12px] font-medium text-fail-ink max-md:ml-auto max-md:text-[14px]">
                Reconnect
              </span>
            </button>
          )
        }
        return (
          <button
            key={c.key}
            type="button"
            role="checkbox"
            aria-checked={on}
            title={planned ?? handleOn(brand, names, c.key)}
            onClick={() => toggleChannel(c.key)}
            className={`flex h-9 items-center gap-2 rounded-full px-3.5 text-[13px] font-medium transition-colors max-md:h-14 max-md:rounded-none max-md:border-b max-md:border-(--cal-line) max-md:bg-transparent max-md:px-0 max-md:text-[15px] ${on ? 'bg-ink text-page max-md:text-ink' : 'text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)] hover:text-ink max-md:text-ink max-md:shadow-none'}`}
          >
            <PlatformLogo platform={c.key} size={14} />
            {c.name}
            {/* Planned only: an amber dot, ticked or not, so the chip never changes width. */}
            {planned && (
              <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-(--pending)" />
            )}
            {/* The phone's list keeps a tick at the right of each row. */}
            <span
              className={`hidden size-6 shrink-0 items-center justify-center rounded-full max-md:ml-auto max-md:flex ${on ? 'bg-ink text-page' : 'shadow-[inset_0_0_0_1.5px_var(--line-strong)]'}`}
            >
              {on && <CheckIcon size={8} strokeWidth={2.4} />}
            </span>
          </button>
        )
      })}
      {sends.length === 0 ? (
        // On the core no account can publish yet: the post is planned on them. Where the brand
        // can link its own Instagram or Facebook (Make or our own Meta app on the server) and the
        // person manages its company, a link takes them to Connections, whose first group is
        // Publishing; else the note says who sets it up. Neither promises the post goes out later.
        linkedChannels(draft).length > 0 ? (
          selfServe && manages ? (
            <Link
              href="/brand/connections"
              // One brand's accounts: a post is one brand's, whatever All brands showed before.
              onClick={() => setAllBrands(false)}
              className="flex h-9 items-center text-[13px] text-ink-3 underline decoration-ink-5 underline-offset-4 transition-colors hover:text-ink max-md:h-14 max-md:text-[15px]"
            >
              Set up publishing
            </Link>
          ) : (
            <span className="flex h-9 items-center max-md:h-14">
              <NotAvailable
                label="Publishing not set up"
                reason={
                  selfServe
                    ? 'An owner or admin of the company sets up publishing.'
                    : 'The BrandBase team sets up publishing for this brand.'
                }
                align="left"
              />
            </span>
          )
        ) : (
          // A brand that posts on none of them has nothing to plan a post on.
          <span className="flex h-9 items-center text-[13px] text-ink-3 max-md:h-14 max-md:text-[15px]">
            This brand has no Instagram, TikTok or Facebook.
          </span>
        )
      ) : storyPlanned ? (
        <span className="flex h-9 items-center max-md:h-14">
          <NotAvailable
            label="Not available yet"
            reason="Make can’t post Stories yet: Schedule plans this one on the calendar."
            align="left"
          />
        </span>
      ) : (
        linkedChannels(draft).length === 0 &&
        // A member cannot link an account: no link that leads nowhere.
        (!remote || manages) && (
          <Link
            href="/brand/connections"
            // One brand's accounts: a post is one brand's, whatever All brands showed before.
            onClick={() => setAllBrands(false)}
            className="flex h-9 items-center text-[13px] text-ink-3 underline decoration-ink-5 underline-offset-4 transition-colors hover:text-ink max-md:h-14 max-md:text-[15px]"
          >
            Connect an account
          </Link>
        )
      )}
      {reelPublic && (
        <p className="w-full pt-1 text-[12.5px] leading-normal text-ink-4 max-md:pt-3">
          Who can see this on Facebook: Public. A Reel on a Page is public, and Facebook may show it
          to people who don&rsquo;t follow the Page.
        </p>
      )}
    </section>
  )
}

/** The account a channel posts as: the linked one's name on Instagram and Facebook. */
function handleOn(
  brand: { handle: string; name: string },
  linked: { ig: string; fb: string },
  channel: ChannelKey,
): string {
  if (channel === 'ig' || channel === 'fb') return linked[channel]
  return channel === 'li' ? brand.name : brand.handle
}

// ── Content ──────────────────────────────────────────────────────────────────────────────────

/**
 * Media and caption, once for every account. A tab per ticked account overrides its text; each
 * account's length shows against its own platform's limit.
 */
function Content({
  api,
  media,
  setMedia,
  onFiles,
  pickFormat,
  formatLocked,
  addSrcs,
  removePending,
  pending,
  unread,
  leftOut,
  room,
  perAccountAsked,
  framed,
}: {
  api: PublishDraftApi
  media: Shot[]
  setMedia: (m: Shot[]) => void
  onFiles: (files: FileList | null) => Promise<void>
  addSrcs: (srcs: string[]) => Promise<void>
  /** Takes a file on its way in away. */
  removePending: (id: number) => void
  /** Files on their way in, and the photos the browser could not read (`useJpegAdds`). */
  pending: Pending[]
  unread: string[]
  /** What the last add could not take, in one line. */
  leftOut: string | null
  /** How many more the post takes. */
  room: number
  pickFormat: (format: Format) => void
  /** An existing post: its format shows as words, since a save keeps the format it has. */
  formatLocked: boolean
  /** A caption per account was asked for in More options. */
  perAccountAsked: boolean
  /** Each photo the post cuts by itself to what Instagram shows (`feedFrames`). */
  framed: boolean[]
}) {
  const { draft, update } = api
  const active = activeChannels(draft)
  const story = draft.format === 'story'
  const [tab, setTab] = React.useState<'all' | ChannelKey>('all')
  const [writing, setWriting] = React.useState(false)
  const [drafted, setDrafted] = React.useState(0)
  const writer = React.useRef<number | null>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const shownTab = tab !== 'all' && active.some((c) => c.key === tab) ? tab : 'all'
  // The photo being cropped and its crop so far; the photo keeps it only on Done.
  const [editing, setEditing] = React.useState<{ index: number; crop: Crop } | null>(null)
  const phone = usePhone()
  const edited = editing ? media[editing.index] : undefined
  const [driveOpen, setDriveOpen] = React.useState(false)
  const { brand } = useBrand()
  // A brand whose Drive is not linked yet signs in to it first, then the picker opens.
  const driveLinked = useConnected(brand.id, 'drive')
  const [linkingDrive, setLinkingDrive] = React.useState(false)
  const ratios = useRatios(media)
  // A new post opens on its caption, the one thing every post needs typed; a phone's keyboard
  // would cover the page, so it waits for a tap there.
  const captionBox = React.useRef<HTMLDivElement>(null)
  const opensOnCaption = !phone && draft.caption === ''
  React.useEffect(() => {
    if (opensOnCaption) captionBox.current?.querySelector('textarea')?.focus()
    // Once, as the composer opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * A first crop needs the photo's shape, so the editor waits for it to load. The wrong-shape fix
   * opens it on the shape the format takes.
   */
  async function openCrop(index: number, aspect?: Aspect) {
    const shot = media[index]!
    // A photo that does not load opens square: the crop editor shows it as it can.
    const crop = shot.crop ?? defaultCrop((await ratioOf(shot.src)) ?? 1)
    setEditing({ index, crop: aspect ? { ...crop, aspect } : crop })
  }
  /** The shape this photo needs for the format, or `null` when it fits or is not measured yet. */
  function fixFor(shot: Shot): Aspect | null {
    const ratio = shot.crop ? frameRatio(shot.crop) : ratios[shot.src]
    return ratio === undefined || isVideo(shot.src) ? null : shapeFix(ratio, draft.format)
  }
  function keepCrop() {
    if (!editing) return
    setMedia(
      media.map((m, i) =>
        i === editing.index ? { ...m, crop: isUncut(editing.crop) ? null : editing.crop } : m,
      ),
    )
    setEditing(null)
  }

  React.useEffect(
    () => () => {
      if (writer.current !== null) window.clearTimeout(writer.current)
    },
    [],
  )

  // A brand outside the demo's data has no prepared captions or hashtags.
  const drafts = demoOf(CAPTION_DRAFTS, brand.id) ?? []
  // A caption the marketer wrote is improved, not replaced; an empty box or a draft gets a draft.
  const typed = draft.caption.trim() !== '' && !drafts.includes(draft.caption)
  const improved = typed ? improveCaption(draft.caption, demoOf(HASHTAGS, brand.id) ?? []) : null
  // Nothing to write: an empty box and no prepared drafts (a brand outside the demo's data).
  const aiIdle = !writing && !typed && drafts.length === 0
  const aiLabel = writing
    ? 'Writing…'
    : !typed
      ? draft.caption
        ? 'Try another'
        : 'Draft with AI'
      : improved !== draft.caption
        ? 'Improve'
        : 'Looks good'

  /**
   * The demo has no model: a prepared caption, or the marketer's own one cleaned, types itself
   * in, by grapheme.
   */
  function writeWithAI() {
    if (writing || aiLabel === 'Looks good' || (!improved && drafts.length === 0)) return
    const target = improved ?? drafts[drafted % drafts.length]!
    if (!improved) setDrafted((n) => n + 1)
    setTab('all')
    const parts = [
      ...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(target),
    ].map((g) => g.segment)
    let i = 0
    setWriting(true)
    const step = () => {
      i += 1
      update({ caption: parts.slice(0, i).join('') })
      if (i < parts.length) writer.current = window.setTimeout(step, 10 + Math.random() * 18)
      else {
        writer.current = null
        setWriting(false)
      }
    }
    writer.current = window.setTimeout(step, 320)
  }

  const value =
    shownTab === 'all'
      ? draft.caption
      : shownTab === 'yt'
        ? (draft.youtubeTitle ?? youtubeTitle(draft))
        : textFor(draft, shownTab).text

  function edit(text: string) {
    if (shownTab === 'all') update({ caption: text })
    else if (shownTab === 'yt') update({ youtubeTitle: text })
    else update({ overrides: { ...draft.overrides, [shownTab]: text } })
  }
  const mention = useMention({
    value,
    onChange: edit,
    people: peopleOf(brand.id, 'caption'),
    hashtags: hashtagsOf(brand.id),
  })

  const own = (k: ChannelKey) =>
    k === 'yt' ? draft.youtubeTitle !== null : draft.overrides[k] !== undefined
  // One caption for every account, until the person asks for one per account (in More options).
  // A post with its own text for a ticked account shows the tabs whenever that is so, however it
  // came to be.
  const perAccount = perAccountAsked || active.some((c) => own(c.key))
  // The shown tab has its own text: one tap drops it for the shared caption.
  const shared = shownTab !== 'all' && own(shownTab)
  const useShared = () =>
    shownTab === 'yt'
      ? update({ youtubeTitle: null })
      : update({
          overrides: Object.fromEntries(
            Object.entries(draft.overrides).filter(([k]) => k !== shownTab),
          ),
        })

  return (
    <section aria-label="Content" className={CARD}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 max-md:flex-col max-md:items-stretch max-md:gap-2">
          {formatLocked ? (
            <span
              title="Make a new post to change the format"
              className="text-[13px] font-medium text-ink-2"
            >
              {FORMAT_LABEL[draft.format]}
            </span>
          ) : (
            <div className={`w-[240px] max-md:w-full ${TAP}`}>
              <Segmented<Format>
                label="Format"
                pill
                value={draft.format}
                onChange={pickFormat}
                options={[
                  { value: 'carousel', label: 'Post' },
                  { value: 'reel', label: 'Reel' },
                  { value: 'story', label: 'Story' },
                ]}
              />
            </div>
          )}
          {/* Two or more photos in a post make a carousel: said, since the switch says Post. */}
          {draft.format === 'carousel' && media.length > 1 && (
            <span className="text-[13px] text-ink-3">Carousel · {media.length}</span>
          )}
        </div>
        <div
          className={`flex flex-wrap gap-2 ${STRIP}`}
          onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            void onFiles(e.dataTransfer.files)
          }}
        >
          {media.map((shot, i) => {
            const fix = fixFor(shot)
            return (
              <span
                key={shot.src + i}
                className="group/m relative block h-[132px] w-[106px] shrink-0 overflow-hidden rounded-[12px] bg-tile"
              >
                <ShotView shot={shot} sizes="260px" />
                {unread.includes(shot.src) && <UnreadNote />}
                {/* A number orders slides: one tile has no order to show. */}
                {media.length > 1 && (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/50 px-1.5 text-[12px] text-page">
                    {i + 1}
                  </span>
                )}
                {/* A shape Instagram cuts by itself: said as a choice, not a fault. The post sends
                    the middle (Facebook gets the same file); a crop picks another part. */}
                {fix && framed[i] ? (
                  <button
                    type="button"
                    aria-label={`Instagram and Facebook show the middle ${fix === '4:5' ? '4:5' : '1.91:1'}. Crop to choose the part.`}
                    title={`Instagram and Facebook show the middle ${fix === '4:5' ? '4:5' : '1.91:1'}. Crop to choose the part.`}
                    onClick={() => void openCrop(i, fix)}
                    className="absolute right-1.5 bottom-1.5 flex h-6 items-center gap-1 rounded-full bg-page px-2 text-[12px] font-medium text-ink-2 shadow-soft transition-transform hover:-translate-y-px hover:text-ink max-md:h-8 max-md:px-2.5"
                  >
                    Middle {fix === '4:5' ? '4:5' : '1.91:1'}
                  </button>
                ) : /* The wrong shape for this format: said quietly, fixed in one tap. */
                fix ? (
                  <button
                    type="button"
                    aria-label={`Wrong shape for a ${FORMAT_LABEL[draft.format].toLowerCase()}: crop to ${fix}`}
                    onClick={() => void openCrop(i, fix)}
                    className="absolute right-1.5 bottom-1.5 flex h-6 items-center gap-1 rounded-full bg-page pr-2 pl-1.5 text-[12px] font-medium text-ink shadow-soft transition-transform hover:-translate-y-px max-md:h-8 max-md:pr-2.5 max-md:pl-2"
                  >
                    <span className="size-1.5 rounded-full bg-(--fail)" />
                    Crop {fix}
                  </button>
                ) : (
                  !isVideo(shot.src) && (
                    <button
                      type="button"
                      aria-label="Crop"
                      onClick={() => void openCrop(i)}
                      className="absolute right-1.5 bottom-1.5 flex size-6 items-center justify-center rounded-full bg-page text-ink-2 opacity-0 shadow-soft transition-opacity group-hover/m:opacity-100 max-md:size-8 [@media(hover:none)]:opacity-100"
                    >
                      <CropIcon />
                    </button>
                  )
                )}
                <span className="absolute top-1.5 right-1.5 flex gap-1 opacity-0 transition-opacity group-hover/m:opacity-100 [@media(hover:none)]:opacity-100">
                  {i > 0 && (
                    <button
                      type="button"
                      aria-label="Move earlier"
                      onClick={() => {
                        const next = [...media]
                        ;[next[i - 1], next[i]] = [next[i]!, next[i - 1]!]
                        setMedia(next)
                      }}
                      className="flex size-6 items-center justify-center rounded-full bg-page text-[12px] text-ink-2 shadow-soft max-md:size-8"
                    >
                      ←
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="Remove"
                    onClick={() => setMedia(media.filter((_, j) => j !== i))}
                    className="flex size-6 items-center justify-center rounded-full bg-page text-ink-2 shadow-soft max-md:size-8"
                  >
                    <CloseIcon />
                  </button>
                </span>
              </span>
            )
          })}
          {pending.map((p) => (
            <PendingTile
              key={p.id}
              preview={p.preview}
              stage={p.stage}
              onRemove={() => removePending(p.id)}
            />
          ))}
          {room > 0 && media.length === 0 && pending.length === 0 && (
            <EmptyDrop
              rule={MEDIA_RULE[draft.format]}
              onUpload={() => input.current?.click()}
              onDrive={() => (driveLinked ? setDriveOpen(true) : setLinkingDrive(true))}
            />
          )}
          {room > 0 && media.length + pending.length > 0 && (
            // What the format takes is on the tile's tooltip, not printed over the card.
            <span
              title={MEDIA_RULE[draft.format]}
              className="flex h-[132px] w-[106px] shrink-0 flex-col divide-y divide-page overflow-hidden rounded-[12px] bg-surface-2 text-[12px] text-ink-3"
            >
              <button
                type="button"
                onClick={() => input.current?.click()}
                className="flex flex-1 flex-col items-center justify-center gap-1 transition-colors hover:bg-surface hover:text-ink"
              >
                <PlusIcon size={12} />
                {draft.format === 'reel' && room === 1 ? 'Replace video' : 'Upload'}
              </button>
              <button
                type="button"
                onClick={() => (driveLinked ? setDriveOpen(true) : setLinkingDrive(true))}
                className="flex items-center justify-center gap-1.5 py-2 transition-colors hover:bg-surface hover:text-ink"
              >
                <DriveGlyph />
                Google Drive
              </button>
            </span>
          )}
          <MediaInput ref={input} format={draft.format} onFiles={onFiles} />
        </div>
        {leftOut && (
          <span className="flex items-center gap-1.5 text-[13px] text-ink-3">
            <span className="size-1.5 shrink-0 rounded-full bg-ink" />
            {leftOut}
          </span>
        )}
        {/* A Reel is a video: a photo in one is said in a line, not refused (the demo's ideas
            start a reel from a photo). */}
        {draft.format === 'reel' && media.some((m) => !isVideo(m.src)) && (
          <span className="flex items-center gap-1.5 text-[13px] text-ink-3">
            <span className="size-1.5 shrink-0 rounded-full bg-ink" />A Reel is a video: this is a
            photo.
          </span>
        )}
      </div>

      {/* A Story has no caption on Instagram or Facebook, so it shows no caption box. Words
          typed before the format changed are kept with the post. */}
      <div ref={captionBox} hidden={story} className="flex flex-col gap-2 [&[hidden]]:hidden">
        {/* The tabs, once a caption differs per account, and the AI draft. */}
        {(perAccount || (aiLabel !== 'Looks good' && !aiIdle)) && (
          <div className="flex items-center justify-between gap-3">
            {perAccount ? (
              <div
                role="tablist"
                aria-label="Caption for"
                className={`flex items-center gap-1 max-md:flex-nowrap ${STRIP}`}
              >
                {[{ key: 'all' as const, name: 'All accounts' }, ...active].map((c) => {
                  const on = c.key === shownTab
                  return (
                    <button
                      key={c.key}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setTab(c.key)}
                      className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors max-md:h-10 ${on ? 'bg-ink text-page' : 'text-ink-3 hover:bg-surface hover:text-ink max-md:bg-surface'}`}
                    >
                      {c.key !== 'all' && <PlatformLogo platform={c.key} size={11} />}
                      {c.key === 'all' ? c.name : c.key === 'yt' ? 'YouTube title' : c.name}
                      {c.key !== 'all' && own(c.key) && (
                        <span className={`size-1.5 rounded-full ${on ? 'bg-page' : 'bg-ink'}`} />
                      )}
                    </button>
                  )
                })}
              </div>
            ) : (
              <span />
            )}
            {aiLabel !== 'Looks good' && !aiIdle && (
              <button
                type="button"
                onClick={writeWithAI}
                disabled={writing}
                className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-medium whitespace-nowrap text-ink-2 transition-colors hover:bg-paper hover:text-ink disabled:opacity-60 max-md:h-10 max-md:bg-transparent max-md:px-0 max-md:text-[14px]"
              >
                <SparkIcon size={10} />
                {aiLabel}
              </button>
            )}
          </div>
        )}
        <textarea
          {...mention.field}
          rows={shownTab === 'yt' ? 2 : 5}
          placeholder={
            shownTab === 'all' ? 'Write a caption…' : `What ${NAME[shownTab]} shows instead`
          }
          aria-label={shownTab === 'all' ? 'Caption' : `${NAME[shownTab]} text`}
          className="w-full resize-none rounded-[12px] bg-surface-2 p-4 text-[14px] leading-[1.5] outline-none placeholder:text-ink-5 focus:bg-surface max-md:min-h-[96px] max-md:rounded-none max-md:bg-transparent max-md:px-0 max-md:py-1 max-md:field-sizing-content max-md:focus:bg-transparent"
        />
        {mention.list}
        {/* Quiet meta under the caption: each account's count against its limit, once there is
            something to count, and the AI's verdict. */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-ink-4 empty:hidden">
          {active.map((c) => {
            const { used, max: limit } = lengthFor(draft, c.key)
            if (used === 0) return null
            const over = used > limit
            return (
              <span
                key={c.key}
                className={`flex items-center gap-1 tabular-nums ${over ? 'text-fail-ink' : ''}`}
              >
                <PlatformLogo platform={c.key} size={9} />
                {used}/{limit.toLocaleString('en')}
              </span>
            )
          })}
          {aiLabel === 'Looks good' && (
            <span className="flex items-center gap-1">
              <CheckIcon size={8} />
              Looks good
            </span>
          )}
          {shared && (
            <button
              type="button"
              onClick={useShared}
              className="ml-auto text-[13px] text-ink-3 transition-colors hover:text-ink max-md:h-8"
            >
              Use the shared text
            </button>
          )}
        </div>
      </div>

      {linkingDrive && (
        <ConnectSheet
          source="drive"
          onClose={() => setLinkingDrive(false)}
          onConnected={() => {
            setLinkingDrive(false)
            setDriveOpen(true)
          }}
        />
      )}
      {driveOpen && (
        <DrivePicker
          phone={phone}
          room={room}
          onClose={() => setDriveOpen(false)}
          onPick={(srcs) => {
            void addSrcs(srcs)
            setDriveOpen(false)
          }}
        />
      )}
      {/* The crop opens over the page: a sheet on a phone, where Done is in its header; a dialog
          on a desktop, with Done beside Cancel. Reset puts the whole photo back, centred. */}
      {editing && edited && (
        <CropOverlay
          phone={phone}
          onKeep={keepCrop}
          onCancel={() => setEditing(null)}
          onReset={() => setEditing({ ...editing, crop: defaultCrop(editing.crop.ratio) })}
        >
          <CropEditor
            src={edited.src}
            crop={editing.crop}
            onChange={(crop) => setEditing({ ...editing, crop })}
          />
        </CropOverlay>
      )}
    </section>
  )
}

/** The file picker behind Upload and behind the preview's empty state; one file for a reel. */
/** The empty media slot: one calm panel to drop on, with the places to pick from as links. */
function EmptyDrop({
  rule,
  onUpload,
  onDrive,
}: {
  rule: string
  onUpload: () => void
  onDrive: () => void
}) {
  const link =
    'inline-flex items-center gap-1.5 font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink'
  return (
    <div
      title={rule}
      className="flex h-[176px] w-full flex-col items-center justify-center gap-3 rounded-[16px] bg-surface-2 text-center max-md:h-[148px]"
    >
      <span className="flex size-11 items-center justify-center rounded-full bg-page text-ink-2 shadow-[0_0_0_1px_var(--line)]">
        <PhotosIcon size={17} />
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-[15px] font-medium text-ink">Drop a photo or video</span>
        <span className="flex flex-wrap items-center justify-center gap-x-2 text-[13.5px] text-ink-3">
          or
          <button type="button" onClick={onUpload} className={link}>
            Upload
          </button>
          ·
          <button type="button" onClick={onDrive} className={link}>
            <DriveGlyph size={13} />
            Google Drive
          </button>
        </span>
      </span>
    </div>
  )
}

/**
 * The day and the hour under the preview, always in view: the coming week as days, the brand's
 * hours as bars, and the time to type over. The calendar icon opens any other day.
 */
function WhenPanel({
  date,
  setDate,
  time,
  setTime,
  freeDay,
  bare,
}: {
  date: string
  setDate: (d: string) => void
  time: string
  setTime: (t: string) => void
  freeDay?: (day: string) => string
  /** In the phone's sheet: no card of its own. */
  bare?: boolean
}) {
  const { brand, times } = useBrand()
  const today = brandToday(brand.id)
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const far = !week.includes(date)
  const bestDay = times
    ? week.reduce((top, d) =>
        (times.days[weekdayOf(d)] ?? 0) > (times.days[weekdayOf(top)] ?? 0) ? d : top,
      )
    : null
  // The brand's best hour on the picked day: what is left of today, its usual best on any other.
  const slot = nextSlot(brand.id, times)
  const bestHour = times?.best ?? null
  const best = date === today ? (slot.date === today ? slot.time : null) : bestHour
  const calendar = (close: () => void) => (
    <WhenCard
      date={date}
      setDate={setDate}
      time={time}
      setTime={setTime}
      onDone={close}
      freeDay={freeDay}
    />
  )
  return (
    <section
      aria-label="When"
      className={`flex flex-col gap-4 ${bare ? '' : 'rounded-[18px] bg-page p-5 shadow-[0_0_0_1px_var(--line)]'}`}
    >
      <div className="flex items-center gap-1">
        {week.map((d) => {
          const on = d === date
          return (
            <button
              key={d}
              type="button"
              aria-pressed={on}
              onClick={() => setDate(d)}
              className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[12px] transition-colors ${on ? 'bg-ink text-page' : 'text-ink hover:bg-surface'}`}
            >
              <span className={`text-[12px] ${on ? 'text-page/70' : 'text-ink-4'}`}>
                {d === today
                  ? 'Today'
                  : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][weekdayOf(d)]}
              </span>
              <span className="text-[15px] font-medium tabular-nums">{dayNumber(d)}</span>
              {d === bestDay && !on && (
                <span className="absolute bottom-1.5 size-1 rounded-full bg-(--insight-5)" />
              )}
            </button>
          )
        })}
        <WhenField
          // A day off the strip shows here, picked, so the day set is always on the page.
          className={`flex h-14 shrink-0 items-center justify-center gap-1.5 rounded-[12px] transition-colors ${far ? 'bg-ink px-3 text-[13px] font-medium text-page' : 'w-9 text-ink-3 hover:bg-surface hover:text-ink'}`}
          // Named by the day and the time it holds, as a date picker's button is.
          ariaLabel={`${dayLabel(date)}, ${time}`}
          label={
            <>
              <CalendarGlyph />
              {far && dayLabel(date)}
            </>
          }
        >
          {calendar}
        </WhenField>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex h-9 items-center gap-1.5 rounded-[10px] bg-page px-2.5 text-ink-4 shadow-[inset_0_0_0_1px_var(--line-strong)] transition-shadow focus-within:shadow-[inset_0_0_0_1.5px_var(--ink)] hover:shadow-[inset_0_0_0_1px_var(--ink-4)]">
          <ClockGlyph />
          <TimeField
            time={time}
            setTime={setTime}
            className="w-[42px] cursor-text bg-transparent text-[15px] font-medium text-ink tabular-nums outline-none"
          />
          <PencilIcon size={10} />
        </div>
        {best === time ? (
          <span className="text-[13.5px] text-(--insight-6)">Best time</span>
        ) : (
          best && (
            <button
              type="button"
              onClick={() => setTime(best)}
              className="flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink"
            >
              <SparkIcon size={9} />
              Best time: {best}
            </button>
          )
        )}
      </div>
      <DayChart date={date} time={time} setTime={setTime} />
    </section>
  )
}

function MediaInput({
  ref,
  format,
  onFiles,
}: {
  ref: React.Ref<HTMLInputElement>
  format: Format
  onFiles: (files: FileList | null) => Promise<void>
}) {
  return (
    <input
      ref={ref}
      type="file"
      hidden
      multiple={MEDIA_MAX[format] > 1}
      accept={format === 'reel' ? 'video/*,image/*' : 'image/*,video/*'}
      onChange={(e) => {
        void onFiles(e.target.files)
        e.target.value = ''
      }}
    />
  )
}

const QUIET =
  'h-10 rounded-full px-4 text-[13px] font-medium text-ink-2 transition-colors hover:text-ink'

function CropOverlay({
  phone,
  onKeep,
  onCancel,
  onReset,
  children,
}: {
  phone: boolean
  onKeep: () => void
  onCancel: () => void
  onReset: () => void
  children: React.ReactNode
}) {
  const reset = (
    <button type="button" onClick={onReset} className={`${QUIET} -ml-4`}>
      Reset
    </button>
  )
  const cancel = (
    <button type="button" onClick={onCancel} className={QUIET}>
      Cancel
    </button>
  )
  if (phone) {
    return (
      <Sheet title="Crop" onClose={onCancel} onDone={onKeep}>
        {children}
        <div className="flex items-center justify-between pt-3">
          {reset}
          {cancel}
        </div>
      </Sheet>
    )
  }
  return (
    <Dialog title="Crop" onClose={onCancel}>
      {children}
      <div className="flex items-center justify-between pt-4">
        {reset}
        <div className="flex items-center gap-1">
          {cancel}
          <button
            type="button"
            onClick={onKeep}
            className="bb-press h-10 rounded-full bg-ink px-5 text-[13px] font-medium text-page"
          >
            Done
          </button>
        </div>
      </div>
    </Dialog>
  )
}

/** Each photo's own shape, width over height, once it has loaded; a video is never measured. */
function useRatios(media: Shot[]): Record<string, number> {
  const [ratios, setRatios] = React.useState<Record<string, number>>({})
  React.useEffect(() => {
    let live = true
    for (const { src } of media) {
      if (isVideo(src)) continue
      // A photo already measured comes back from the browser's cache at once.
      // A photo that did not load stays unmeasured: no frame, nothing moved (`feedFrames`).
      void ratioOf(src).then(
        (r) => live && r !== null && setRatios((o) => (src in o ? o : { ...o, [src]: r })),
      )
    }
    return () => {
      live = false
    }
  }, [media])
  return ratios
}

// ── Details ──────────────────────────────────────────────────────────────────────────────────

interface DetailState {
  comment: string
  location: string
  collab: string[]
  aiLabel: boolean
}

/** Every account tagged in the post, once each, in the order the photos come. */
function taggedIn(media: Shot[]): string[] {
  return [...new Set(media.flatMap((m) => m.tags.map((t) => t.handle)))]
}

/**
 * The extras Brandwatch shows as buttons under the caption. Each appears only when an account
 * that uses it is ticked, and says which accounts get it.
 *
 * Tag people and Collaborators look alike and are not: a tag names an account on the photo; a
 * collaborator is invited, accepts in their own Instagram, and the post then shows on both
 * profiles under both names. Each row says its half of that in one line.
 */
function Details({
  api,
  details,
  setDetails,
  labels,
  setLabels,
  media,
  setMedia,
  part,
}: {
  api: PublishDraftApi
  details: DetailState
  setDetails: (d: DetailState) => void
  labels: string[]
  setLabels: (l: string[]) => void
  media: Shot[]
  setMedia: (m: Shot[]) => void
  /** `main`: what a post often changes, in view under the caption; `rest`: in More options. */
  part: 'main' | 'rest'
}) {
  const phone = usePhone()
  const { brand } = useBrand()
  const [tagging, setTagging] = React.useState(false)
  const comment = useMention({
    value: details.comment,
    onChange: (text) => setDetails({ ...details, comment: text }),
    people: peopleOf(brand.id, 'caption'),
    hashtags: hashtagsOf(brand.id),
  })
  const active = activeChannels(api.draft).map((c) => c.key)
  const for_ = (keys: ChannelKey[]) => keys.filter((k) => active.includes(k))
  const story = api.draft.format === 'story'
  // A feed photo takes a tag at a spot; a reel, or a post that is one video, takes names only.
  const spot = api.draft.format === 'carousel' && media.some((m) => !isVideo(m.src))
  const tagged = taggedIn(media)
  // Tags a new crop took off, on any photo: said here too, until the tag editor has been opened.
  const removed = [...new Set(media.flatMap((m) => m.removed ?? []))]
  const people = usePeople(brand.id)
  const faceOf = useFaceOf(brand.id)
  const saved = useCollaborators(brand.id, 'ig')
  const rows: Array<{ key: keyof typeof DETAIL_ON; label: string; to: ChannelKey[] }> = [
    // On the core no place reaches Instagram or Facebook (it takes a Facebook place id, and the
    // search needs Meta's review): the row is hidden until it does.
    { key: 'location', label: 'Location', to: remote ? [] : for_(DETAIL_ON.location) },
    { key: 'comment', label: 'First comment', to: story ? [] : for_(DETAIL_ON.comment) },
    { key: 'tags', label: 'Tag people', to: story ? [] : for_(DETAIL_ON.tags) },
    { key: 'collab', label: 'Collaborators', to: story ? [] : for_(DETAIL_ON.collab) },
  ]
  const MAIN: Array<keyof typeof DETAIL_ON> = ['location', 'collab']
  const shown = rows.filter((r) => r.to.length > 0 && MAIN.includes(r.key) === (part === 'main'))
  if (part === 'main' && shown.length === 0) return null

  /** Drops an account's tag from every photo. */
  function untag(handle: string) {
    setMedia(media.map((m) => ({ ...m, tags: m.tags.filter((t) => t.handle !== handle) })))
  }

  const control: Record<keyof typeof DETAIL_ON, React.ReactNode> = {
    location: (
      <LocationPicker
        brandId={brand.id}
        value={details.location}
        onChange={(location) => setDetails({ ...details, location })}
      />
    ),
    comment: (
      <>
        <textarea
          {...comment.field}
          rows={2}
          placeholder="Booking link, hashtags…"
          aria-label="First comment"
          className="resize-none rounded-[10px] bg-surface-2 px-3 py-2 text-[14px] outline-none placeholder:text-ink-5 focus:bg-surface"
        />
        {comment.list}
      </>
    ),
    tags: spot ? (
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 max-md:min-h-11">
        {tagged.map((h) => (
          <Chip key={h} value={h} face={faceOf(h)} onRemove={() => untag(h)} />
        ))}
        <button
          type="button"
          onClick={() => setTagging(true)}
          className="flex h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink max-md:h-10 max-md:text-[14px]"
        >
          <PersonGlyph />
          {tagged.length > 0 ? 'Edit tags' : 'Tag on the photo'}
        </button>
      </div>
    ) : media.length > 0 ? (
      <Chips
        values={media[0]!.tags.map((t) => t.handle)}
        onChange={(handles) =>
          setMedia([
            { ...media[0]!, tags: handles.map((handle) => ({ handle, at: null })) },
            ...media.slice(1),
          ])
        }
        placeholder="@account"
        max={TAG_MAX}
        normalize={handleOf}
        options={people.all}
        idle={people.idle}
        limit={PEOPLE_LIMIT}
        onRename={people.rename}
        mark={people.mark}
        onPicked={(handle) => noteUsed(brand.id, handle, faceOf(handle))}
        faceOf={faceOf}
      />
    ) : (
      <span className="flex h-9 items-center text-[13px] text-ink-4 max-md:h-auto">
        Add the photo or video first.
      </span>
    ),
    collab: (
      // Instagram's Collab posts are the only collaborators a post takes, so its people are offered.
      // An account typed that is nowhere yet is saved as the brand's, for its next post.
      <Chips
        values={details.collab}
        onChange={(collab) => setDetails({ ...details, collab })}
        placeholder={`@account, up to ${COLLAB_MAX}`}
        label="Collaborators"
        // Under the caption and the media: its list opens down, never over them.
        scroll
        max={COLLAB_MAX}
        normalize={handleOf}
        options={people.all}
        idle={people.idle}
        limit={PEOPLE_LIMIT}
        onRename={people.rename}
        mark={people.mark}
        onPicked={(handle, known) => {
          noteUsed(brand.id, handle, faceOf(handle))
          if (!known && !saved.some((h) => h.toLowerCase() === handle.toLowerCase())) {
            addCollaborator(brand.id, 'ig', handle)
          }
        }}
        faceOf={faceOf}
      />
    ),
  }
  // A collaborator is an invite: each account accepts it in Instagram before its name shows.
  const collabNote =
    details.collab.length > 0 ? (
      <p className="text-[12.5px] leading-[1.45] text-ink-3 max-md:text-[13.5px]">
        Instagram invites them when the post goes out. Each name shows on the post once that account
        accepts.
      </p>
    ) : null
  return (
    <section aria-label={part === 'main' ? 'Details' : 'More details'} className="flex flex-col">
      {/* Label beside the field on a desktop; above it on a phone. */}
      <div className="flex flex-col">
        {shown.map((r) => (
          <div
            key={r.key}
            className={`grid grid-cols-[132px_minmax(0,1fr)] items-start gap-3 border-b border-(--cal-line) py-3 first:pt-0 max-md:grid-cols-1 max-md:gap-1.5 max-md:py-4 ${part === 'main' ? 'last:border-b-0 last:pb-0' : ''}`}
          >
            <span className="flex items-center gap-1.5 pt-1.5 text-[13px] max-md:pt-0 max-md:text-[14px]">
              {r.label}
              {/* A detail only one platform takes carries that platform's logo. */}
              {DETAIL_ON[r.key].length === 1 && <OnlyOn channel={DETAIL_ON[r.key][0]!} />}
            </span>
            <div className="flex min-w-0 flex-col gap-1.5">
              {control[r.key]}
              {r.key === 'collab' && collabNote}
              {/* Instagram tags and invites public accounts only: a hint, never a block. */}
              {r.key === 'collab' && <PublicNote brandId={brand.id} handles={details.collab} />}
              {/* While the tag editor is open, it shows the line itself. */}
              {r.key === 'tags' && !tagging && <PublicNote brandId={brand.id} handles={tagged} />}
              {r.key === 'tags' && !tagging && removed.length > 0 && (
                <RemovedNote handles={removed} align="start" />
              )}
            </div>
          </div>
        ))}
        {part === 'rest' && (
          <>
            {/* The Graph API takes no AI label: on the core the switch would send nothing. */}
            {!remote && (
              <div className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-3 border-b border-(--cal-line) py-3 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:py-4">
                <span className="text-[13px] max-md:text-[14px]">AI-generated label</span>
                <span className="flex max-md:justify-end">
                  <Switch
                    label="AI-generated label"
                    checked={details.aiLabel}
                    onChange={(aiLabel) => setDetails({ ...details, aiLabel })}
                  />
                </span>
              </div>
            )}
            <div className="grid grid-cols-[132px_minmax(0,1fr)] items-start gap-3 border-b border-(--cal-line) py-3 max-md:grid-cols-1 max-md:gap-1.5 max-md:py-4">
              <span className="pt-1.5 text-[13px] max-md:pt-0 max-md:text-[14px]">Labels</span>
              <Chips
                values={labels}
                onChange={setLabels}
                placeholder={remote ? '' : 'e.g. TMP_Wine, F1 weekend'}
                options={labelsOf(brand.id)}
              />
            </div>
          </>
        )}
      </div>
      {tagging && (
        <TagEditor
          phone={phone}
          media={media}
          setMedia={setMedia}
          onClose={() => setTagging(false)}
        />
      )}
    </section>
  )
}

function PersonGlyph({ size = 11 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="2" />
      <path d="M4 21c1.2-4 4.3-6 8-6s6.8 2 8 6" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

/**
 * Tags placed on the photos: a tap on a spot asks for the account there, and a tag's cross takes
 * it off. The photo shows as it will post (its crop, or its own shape), so a tag's spot is where
 * Instagram puts it. Each change is kept at once; Done only closes.
 */
function TagEditor({
  phone,
  media,
  setMedia,
  onClose,
}: {
  phone: boolean
  media: Shot[]
  setMedia: (m: Shot[]) => void
  onClose: () => void
}) {
  const photos = media.flatMap((m, i) => (isVideo(m.src) ? [] : [i]))
  const [index, setIndex] = React.useState(photos[0]!)
  const [pending, setPending] = React.useState<{ x: number; y: number } | null>(null)
  const [typed, setTyped] = React.useState('')
  const form = React.useRef<HTMLFormElement>(null)
  const brandId = useBrand().brand.id
  const people = usePeople(brandId)
  const faceOf = useFaceOf(brandId)
  const shot = media[index]!
  // The photo as Instagram shows it (`feedFrames`): a tag's spot is a fraction of that part, and
  // only that part can be tapped. Until the photo is measured, nothing can be placed on a guess.
  const ready = shot.shown !== undefined
  const ratio = shot.shown ? boxRatio(shot.shown.box, shot.shown.photo) : 4 / 5
  // The account box takes the typing as soon as it opens at the tapped spot.
  React.useEffect(() => {
    if (pending) form.current?.querySelector('input')?.focus()
  }, [pending])
  const full = shot.tags.length >= TAG_MAX

  function place(e: React.PointerEvent<HTMLDivElement>) {
    if (full || !ready) return
    const r = e.currentTarget.getBoundingClientRect()
    const inside = (v: number) => Math.min(1, Math.max(0, v))
    setPending({
      x: inside((e.clientX - r.left) / r.width),
      y: inside((e.clientY - r.top) / r.height),
    })
    setTyped('')
  }
  function keep(handle = handleOf(typed)) {
    if (!pending || !handle || !shot.shown) return
    const tags = [...shot.tags.filter((t) => t.handle !== handle), { handle, at: pending }]
    setMedia(media.map((m, i) => (i === index ? { ...m, tags, tagBox: shot.shown!.box } : m)))
    setPending(null)
  }
  // The line about tags a crop took off is said once: it goes when the editor closes.
  function close() {
    if (media.some((m) => m.removed)) setMedia(media.map(({ removed: _r, ...m }) => m))
    onClose()
  }
  function untag(handle: string) {
    const tags = shot.tags.filter((t) => t.handle !== handle)
    setMedia(media.map((m, i) => (i === index ? { ...m, tags } : m)))
  }
  // A tag's arrow points at its spot; its label, near an edge, is held inside the photo: beside
  // a side edge it slides in, and near the bottom it sits above the arrow (`TAG_LOW`).
  const anchor = (x: number) => `${Math.min(80, Math.max(20, x * 100))}%`
  const arrowAt = (at: { x: number; y: number }) => ({
    left: `${at.x * 100}%`,
    top: at.y > TAG_LOW ? `calc(${at.y * 100}% - 5px)` : `${at.y * 100}%`,
  })
  const labelAt = (at: { x: number; y: number }) => ({
    left: anchor(at.x),
    top: at.y > TAG_LOW ? `calc(${at.y * 100}% - 5px)` : `calc(${at.y * 100}% + 5px)`,
    ...(at.y > TAG_LOW && { translate: '-50% -100%' }),
  })
  const arrowClass = (at: { x: number; y: number }, colour: 'black' | 'page') =>
    at.y > TAG_LOW
      ? `border-t-[5px] ${colour === 'black' ? 'border-t-black/80' : 'border-t-page'}`
      : `border-b-[5px] ${colour === 'black' ? 'border-b-black/80' : 'border-b-page'}`

  const body = (
    // The list of accounts stays inside this part of the dialog, clear of Done (`usePlace`).
    <div data-suggest-bounds className="flex flex-col gap-3">
      <div
        role="img"
        aria-label="The photo: tap where someone is to tag them"
        onPointerUp={place}
        style={{ aspectRatio: ratio, maxWidth: `min(340px, ${Math.round(425 * ratio)}px)` }}
        className={`relative mx-auto w-full overflow-hidden rounded-[12px] bg-tile select-none ${full || !ready ? '' : 'cursor-crosshair'}`}
      >
        <ShotView shot={shot} sizes="680px" />
        {shot.tags.map(
          (t) =>
            t.at && (
              <React.Fragment key={t.handle}>
                <span
                  aria-hidden="true"
                  data-arrow={t.handle}
                  className={`absolute size-0 -translate-x-1/2 border-x-[5px] border-x-transparent ${arrowClass(t.at, 'black')}`}
                  style={arrowAt(t.at)}
                />
                <span
                  onPointerUp={(e) => e.stopPropagation()}
                  className="absolute flex h-7 -translate-x-1/2 items-center gap-1 rounded-[7px] bg-black/80 pr-1 pl-2.5 text-[12px] font-medium text-white"
                  style={labelAt(t.at)}
                >
                  {t.handle.slice(1)}
                  <button
                    type="button"
                    aria-label={`Remove the tag ${t.handle}`}
                    onClick={() => untag(t.handle)}
                    className="flex size-5 items-center justify-center rounded-full text-white/70 hover:text-white"
                  >
                    <CloseIcon />
                  </button>
                </span>
              </React.Fragment>
            ),
        )}
        {pending && (
          <span
            aria-hidden="true"
            className={`absolute size-0 -translate-x-1/2 border-x-[5px] border-x-transparent ${arrowClass(pending, 'page')}`}
            style={arrowAt(pending)}
          />
        )}
        {pending && (
          <span
            onPointerUp={(e) => e.stopPropagation()}
            className="absolute -translate-x-1/2"
            style={labelAt(pending)}
          >
            <form
              ref={form}
              onSubmit={(e) => {
                e.preventDefault()
                keep()
              }}
              className="flex h-9 items-center gap-1 rounded-[9px] bg-page pr-1 pl-2.5 shadow-pop"
            >
              <Combobox
                value={typed}
                onChange={setTyped}
                options={people.all.filter((o) => !shot.tags.some((t) => t.handle === o.value))}
                idle={people.idle.filter((o) => !shot.tags.some((t) => t.handle === o.value))}
                limit={PEOPLE_LIMIT}
                onRename={people.rename}
                mark={people.mark}
                create={handleOf}
                anchor={form}
                onPick={(handle) => {
                  noteUsed(brandId, handle, faceOf(handle))
                  keep(handle)
                }}
                placeholder="@account"
                aria-label="Account to tag"
                className="w-[120px] bg-transparent text-[13px] outline-none placeholder:text-ink-5"
              />
              <button
                type="submit"
                className="h-7 rounded-[7px] bg-ink px-2.5 text-[12px] font-medium text-page"
              >
                Tag
              </button>
            </form>
          </span>
        )}
      </div>
      <p className="text-center text-[13px] text-ink-3">
        {full
          ? `${TAG_MAX} tags is the most a photo takes.`
          : 'Tap the photo where someone is to tag them.'}
      </p>
      {shot.removed && <RemovedNote handles={shot.removed} />}
      <div className="text-center">
        <PublicNote brandId={brandId} handles={shot.tags.map((t) => t.handle)} />
      </div>
      {photos.length > 1 && (
        <div className={`flex justify-center gap-1.5 ${STRIP}`}>
          {photos.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Photo ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => {
                setIndex(i)
                setPending(null)
              }}
              className={`relative block h-[60px] w-[48px] shrink-0 overflow-hidden rounded-[8px] bg-tile transition-shadow ${i === index ? 'shadow-[0_0_0_2px_var(--page),0_0_0_4px_var(--ink)]' : 'opacity-70'}`}
            >
              <ShotView shot={media[i]!} sizes="120px" />
              {media[i]!.tags.length > 0 && (
                <span className="absolute right-1 bottom-1 rounded-full bg-black/60 px-1 text-[12px] text-white">
                  {media[i]!.tags.length}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
  if (phone) {
    return (
      <Sheet title="Tag people" onClose={close}>
        {body}
      </Sheet>
    )
  }
  return (
    <Dialog title="Tag people" onClose={close}>
      {body}
      <div className="flex justify-end pt-4">
        <button
          type="button"
          onClick={close}
          className="bb-press h-10 rounded-full bg-ink px-5 text-[13px] font-medium text-page"
        >
          Done
        </button>
      </div>
    </Dialog>
  )
}

/**
 * A save refused only because a media item names `source`: what a core on a pack before 1.20.0
 * answers (`post.edit`'s media items take no other keys). Any other refusal is not this one.
 */
function refusesSource(err: unknown): boolean {
  if (!(err instanceof RemoteError) || err.status !== 400 || err.code !== 'VALIDATION') return false
  const details = Array.isArray(err.details) ? (err.details as unknown[]) : []
  return (
    details.length > 0 &&
    details.every((d) => {
      const e = d as {
        instancePath?: unknown
        keyword?: unknown
        params?: { additionalProperty?: unknown }
      }
      return (
        e.keyword === 'additionalProperties' &&
        e.params?.additionalProperty === 'source' &&
        typeof e.instancePath === 'string' &&
        /^\/media\/\d+$/.test(e.instancePath)
      )
    })
  )
}

/** The longest a save waits for a photo to load, to cut it to what Instagram shows. */
const SAVE_WAIT_MS = 10_000

/** Below this share of the photo's height, a tag's label sits above its arrow, inside the photo. */
const TAG_LOW = 0.8

/** The tags a new crop or frame took off, said once and quietly, so the person can tag again. */
function RemovedNote({
  handles,
  align = 'center',
}: {
  handles: string[]
  align?: 'center' | 'start'
}) {
  const names =
    handles.length === 1 ? handles[0] : `${handles.slice(0, -1).join(', ')} and ${handles.at(-1)}`
  return (
    <p
      role="status"
      className={`text-[12.5px] text-ink-3 max-md:text-[13.5px] ${align === 'center' ? 'text-center' : ''}`}
    >
      {names} {handles.length === 1 ? 'was' : 'were'} outside the new crop and{' '}
      {handles.length === 1 ? 'was' : 'were'} removed.
    </p>
  )
}

/** An account picked for a post: first in the list next time, its picture looked for if new. */
function noteUsed(brandId: string, handle: string, face: ReturnType<FaceOf>) {
  noteRecent(brandId, handle)
  if (!face.picture) awaitPicture()
}

function Chip({
  value,
  face,
  onRemove,
}: {
  value: string
  /** An account's picture, or its initials. */
  face?: { picture?: string; initials: string }
  onRemove: () => void
}) {
  return (
    <span
      className={`flex h-6 items-center gap-1 rounded-full bg-page pr-2 text-[12px] shadow-soft max-md:h-8 max-md:pr-2.5 max-md:text-[13px] ${face ? 'pl-1' : 'pl-2 max-md:pl-2.5'}`}
    >
      {face && (
        <ProfilePicture src={face.picture} size={18} placeholder className="rounded-full">
          <span
            aria-hidden="true"
            className="flex size-[18px] shrink-0 items-center justify-center rounded-full text-[8px] font-semibold"
            style={{ background: 'var(--avatar)', color: 'var(--avatar-ink)' }}
          >
            {face.initials}
          </span>
        </ProfilePicture>
      )}
      {value}
      <button
        type="button"
        aria-label={`Remove ${value}`}
        onClick={onRemove}
        className="text-ink-4 hover:text-ink"
      >
        <CloseIcon />
      </button>
    </span>
  )
}

/**
 * Values as chips; type and pick one of the brand's `options`, or press Enter to add what was
 * typed. `normalize` spells a value as it is kept.
 */
function Chips({
  values,
  onChange,
  placeholder,
  label = placeholder,
  max,
  normalize = (v) => v.trim(),
  options,
  idle,
  limit,
  onRename,
  mark,
  onPicked,
  scroll,
  faceOf,
}: {
  values: string[]
  onChange: (v: string[]) => void
  placeholder: string
  label?: string
  max?: number
  normalize?: (typed: string) => string
  options: Suggestion[]
  /** What the list shows before anything is typed (`Combobox`). */
  idle?: Suggestion[]
  limit?: number
  onRename?: (handle: string, name: string | null) => void
  mark?: (brandId: string) => React.ReactNode
  /** After a value is added: whether it was one of the options, or typed. */
  onPicked?: (value: string, known: boolean) => void
  /** The page may scroll for the list to open under the field (`Combobox`). */
  scroll?: boolean
  /** For accounts: each chip shows its picture. */
  faceOf?: FaceOf
}) {
  const [draft, setDraft] = React.useState('')
  const box = React.useRef<HTMLDivElement>(null)
  return (
    <div
      ref={box}
      className="flex min-h-9 flex-wrap items-center gap-1.5 rounded-[10px] bg-surface-2 px-2 py-1.5 focus-within:bg-surface max-md:min-h-11"
    >
      {values.map((v) => (
        <Chip
          key={v}
          value={v}
          face={faceOf?.(v)}
          onRemove={() => onChange(values.filter((x) => x !== v))}
        />
      ))}
      {(max === undefined || values.length < max) && (
        <Combobox
          value={draft}
          onChange={setDraft}
          options={options.filter((o) => !values.includes(o.value))}
          idle={idle?.filter((o) => !values.includes(o.value))}
          limit={limit}
          onRename={onRename}
          mark={mark}
          create={normalize}
          anchor={box}
          scroll={scroll}
          onPick={(value, option) => {
            if (!values.includes(value)) {
              onChange([...values, value])
              onPicked?.(value, option !== undefined)
            }
            setDraft('')
          }}
          placeholder={values.length ? '' : placeholder}
          aria-label={label}
          className="min-w-[120px] flex-1 bg-transparent px-1 text-[13px] outline-none placeholder:text-ink-5"
        />
      )}
    </div>
  )
}

// ── More options ─────────────────────────────────────────────────────────────────────────────

/**
 * What a post rarely needs, in one place: the details (location, first comment, people, labels)
 * and each ticked account's own settings. The desktop folds it under one row; the phone opens it
 * in one sheet.
 */
function MoreOptions({
  onPerAccount,
  api,
  details,
  setDetails,
  labels,
  setLabels,
  media,
  setMedia,
  extra,
  setExtra,
}: {
  api: PublishDraftApi
  details: DetailState
  setDetails: (d: DetailState) => void
  labels: string[]
  setLabels: (l: string[]) => void
  media: Shot[]
  setMedia: (m: Shot[]) => void
  extra: Extra
  setExtra: (e: Extra) => void
  /** Turns on a caption per account; absent where it is not offered or is on already. */
  onPerAccount?: () => void
}) {
  return (
    <div className="flex flex-col">
      <Details
        api={api}
        details={details}
        setDetails={setDetails}
        labels={labels}
        setLabels={setLabels}
        media={media}
        setMedia={setMedia}
        part="rest"
      />
      {onPerAccount && (
        <div className="grid grid-cols-[132px_minmax(0,1fr)] items-center gap-3 border-b border-(--cal-line) py-3 max-md:grid-cols-1 max-md:gap-1.5 max-md:py-4">
          <span className="text-[13px] max-md:text-[14px]">Caption</span>
          <span>
            <button
              type="button"
              onClick={onPerAccount}
              className="flex h-8 items-center rounded-full bg-surface px-3 text-[13px] font-medium text-ink-2 transition-colors hover:bg-paper hover:text-ink max-md:h-10 max-md:text-[14px]"
            >
              Different caption per account
            </button>
          </span>
        </div>
      )}
      {activeChannels(api.draft).length > 0 && (
        <PerAccount api={api} extra={extra} setExtra={setExtra} />
      )}
    </div>
  )
}

/** The card under the caption for the details in view; none when the accounts take none. */
function KeyDetails({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-page px-6 py-5 shadow-[0_0_0_1px_var(--line)] empty:hidden max-md:rounded-none max-md:bg-transparent max-md:p-0 max-md:shadow-none">
      {children}
    </div>
  )
}

/** The row the desktop folds More options under: shut until it is needed or opened. */
function MoreCard({
  summary,
  needs,
  children,
}: {
  summary: string
  /** An account inside still needs an answer: the row says so, and starts open. */
  needs: boolean
  children: React.ReactNode
}) {
  const [open, setOpen] = React.useState(needs)
  // An account ticked later that needs an answer opens the row too.
  const [seen, setSeen] = React.useState(needs)
  if (needs !== seen) {
    setSeen(needs)
    if (needs) setOpen(true)
  }
  return (
    <section
      aria-label="More options"
      className="flex flex-col rounded-[18px] bg-page px-6 shadow-[0_0_0_1px_var(--line)]"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[56px] w-full items-center gap-3 text-left"
      >
        <span className="text-[14px] font-medium">More options</span>
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] text-ink-3">
          {needs && <span className="size-1.5 shrink-0 rounded-full bg-ink" />}
          <span className="truncate">{summary}</span>
        </span>
        <ChevronIcon open={open} size={10} />
      </button>
      {/* Shut, nothing inside is seen or pressed (`Fold`); what was typed in it stays. */}
      <Fold className="grid-cols-[minmax(0,1fr)]" open={open}>
        <div className="pb-5">{children}</div>
      </Fold>
    </section>
  )
}

/** What is set inside More options, in a few words: the people tagged, else the labels. */
function moreSummary(draft: Draft, labels: string[], media: Shot[]) {
  const active = activeChannels(draft)
  const onIg = active.some((c) => c.key === 'ig') && draft.format !== 'story'
  const tagCount = onIg ? taggedIn(media).length : 0
  return [tagCount > 0 ? `${tagCount} tagged` : ''].filter(Boolean).join(' · ') || labels.join(', ')
}

// ── Per-account settings ─────────────────────────────────────────────────────────────────────

interface Extra {
  ytVisibility: string
  fbAudience: string
  liVisibility: string
  igShareToFeed: boolean
  ttSound: Sound
}

/** Each ticked account's settings in a line, and whether it still needs an answer. */
function summaryOf(
  draft: Draft,
  extra: Extra,
): Record<ChannelKey, { text: string; needs: boolean }> {
  return {
    // On the core TikTok gets only a draft in the inbox: nothing below reaches it.
    tt: remote
      ? { text: 'Sent as a draft', needs: false }
      : {
          text: !draft.privacy
            ? 'Who can watch?'
            : extra.ttSound === 'library'
              ? `${draft.privacy} · sound added in TikTok`
              : `${draft.privacy} · interactions ${Object.values(draft.interactions).some(Boolean) ? 'on' : 'off'}`,
          needs:
            draft.privacy === null || (draft.promo.on && !draft.promo.own && !draft.promo.paid),
        },
    yt: {
      text: `${extra.ytVisibility} · ${draft.madeForKids ? 'Made for kids' : 'Not for kids'}`,
      needs: false,
    },
    // On the core a Page post goes to the Page's whole audience: nothing to choose.
    fb: { text: remote ? 'Page post' : `Audience: ${extra.fbAudience}`, needs: false },
    li: { text: `Visible to ${extra.liVisibility.toLowerCase()}`, needs: false },
    ig: {
      text:
        draft.format === 'reel'
          ? extra.igShareToFeed
            ? 'Reel also shown in the feed'
            : 'Reels tab only'
          : draft.format === 'story'
            ? 'Story'
            : 'Feed post',
      needs: false,
    },
  }
}

/**
 * What one platform alone needs, a row per ticked account; a row that needs an answer says so.
 */
function PerAccount({
  api,
  extra,
  setExtra,
}: {
  api: PublishDraftApi
  extra: Extra
  setExtra: (e: Extra) => void
}) {
  const { draft } = api
  const active = activeChannels(draft)
  const summary = summaryOf(draft, extra)
  const needing = active.find((c) => summary[c.key].needs)?.key ?? null
  const [open, setOpen] = React.useState<ChannelKey | null>(needing)
  // An account ticked later that needs an answer opens its row too.
  const [seen, setSeen] = React.useState(needing)
  if (needing !== seen) {
    setSeen(needing)
    if (needing) setOpen(needing)
  }

  return (
    <section aria-label="Per account" className="flex flex-col">
      <div className="flex flex-col">
        {active.map((c) => {
          const s = summary[c.key]
          const on = open === c.key
          // A row with nothing to set is a line, not a fold: a Page post on the core, a feed post.
          const bare = (remote && c.key === 'fb') || (c.key === 'ig' && draft.format === 'carousel')
          if (bare) {
            return (
              <div
                key={c.key}
                className="flex min-h-12 items-center gap-3 border-b border-(--cal-line) last:border-b-0"
              >
                <PlatformLogo platform={c.key} size={14} />
                <span className="text-[14px] font-medium">{c.name}</span>
                <span className="flex-1 text-[13px] text-ink-3">{s.text}</span>
              </div>
            )
          }
          return (
            <div key={c.key} className="border-b border-(--cal-line) last:border-b-0">
              <button
                type="button"
                aria-expanded={on}
                onClick={() => setOpen(on ? null : c.key)}
                className="flex min-h-12 w-full items-center gap-3 text-left"
              >
                <PlatformLogo platform={c.key} size={14} />
                <span className="text-[14px] font-medium">{c.name}</span>
                <span className="flex flex-1 items-center gap-1.5 text-[13px] text-ink-3">
                  {s.needs && <span className="size-1.5 rounded-full bg-ink" />}
                  {s.text}
                </span>
                <ChevronIcon open={on} size={9} />
              </button>
              <Fold className="grid-cols-[minmax(0,1fr)]" open={on}>
                <div className="pb-4 pl-[26px]">
                  {c.key === 'tt' && remote ? (
                    <p className="text-[13px] leading-[1.45] text-ink-3 max-md:text-[14px]">
                      TikTok gets the video as a draft in the account’s inbox. The caption, sound
                      and who can watch are set in the TikTok app.
                    </p>
                  ) : c.key === 'tt' ? (
                    <TikTokRows api={api} extra={extra} setExtra={setExtra} />
                  ) : c.key === 'yt' ? (
                    <Rows
                      rows={[
                        {
                          label: 'Made for kids',
                          control: (
                            <Choice
                              value={draft.madeForKids ? 'Yes' : 'No'}
                              options={['No', 'Yes']}
                              onChange={(v) => api.update({ madeForKids: v === 'Yes' })}
                            />
                          ),
                        },
                        {
                          label: 'Visibility',
                          control: (
                            <Choice
                              value={extra.ytVisibility}
                              options={['Public', 'Unlisted', 'Private']}
                              onChange={(v) => setExtra({ ...extra, ytVisibility: v })}
                            />
                          ),
                        },
                      ]}
                    />
                  ) : c.key === 'fb' ? (
                    <Rows
                      rows={[
                        {
                          label: 'Who sees it in the feed',
                          control: (
                            <Choice
                              value={extra.fbAudience}
                              options={['Everyone', 'Singapore only']}
                              onChange={(v) => setExtra({ ...extra, fbAudience: v })}
                            />
                          ),
                        },
                      ]}
                    />
                  ) : c.key === 'li' ? (
                    <Rows
                      rows={[
                        {
                          label: 'Visibility',
                          control: (
                            <Choice
                              value={extra.liVisibility}
                              options={['Anyone', 'Followers']}
                              onChange={(v) => setExtra({ ...extra, liVisibility: v })}
                            />
                          ),
                        },
                      ]}
                    />
                  ) : (
                    <Rows
                      rows={
                        draft.format === 'reel'
                          ? [
                              {
                                label: 'Also show in the feed',
                                control: (
                                  <Switch
                                    label="Also show in the feed"
                                    checked={extra.igShareToFeed}
                                    onChange={(v) => setExtra({ ...extra, igShareToFeed: v })}
                                  />
                                ),
                              },
                            ]
                          : []
                      }
                      note={
                        draft.format === 'story'
                          ? 'Instagram cannot add stickers or links to a Story through its API: if this one needs them, the team gets a reminder to post it from the phone.'
                          : undefined
                      }
                    />
                  )}
                </div>
              </Fold>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** A small logo that says a detail goes to one platform only: "Instagram only". */
function OnlyOn({ channel }: { channel: ChannelKey }) {
  const name = `${NAME[channel]} only`
  return (
    <span role="img" aria-label={name} title={name} className="flex text-ink-3">
      <PlatformLogo platform={channel} size={12} />
    </span>
  )
}

function Rows({
  rows,
  note,
}: {
  rows: Array<{ label: string; control: React.ReactNode }>
  note?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r) => (
        <div
          key={r.label}
          className="flex min-h-10 items-center justify-between gap-4 max-md:min-h-12"
        >
          <span className="text-[13px] text-ink-2 max-md:text-[14px]">{r.label}</span>
          {r.control}
        </div>
      ))}
      {note && <p className="text-[13px] leading-[1.45] text-ink-4">{note}</p>}
    </div>
  )
}

function Choice({
  value,
  options,
  onChange,
}: {
  value: string
  options: string[]
  onChange: (v: string) => void
}) {
  return (
    <span className="flex gap-1 rounded-full bg-surface p-[3px]">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={`h-7 rounded-full px-3 text-[13px] font-medium transition-colors max-md:h-9 ${o === value ? 'bg-page text-ink shadow-soft' : 'text-ink-3 hover:text-ink'}`}
        >
          {o}
        </button>
      ))}
    </span>
  )
}

/**
 * TikTok's own questions: who can watch starts on Everyone, then the sound, the interactions and
 * whether the video is commercial content; the consent line sits under them. Changed answers can
 * be kept as the brand's start for its next posts, so nobody has to check them every time.
 */
function TikTokRows({
  api,
  extra,
  setExtra,
}: {
  api: PublishDraftApi
  extra: Extra
  setExtra: (e: Extra) => void
}) {
  const { draft, update } = api
  const { brand } = useBrand()
  const current: TikTokDefault = { ...tiktokSettings(draft), sound: extra.ttSound }
  // What a new post starts on: the brand's saved answers, or the model's own.
  const [start, setStart] = React.useState<TikTokDefault>(
    () =>
      tiktokDefault(brand.id) ?? {
        ...tiktokSettings(initialDraft({ format: draft.format, hook: '', caption: '' })),
        sound: 'own',
      },
  )
  const asStart = JSON.stringify(current) === JSON.stringify(start)
  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-3 max-md:min-h-12">
        <span className="flex items-center gap-2 text-[13px] text-ink-2 max-md:text-[14px]">
          {draft.privacy === null && <span className="size-1.5 rounded-full bg-ink" />}
          Who can watch
        </span>
        <div className={`max-md:w-full ${TAP}`}>
          <Segmented
            label="Who can watch on TikTok"
            pill
            options={PRIVACY.map((p) => ({ value: p, label: p }))}
            value={draft.privacy}
            onChange={(privacy) => update({ privacy })}
          />
        </div>
      </div>
      <div className="flex min-h-10 items-center justify-between gap-3 max-md:min-h-12">
        <span className="text-[13px] text-ink-2 max-md:text-[14px]">Sound</span>
        <Choice
          value={extra.ttSound === 'own' ? 'In the video' : 'From TikTok'}
          options={['In the video', 'From TikTok']}
          onChange={(v) =>
            setExtra({ ...extra, ttSound: v === 'In the video' ? 'own' : 'library' })
          }
        />
      </div>
      {extra.ttSound === 'library' && (
        <p className="-mt-1 text-[13px] leading-[1.45] text-ink-4">
          At the time, the video lands in the TikTok inbox: pick a song from the library there and
          post.
        </p>
      )}
      {(
        [
          ['comments', 'Allow comments'],
          ['duet', 'Allow Duet'],
          ['stitch', 'Allow Stitch'],
        ] as const
      ).map(([key, label]) => (
        <div key={key} className="flex min-h-9 items-center justify-between gap-3 max-md:min-h-12">
          <span className="text-[13px] text-ink-2 max-md:text-[14px]">{label}</span>
          <Switch
            label={label}
            checked={draft.interactions[key]}
            onChange={(v) => update({ interactions: { ...draft.interactions, [key]: v } })}
          />
        </div>
      ))}
      <div className="flex min-h-9 items-center justify-between gap-3 max-md:min-h-12">
        <span className="text-[13px] text-ink-2 max-md:text-[14px]">Commercial content</span>
        <Switch
          label="Commercial content"
          checked={draft.promo.on}
          onChange={(v) => update({ promo: { ...draft.promo, on: v } })}
        />
      </div>
      <Fold className="grid-cols-[minmax(0,1fr)]" open={draft.promo.on}>
        <div className="flex gap-2 pb-1">
          {(
            [
              ['own', 'Your brand'],
              ['paid', 'Paid partnership'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="checkbox"
              aria-checked={draft.promo[key]}
              onClick={() => update({ promo: { ...draft.promo, [key]: !draft.promo[key] } })}
              className={`h-8 rounded-full px-3.5 text-[13px] font-medium max-md:h-10 ${draft.promo[key] ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:text-ink'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </Fold>
      <p className="text-[13px] leading-[1.45] text-ink-4">{tiktokConsent(draft)}</p>
      {!asStart ? (
        <button
          type="button"
          onClick={() => {
            saveTikTokDefault(brand.id, current)
            setStart(current)
          }}
          className="h-8 self-start text-[13px] font-medium text-ink-3 underline-offset-2 transition-colors hover:text-ink hover:underline max-md:h-10 max-md:text-[14px]"
        >
          Save as {brand.name} default
        </button>
      ) : (
        tiktokDefault(brand.id) && (
          <span className="flex h-8 items-center gap-1.5 text-[13px] text-ink-4 max-md:h-10 max-md:text-[14px]">
            <CheckIcon size={9} />
            {brand.name} default
          </span>
        )
      )}
    </div>
  )
}

// ── When ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Any other day, opened from the When panel's calendar icon: one-click picks (today, tomorrow,
 * the week's best day at the best time), then a month. A pick closes it.
 */
function WhenCard({
  date,
  setDate,
  time,
  setTime,
  onDone,
  freeDay,
}: {
  date: string
  setDate: (d: string) => void
  time: string
  setTime: (t: string) => void
  /** A day or a quick pick closes the card. */
  onDone?: () => void
  /** The first day from a day on that the post can take: a Story steps past days with one. */
  freeDay?: (day: string) => string
}) {
  const { brand, times, weeks } = useBrand()
  const today = brandToday(brand.id)
  const slot = nextSlot(brand.id, times)
  const bestHour = times?.best ?? '18:00'
  // The common answers in one click: today, tomorrow, and the best day of the coming week. A
  // Story steps past a day that has one, and the chip names the day it lands on.
  const free = freeDay ?? ((d: string) => d)
  const tomorrow = addDays(today, 1)
  const quick = [
    ...(slot.date === today
      ? [{ date: free(today), time: free(today) === today ? slot.time : bestHour }]
      : []),
    { date: free(tomorrow), time: bestHour },
    ...(times
      ? [
          Array.from({ length: 6 }, (_, i) => addDays(today, i + 2)).reduce((top, d) =>
            (times.days[weekdayOf(d)] ?? 0) > (times.days[weekdayOf(top)] ?? 0) ? d : top,
          ),
        ].map((d) => ({ date: free(d), time: bestHour }))
      : []),
  ]
    .filter((q, i, all) => all.findIndex((x) => x.date === q.date) === i)
    .map((q) => ({
      ...q,
      label: q.date === today ? 'Today' : q.date === tomorrow ? 'Tomorrow' : dayLabel(q.date),
    }))
  const pick = (d: string, t: string) => {
    setDate(d)
    setTime(t)
    onDone?.()
  }
  const pages = useMonthPages(weeks, date)
  const { setPage, reveal } = pages
  // A day picked elsewhere (the best time) turns to its month; only a new day does, so a page
  // turned by hand stays put when the calendar reloads.
  const [shownDate, setShownDate] = React.useState(date)
  if (shownDate !== date) {
    setShownDate(date)
    reveal(date)
  }
  return (
    <section aria-label="When" className="flex flex-col gap-4">
      <div className="flex flex-col">
        <div className={`flex flex-wrap items-center gap-2 pb-4 ${STRIP}`}>
          {quick.map((q) => {
            const on = q.date === date && q.time === time
            return (
              <button
                key={q.label}
                type="button"
                aria-pressed={on}
                onClick={() => pick(q.date, q.time)}
                className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-colors max-md:h-10 ${on ? 'bg-ink text-page' : 'bg-surface text-ink-2 hover:bg-paper hover:text-ink'}`}
              >
                {q.label} {q.time}
              </button>
            )
          })}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex min-h-6 items-center justify-between">
            <span className="text-[13px] font-medium">{pages.title}</span>
            <MonthArrows count={pages.count} page={pages.page} setPage={setPage} />
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={i} className="text-[13px] text-ink-4">
                {d}
              </span>
            ))}
            {pages.days.map((d) => {
              // Today is open for a time later today; the chart greys the hours gone. Past
              // is by the brand's own clock, as the blockers read it.
              const disabled = d.date < today
              const on = d.date === date
              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={disabled}
                  aria-pressed={on}
                  onClick={() => {
                    setDate(d.date)
                    onDone?.()
                  }}
                  className={`relative flex h-9 items-center justify-center rounded-[9px] text-[13px] tabular-nums transition-colors max-md:h-10 max-md:text-[14px] ${on ? 'bg-ink text-page' : disabled ? 'text-ink-5' : d.outside ? 'text-ink-4 hover:bg-surface' : 'text-ink hover:bg-surface'}`}
                >
                  {dayNumber(d.date)}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * A button that opens the day and the time in a dialog over the page; Done or a click outside
 * closes it.
 */
function WhenField({
  children,
  className,
  label,
  ariaLabel,
}: {
  children: (close: () => void) => React.ReactNode
  className: string
  label: React.ReactNode
  ariaLabel: string
}) {
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        aria-label={ariaLabel}
        className={className}
      >
        {label}
      </button>
      {open && (
        <Dialog title="When" onClose={() => setOpen(false)} wide>
          {children(() => setOpen(false))}
          <div className="flex justify-end pt-4">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="bb-press h-10 rounded-full bg-ink px-5 text-[13px] font-medium text-page"
            >
              Done
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/**
 * The post's quiet menu: Unschedule takes a scheduled or failed post back to a draft, Delete takes
 * it off the calendar after one question asked in the menu itself, never in a browser dialog.
 */
function PostMenu({
  onUnschedule,
  onDelete,
  ideaBack,
}: {
  onUnschedule?: () => void
  onDelete: () => void
  /** The post came from an idea: the idea goes back on its day. */
  ideaBack: boolean
}) {
  const [open, setOpen] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const root = React.useRef<HTMLSpanElement>(null)
  const button = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (!open) return
    const opener = button.current
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    // Escape closes; Up and Down step through the items, round the ends.
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return setOpen(false)
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      const items = [...(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
      if (items.length === 0) return
      e.preventDefault()
      const at = items.indexOf(document.activeElement as HTMLElement)
      const step = e.key === 'ArrowDown' ? 1 : -1
      items[(at + step + items.length) % items.length]!.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key)
      setAsking(false)
      opener?.focus()
    }
  }, [open])
  // The question takes the focus to Cancel, the safe answer.
  const cancel = React.useRef<HTMLButtonElement>(null)
  React.useEffect(() => {
    if (asking) cancel.current?.focus()
  }, [asking])
  const item =
    'flex h-9 w-full items-center rounded-[8px] px-3 text-left text-[14px] transition-colors hover:bg-surface max-md:h-11'
  return (
    <span ref={root} className="relative flex shrink-0">
      <button
        ref={button}
        type="button"
        aria-label="Post actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex size-9 items-center justify-center rounded-full text-ink-3 transition-colors hover:bg-surface hover:text-ink max-md:size-11"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <circle cx="3" cy="7" r="1.3" />
          <circle cx="7" cy="7" r="1.3" />
          <circle cx="11" cy="7" r="1.3" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Post actions"
          className="bb-menu absolute top-[calc(100%+6px)] right-0 z-30 w-[240px] rounded-[12px] bg-page p-1 shadow-pop ring-1 ring-(--cal-line)"
        >
          {asking ? (
            <div className="flex flex-col gap-3 p-2">
              <span className="text-[14px] leading-[1.4] text-ink">
                Delete this post?
                <span className="block text-[13px] text-ink-3">
                  {ideaBack ? 'Its idea goes back on its day.' : 'This cannot be undone.'}
                </span>
              </span>
              <span className="flex justify-end gap-2">
                <button
                  ref={cancel}
                  type="button"
                  role="menuitem"
                  onClick={() => setAsking(false)}
                  className="h-9 rounded-full px-3 text-[13px] font-medium text-ink-2 hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    onDelete()
                  }}
                  className="bb-press h-9 rounded-full bg-fail px-4 text-[13px] font-medium text-page"
                >
                  Delete
                </button>
              </span>
            </div>
          ) : (
            <>
              {onUnschedule && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    onUnschedule()
                  }}
                  className={item}
                >
                  Unschedule
                </button>
              )}
              <button
                type="button"
                role="menuitem"
                onClick={() => setAsking(true)}
                className={`${item} text-fail-ink`}
              >
                Delete…
              </button>
            </>
          )}
        </div>
      )}
    </span>
  )
}

function ClockGlyph() {
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="5.6" stroke="currentColor" strokeWidth="1.3" />
      <path d="M7 4.2V7l1.9 1.3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function CalendarGlyph() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <rect x="1.5" y="2.5" width="9" height="8" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
      <path
        d="M1.5 5h9M4 1.5v2M8 1.5v2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  )
}

/**
 * The time in the answer line, on the 24-hour clock as the chip and the calendar print it. It is
 * typed over: "19:30", "1930" and "7.30pm" all land as 19:30; what is not a time, or is before
 * the calendar's day starts (07:00), goes back to the time it was.
 */
function TimeField({
  time,
  setTime,
  className,
}: {
  time: string
  setTime: (t: string) => void
  className?: string
}) {
  const [typed, setTyped] = React.useState<string | null>(null)
  // Escape blurs too: the blur must then drop the typed text, not keep it.
  const cancelled = React.useRef(false)
  return (
    <input
      aria-label="Post time"
      inputMode="numeric"
      value={typed ?? time}
      onFocus={(e) => {
        setTyped(time)
        e.currentTarget.select()
      }}
      onChange={(e) => setTyped(e.target.value)}
      onBlur={() => {
        const t = typed === null || cancelled.current ? null : parseTime(typed)
        if (t && t >= EARLIEST_POST) setTime(t)
        setTyped(null)
        cancelled.current = false
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          // The field gives the time back; the dialog around it stays open.
          e.stopPropagation()
          cancelled.current = true
        }
        if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur()
      }}
      className={
        className ??
        'h-9 w-[76px] rounded-[10px] bg-surface text-center text-[15px] font-medium tabular-nums outline-none transition-colors hover:bg-paper focus:bg-paper focus-visible:shadow-[0_0_0_2px_var(--ink)] max-md:h-11 max-md:text-[16px]'
      }
    />
  )
}

/** "Instagram, TikTok and YouTube". */
function namesOf(keys: readonly ChannelKey[]): string {
  const names = keys.map((k) => NAME[k])
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/** Each hour the chart draws, 8:00 to 22:00. */
const HOURS = Array.from({ length: 15 }, (_, i) => 8 + i)

/**
 * How good each hour is, 0–1: Insights scores five parts of the day (9, 12, 15, 18 and 21), and an
 * hour between two of them is read off the line between them.
 */
function hourly(parts: number[]): number[] {
  return HOURS.map((h) => {
    const x = (h - 9) / 3
    if (x <= 0) return parts[0]! * (1 + x / 2)
    if (x >= parts.length - 1) return parts.at(-1)! * (1 - (x - parts.length + 1) / 2)
    const i = Math.floor(x)
    return parts[i]! + (parts[i + 1]! - parts[i]!) * (x - i)
  })
}

/**
 * The picked day's hours as bars, the way a map shows how busy a place is. The best hour is green;
 * a bar sets the hour. The bars share one scale across the week, so a quiet day looks quiet.
 */
function DayChart({
  date,
  time,
  setTime,
}: {
  date: string
  time: string
  setTime: (t: string) => void
}) {
  const { brand, times } = useBrand()
  const [hover, setHover] = React.useState<number | null>(null)
  const weekday = weekdayOf(date)
  const weights = times?.days ?? [1, 1, 1, 1, 1, 1, 1]
  const curve = hourly(times?.hours ?? [1, 1, 1, 1, 1])
  const top = Math.max(...weights) * Math.max(...curve)
  const bars = curve.map((v) => (v * (weights[weekday] ?? 1)) / top)
  // The best hour is the brand's best time, the same as the Day view's band; a brand without
  // enough posts with numbers has none to mark.
  const peak = times ? HOURS.indexOf(Number(times.best.slice(0, 2))) : -1
  // A bar picks the hour and keeps the minutes; the quarters beside the label pick the minutes.
  const hour = Number(time.slice(0, 2))
  const minutes = time.slice(3)
  const pad = (n: number) => String(n).padStart(2, '0')
  const at = (h: number) => `${pad(h)}:${minutes}`
  /**
   * What a bar applies: the hour with the minutes kept, or today, in the hour now running, the
   * first quarter still ahead; `null` when the whole hour has gone.
   */
  const timeFor = (h: number) =>
    [at(h), `${pad(h)}:15`, `${pad(h)}:30`, `${pad(h)}:45`].find(
      (t) => !tooSoon(brand.id, date, t),
    ) ?? null

  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label="Post hour" className="flex h-[96px] items-end gap-[3px]">
        {HOURS.map((h, i) => {
          const on = h === hour
          const applies = timeFor(h)
          return (
            <button
              key={h}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={applies === null}
              aria-label={`${applies ?? at(h)}${i === peak ? ', best time' : ''}`}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => {
                // A tap leaves no mouseleave behind: the label goes back to the picked hour.
                setHover(null)
                if (applies === null) return
                setTime(applies)
              }}
              className="group/bar flex h-full flex-1 items-end disabled:cursor-not-allowed"
            >
              <span
                className={`block w-full rounded-t-[4px] transition-opacity ${i === peak ? 'bg-(--insight-5)' : 'bg-ink-5'} ${on ? 'shadow-[0_0_0_1.5px_var(--page),0_0_0_3px_var(--ink)]' : ''} ${applies === null ? 'opacity-15' : on || i === peak ? 'opacity-100' : hover === i ? 'opacity-90' : 'opacity-45'}`}
                style={{ height: `${Math.max(bars[i]! * 100, 4)}%` }}
              />
            </button>
          )
        })}
      </div>
      <div className="flex gap-[3px] border-t border-(--cal-line) pt-1.5 text-[13px] text-ink-4">
        {HOURS.map((h) => (
          <span key={h} className="flex-1 text-center whitespace-nowrap">
            {h % 3 === 0 ? String(h).padStart(2, '0') : ''}
          </span>
        ))}
      </div>
    </div>
  )
}

/**
 * Where a new post starts: today at the brand's best time, or at the best part of today still
 * ahead, else tomorrow at the best time. Insights scores the dayparts; a brand without scores
 * posts at 18:00. The demo's today never passes, so it always starts today.
 */
function nextSlot(
  brandId: string,
  times: PostingTimes | undefined,
): { date: string; time: string } {
  const best = times?.best ?? '18:00'
  const today = brandToday(brandId)
  // The dayparts best first, so the first one still ahead is the best one left today.
  const ranked = DAYPART_TIME.map((time, i) => ({ time, score: times?.hours[i] ?? 0 }))
    .sort((a, b) => b.score - a.score || a.time.localeCompare(b.time))
    .map((p) => p.time)
  const left = [best, ...ranked].find((time) => !tooSoon(brandId, today, time))
  return left ? { date: today, time: left } : { date: addDays(today, 1), time: best }
}

// ── Preview ──────────────────────────────────────────────────────────────────────────────────

/**
 * The post as one account will show it: a tab per ticked account, and Instagram's grid. The
 * phone is live: a reel plays, a carousel swipes, and files dropped on it join the post.
 */
function Preview({
  api,
  media,
  people,
  onFiles,
  waiting = 0,
  counts,
  self,
}: {
  api: PublishDraftApi
  media: Shot[]
  people: People
  onFiles: (files: FileList | null) => Promise<void>
  /** How many files are on their way in (`useJpegAdds`): the preview says it waits for them. */
  waiting?: number
  /**
   * A post brought in from its account: its real counts, shown on the account it came from. Other
   * accounts show none, so another account's counts never pass for that one's.
   */
  counts?: { on: ChannelKey | undefined; metrics: NonNullable<Post['metrics']> }
  /** The post's own id: Instagram's grid draws it first, and not again among the feed. */
  self?: string
}) {
  const { draft } = api
  const { posts } = useBrand()
  const active = activeChannels(draft)
  const [picked, setPicked] = React.useState<ChannelKey | null>(null)
  const [grid, setGrid] = React.useState(false)
  const input = React.useRef<HTMLInputElement>(null)
  const channel = active.find((c) => c.key === picked)?.key ?? active[0]?.key
  const showGrid = grid && channel === 'ig' && draft.format !== 'story'
  const empty = media.length === 0
  const phone = channel && (
    <Phone channel={channel} format={draft.format} scale={1.25}>
      <PhoneMock
        channel={channel}
        format={draft.format}
        shots={media}
        people={people}
        text={
          channel === 'yt'
            ? (draft.youtubeTitle ?? youtubeTitle(draft))
            : textFor(draft, channel).text
        }
        live
        onAdd={() => input.current?.click()}
        counts={counts && (channel === counts.on ? counts.metrics : {})}
      />
    </Phone>
  )
  // Instagram's grid: this post first, then the brand's feed posts. Stories never show in it.
  const tiles = [
    { shot: media[0], format: draft.format, slides: media.length },
    ...posts
      .filter((p) => p.id !== self && p.images.length > 0 && p.format !== 'story')
      .map((p) => ({ shot: shotOf(p.images[0]!), format: p.format, slides: p.images.length })),
  ].slice(0, 9)
  return (
    <section
      aria-label="Preview"
      className="flex flex-col gap-4 rounded-[18px] bg-page p-5 shadow-[0_0_0_1px_var(--line)] max-md:p-0 max-md:shadow-none"
    >
      {/* The accounts and the phone come once there is a photo or video to show in them. */}
      {!empty && (
        <div className="flex min-h-9 items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1">
            {active.map((c) => (
              <button
                key={c.key}
                type="button"
                aria-pressed={c.key === channel}
                aria-label={`Preview on ${c.name}`}
                onClick={() => setPicked(c.key)}
                className={`flex size-8 items-center justify-center rounded-full transition-colors max-md:size-10 ${c.key === channel ? 'bg-ink text-page' : 'text-ink-3 hover:bg-page hover:text-ink'}`}
              >
                <PlatformLogo platform={c.key} size={13} />
              </button>
            ))}
          </div>
          {channel === 'ig' && draft.format !== 'story' && (
            <div className={`w-[136px] ${TAP}`}>
              <Segmented<'phone' | 'grid'>
                label="Preview as"
                pill
                value={grid ? 'grid' : 'phone'}
                onChange={(v) => setGrid(v === 'grid')}
                options={[
                  { value: 'phone', label: 'Post' },
                  { value: 'grid', label: 'Grid' },
                ]}
              />
            </div>
          )}
        </div>
      )}
      {/* More files on their way in: said over the phone, so a drop on it shows progress. */}
      {!empty && waiting > 0 && channel && <PreviewWaits />}
      {!channel ? (
        <p className="py-16 text-center text-[13px] text-ink-4">
          {remote && draft.linked.length === 0
            ? 'The preview shows once an account is set up.'
            : 'Tick an account to preview it.'}
        </p>
      ) : empty && waiting > 0 ? (
        <PreviewWaits tall />
      ) : empty ? (
        <DropZone onFiles={onFiles} radius={16}>
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="group/drop relative flex h-[420px] w-full flex-col items-center justify-center gap-3 rounded-[16px] text-center transition-colors hover:bg-surface-2"
          >
            {/* A dashed edge drawn as a rect, so the dashes are round and evenly spaced. */}
            <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible">
              <rect
                x="0.75"
                y="0.75"
                width="calc(100% - 1.5px)"
                height="calc(100% - 1.5px)"
                rx="15"
                fill="none"
                stroke="var(--line-strong)"
                strokeWidth="1.5"
                strokeDasharray="6 7"
                strokeLinecap="round"
                className="transition-[stroke] group-hover/drop:stroke-ink-4"
              />
            </svg>
            <span className="flex size-11 items-center justify-center rounded-full bg-surface-2 text-ink-2 transition-transform duration-200 group-hover/drop:-translate-y-0.5">
              <UploadIcon size={18} />
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[15px] font-medium text-ink">Drag a photo or video here</span>
              <span className="text-[13.5px] text-ink-4">or click to choose a file</span>
            </span>
          </button>
          <MediaInput ref={input} format={draft.format} onFiles={onFiles} />
        </DropZone>
      ) : showGrid ? (
        <div
          key="grid"
          className="bb-swap grid grid-cols-3 gap-[2px] overflow-hidden rounded-[12px]"
        >
          {tiles.map((t, i) => (
            <span
              key={i}
              className={`relative block aspect-[4/5] overflow-hidden bg-tile ${i === 0 ? 'shadow-[inset_0_0_0_2px_var(--ink)]' : 'opacity-80'}`}
            >
              {t.shot && <ShotView shot={t.shot} sizes="120px" />}
              {t.shot && <TypeBadge format={t.format} slides={t.slides} />}
            </span>
          ))}
        </div>
      ) : (
        <div key={channel} className="bb-swap flex justify-center">
          <DropZone onFiles={onFiles} radius={22 * 1.25}>
            {phone}
          </DropZone>
          <MediaInput ref={input} format={draft.format} onFiles={onFiles} />
        </div>
      )}
    </section>
  )
}

// ── After the button ─────────────────────────────────────────────────────────────────────────

/** Each account's outcome: scheduled, uploading, live, or failed with a retry. */
function Outcomes({
  api,
  media,
  people,
  slot,
  planned = false,
  plannedOn = [],
  slow = false,
  onBack,
}: {
  api: PublishDraftApi
  media: Shot[]
  people: People
  slot: string
  /** On the core: dated on the calendar, sent nowhere until the accounts are set up. */
  planned?: boolean
  /** The accounts that are only planned while the others are sent (TikTok beside Instagram). */
  plannedOn?: readonly ChannelKey[]
  /** On the core: still sending after the page stopped reading. */
  slow?: boolean
  onBack: () => void
}) {
  const { phase, outcomes, draft } = api
  const keys = Object.keys(outcomes) as ChannelKey[]
  const failed = keys.filter((k) => outcomes[k]?.state === 'failed').length
  const accounts = keys.length === 1 ? '1 account' : `${keys.length} accounts`
  const title =
    phase === 'scheduled' && planned
      ? 'Planned'
      : phase === 'scheduled'
        ? 'Scheduled'
        : phase === 'publishing'
          ? 'Publishing'
          : failed > 0 && failed === keys.length
            ? 'Not posted'
            : failed
              ? `Live on ${keys.length - failed} of ${keys.length}`
              : 'Live everywhere'
  const sub =
    phase === 'scheduled' && planned
      ? `Planned for ${slot}. Nothing is sent yet.`
      : phase === 'scheduled'
        ? `${slot}, on ${accounts}. It is on the calendar.`
        : phase === 'publishing'
          ? slow
            ? 'This takes longer than usual. The calendar shows it once it goes out.'
            : `Sending to ${accounts}. You can leave this page.`
          : failed === 1
            ? 'One account needs you.'
            : failed
              ? `${failed} accounts need you.`
              : `Posted to ${accounts}.`
  // Collaborators are Instagram's: their invite leaves once the Instagram post is live.
  const ig = outcomes.ig
  const invite =
    draft.format === 'story' || !ig ? null : inviteNote(people.collabs, ig.state === 'live')
  return (
    <div className="flex flex-col items-center gap-8 pt-6">
      <header className="flex flex-col items-center gap-3 text-center" aria-live="polite">
        <span className="relative">
          {phase === 'done' && failed === 0 && <Confetti />}
          <span className="bb-pop flex size-10 items-center justify-center rounded-full bg-ink text-page">
            {phase === 'publishing' ? (
              <span className="bb-pulse size-[9px] rounded-full bg-page" />
            ) : failed > 0 && failed === keys.length ? (
              // Nothing went out: no tick.
              <CloseIcon />
            ) : (
              <CheckIcon size={14} strokeWidth={2.2} />
            )}
          </span>
        </span>
        <h1 className="font-display text-[40px] leading-none tracking-[-0.035em]">{title}</h1>
        <p className="text-[14px] text-ink-2">{sub}</p>
        {invite && (
          <p className="flex items-center gap-1.5 text-[13px] text-ink-3">
            <PersonGlyph size={11} />
            {invite}
          </p>
        )}
      </header>
      <div className="flex flex-wrap justify-center gap-6">
        {keys.map((k) => {
          const o = outcomes[k]!
          return (
            <div key={k} className="flex w-[182px] flex-col items-center gap-3">
              <Phone channel={k} format={draft.format} scale={1}>
                <PhoneMock
                  channel={k}
                  format={draft.format}
                  shots={media}
                  people={draft.format === 'story' ? undefined : people}
                  text={
                    k === 'yt'
                      ? (draft.youtubeTitle ?? youtubeTitle(draft))
                      : textFor(draft, k).text
                  }
                />
              </Phone>
              {/* The account and where it stands, under the phone: nothing drawn over the post. */}
              <span className="flex items-center gap-2 text-[13px]">
                <span className="flex items-center gap-1.5 font-medium">
                  <PlatformLogo platform={k} size={12} />
                  {NAME[k]}
                </span>
                <OutcomeStatus outcome={o} planned={planned || plannedOn.includes(k)} />
              </span>
              {o.state === 'failed' && (
                // One quiet line: what happened in a few words, and the fix where it is a link.
                <span className="flex items-center gap-1.5 text-[13px] text-ink-3">
                  {reasonFor(NAME[k], o.reason).short}
                  {remote && reasonFor(NAME[k], o.reason).connect && (
                    <>
                      <span aria-hidden="true">·</span>
                      <ConnectLink label="Connect" />
                    </>
                  )}
                  {/* On the core a failed account is retried from the post's own page. */}
                  {!remote && (
                    <button
                      type="button"
                      onClick={() => api.retry(k)}
                      className="font-medium text-ink hover:underline"
                    >
                      Retry
                    </button>
                  )}
                </span>
              )}
            </div>
          )
        })}
      </div>
      <div className="flex items-center gap-3">
        {/* On the core the post is sent: it is changed from its own page, not sent twice here. */}
        {!remote && (
          <button
            type="button"
            onClick={api.backToCompose}
            className="h-10 rounded-full bg-surface px-4 text-[13px] font-medium text-ink-2 hover:text-ink"
          >
            Edit post
          </button>
        )}
        <button
          type="button"
          onClick={onBack}
          className="bb-press h-10 rounded-full bg-ink px-5 text-[13px] font-medium text-page"
        >
          Back to schedule
        </button>
      </div>
    </div>
  )
}

/**
 * The phone the mocks draw into: a screen 172px wide, as they are designed, under a status bar,
 * inside a thin dark bezel, so the post sits on a screen and not at the edge of a card. Scaled
 * up when the room allows, so the app type stays in proportion.
 */
function Phone({
  channel,
  format,
  scale,
  children,
}: {
  channel: ChannelKey
  format: Format
  scale: number
  children: React.ReactNode
}) {
  const w = 172
  const h = (w * 16) / 9
  const bezel = 5
  const bar = 16
  // The status bar takes the app's own top: white on LinkedIn and on Facebook's feed.
  const light = channel === 'li' || (channel === 'fb' && format === 'carousel')
  return (
    <span
      className="block"
      style={{ width: (w + bezel * 2) * scale, height: (h + bar + bezel * 2) * scale }}
    >
      <span
        className="relative block rounded-[27px] bg-[#0e0e0e] shadow-[var(--shadow-phone-up),inset_0_0_0_1px_rgba(255,255,255,0.09)]"
        style={{
          width: w + bezel * 2,
          height: h + bar + bezel * 2,
          padding: bezel,
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
      >
        <span
          className="flex flex-col overflow-hidden rounded-[22px]"
          style={{ width: w, height: h + bar, background: light ? 'var(--page)' : 'var(--ink)' }}
        >
          <span
            aria-hidden="true"
            className={`relative flex shrink-0 items-center justify-between px-[14px] text-[7px] font-semibold tabular-nums ${light ? 'text-ink' : 'text-page'}`}
            style={{ height: bar }}
          >
            9:41
            <span className="absolute top-[4px] left-1/2 h-[8px] w-[34px] -translate-x-1/2 rounded-full bg-black" />
            <span className="flex items-center gap-[2px]">
              <span className="h-[4px] w-[8px] rounded-[1.5px] border-[0.75px] border-current p-[0.5px]">
                <span className="block size-full rounded-[0.5px] bg-current" />
              </span>
            </span>
          </span>
          <span className="relative block" style={{ width: w, height: h }}>
            {children}
          </span>
        </span>
      </span>
    </span>
  )
}

/** The way to the fix for an account: the Connections page, as a quiet text link. */
function ConnectLink({ label }: { label: string }) {
  return (
    <Link
      href="/brand/connections"
      // One brand's accounts: a post is one brand's, whatever All brands showed before.
      onClick={() => setAllBrands(false)}
      className="group inline-flex items-center gap-1 font-medium text-ink transition-colors hover:text-ink-2"
    >
      {label}
      <span className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
        <ArrowUpRightIcon size={9} />
      </span>
    </Link>
  )
}

/** Where one account stands, as a dot and a word beside its name. */
function OutcomeStatus({ outcome, planned }: { outcome: Outcome; planned: boolean }) {
  const label =
    outcome.state === 'scheduled'
      ? planned
        ? 'Planned only'
        : 'Scheduled'
      : outcome.state === 'uploading'
        ? `${outcome.progress}%`
        : outcome.state === 'sending'
          ? 'Sending'
          : outcome.state === 'live'
            ? 'Live'
            : 'Not posted'
  const dot =
    outcome.state === 'live'
      ? 'bg-live'
      : outcome.state === 'failed'
        ? 'bg-fail'
        : outcome.state === 'uploading' || outcome.state === 'sending'
          ? 'bb-pulse bg-ink'
          : 'bg-ink-5'
  return (
    <span
      key={outcome.state}
      className={`bb-pop flex items-center gap-1.5 ${outcome.state === 'failed' ? 'text-fail-ink' : outcome.state === 'live' ? 'text-ink-2' : 'text-ink-3'}`}
    >
      <span className={`size-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  )
}
