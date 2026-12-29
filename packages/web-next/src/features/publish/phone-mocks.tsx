import { Fragment, type ReactNode } from 'react'

import { isVideo } from '@/components/media'
import { ProfilePicture } from '@/components/profile-picture'
import type { Format, Post } from '@/data/demo'
import { useBrandKit } from '@/features/brand/brand-store'
import { useNameOn } from '@/features/connections/make'
import { useFaceOf } from '@/features/roster/use-people'
import { useBrand } from '@/features/schedule/posts-store'
import { remote } from '@/lib/remote'

import { boxRatio, collabHeader, frameRatio, type ChannelKey, type Shot, type Tag } from './model'
import {
  Carousel,
  Dots,
  Placeholder,
  ReelControls,
  ReelVideo,
  useFresh,
  useReelPlayer,
  useSlides,
  type Player,
  type Slides,
} from './preview-media'
import { ShotView } from './shot'

/**
 * The post as each channel's own screen shows it. Pure drawing: the composer decides the text.
 * `text` is the caption that channel will show; for YouTube it is the title.
 *
 * Each screen copies its app's overlay at phone scale (172px wide). The counts are invented
 * but fixed per app, so a screenshot reads as one post; a post brought in from the brand's own
 * account shows its own counts, and none it does not have. PhoneCard draws its check badge in the
 * top-right corner, so nothing critical sits there.
 */
export function PhoneMock({
  channel,
  format,
  shots,
  text,
  duration,
  people = NOBODY,
  live = false,
  onAdd,
  counts,
}: {
  channel: ChannelKey
  format: Format
  /** The post's media, in order: a reel or a story shows the first, a carousel every one. */
  shots: Shot[]
  text: string
  /** m:ss, shown where the platform prints a video's length. */
  duration?: string
  /** Instagram's collaborators and the shown photo's tags; the other apps have neither here. */
  people?: People
  /** The composer's preview: a video pauses and unmutes on tap, and the empty state takes files. */
  live?: boolean
  /** Opens the file picker, from the empty state. */
  onAdd?: () => void
  /** A post brought in from its account: its real counts, in place of the invented ones. */
  counts?: Counts
}) {
  const first = shots[0]
  // The feed screens show a carousel. The full-screen apps play one clip under the controls;
  // LinkedIn frames its clip mid-feed, where the controls' geometry does not fit, so it runs alone.
  const strip = format === 'carousel' && channel !== 'yt'
  const plays = live && !strip && channel !== 'li' && first !== undefined && isVideo(first.src)
  const player = useReelPlayer(plays ? first.src : null)
  const slides = useSlides(shots.length)
  const fresh = useFresh(shots)
  const media: MockMedia = { shots, player, slides, fresh, onAdd: live ? onAdd : undefined }
  let screen: ReactNode
  if (channel === 'li')
    screen = (
      <LinkedIn format={format} media={media} text={text} duration={duration} counts={counts} />
    )
  else if (format === 'story' && (channel === 'ig' || channel === 'fb'))
    screen = <Story channel={channel} media={media} />
  else if (format === 'carousel' && channel === 'ig')
    screen = <InstagramPost media={media} text={text} people={people} counts={counts} />
  else if (format === 'carousel' && channel === 'fb')
    screen = <FacebookPost media={media} text={text} counts={counts} />
  else if (channel === 'ig')
    screen = <InstagramReel media={media} text={text} people={people} counts={counts} />
  else if (channel === 'tt')
    screen = <TikTok media={media} text={text} photos={format === 'carousel'} counts={counts} />
  else if (channel === 'yt') screen = <Shorts media={media} text={text} counts={counts} />
  else screen = <FacebookReel media={media} text={text} counts={counts} />
  return (
    <span
      className={`group/phone absolute inset-0 font-device antialiased ${shots.length === 0 ? 'pm-empty' : ''}`}
    >
      {screen}
      {player && <ReelControls player={player} inset={navOf(channel, format)} />}
    </span>
  )
}

/** Each app's bottom tab bar, in px: the full-screen players keep their clip above it. */
const NAV: Partial<Record<ChannelKey, number>> = { ig: 24, tt: 26, fb: 24 }

function navOf(channel: ChannelKey, format: Format): number {
  return format === 'story' ? 0 : (NAV[channel] ?? 0)
}

/** The media and its state, handed to every screen. */
interface MockMedia {
  shots: Shot[]
  /** Set when the first shot is a video the preview plays itself. */
  player: Player | null
  slides: Slides
  /** Whether a shot arrived after the mock opened, so it settles in. */
  fresh: (shot: Shot) => boolean
  onAdd?: () => void
}

export interface People {
  collabs: string[]
  tags: Tag[]
}

const NOBODY: People = { collabs: [], tags: [] }

type Counts = NonNullable<Post['metrics']>

/**
 * A count as the app prints it: the post's own when it has counts (none when it lacks that one),
 * else the mock's invented one (the static demo only). `compact` as TikTok and the rails print it (24.8K).
 */
export function countOf(
  counts: Counts | undefined,
  key: keyof Counts,
  made: string,
  compact = false,
) {
  // On the core a preview shows no invented counts: they could read as the platform's own.
  if (!counts) return remote ? undefined : made
  const n = counts[key]
  if (n === undefined) return undefined
  return compact
    ? new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n)
    : n.toLocaleString('en-US')
}

/**
 * "12 comments · 4 reposts": the post's own comments and shares when it has counts (a missing one
 * left out), else the mock's invented line (the static demo only).
 */
export function tally(counts: Counts | undefined, made: [string, string]) {
  // On the core a preview shows no invented counts, as `countOf`.
  if (!counts) return remote ? '' : made.join(' · ')
  const comments = countOf(counts, 'comments', '', true)
  const shares = countOf(counts, 'shares', '', true)
  return [comments && `${comments} comments`, shares && `${shares} shares`]
    .filter(Boolean)
    .join(' · ')
}

/* ---------- Shared pieces ---------- */

/**
 * The media area. The phone is 215 px wide and 9:16 tall: a 4:5 or wide photo covering it needs
 * far more width. `still` is a rail thumbnail; `slides` a feed screen's carousel; `light` an
 * empty state on a white feed.
 */
function Photo({
  media,
  still = false,
  slides = false,
  light = false,
}: {
  media: MockMedia
  still?: boolean
  slides?: boolean
  light?: boolean
}) {
  const { shots, player, fresh } = media
  const first = shots[0]
  if (still) return first ? <ShotView shot={first} sizes="64px" /> : null
  if (!first) {
    return (
      <span data-media="" className="absolute inset-0">
        <Placeholder light={light} onAdd={media.onAdd} />
      </span>
    )
  }
  if (slides && shots.length > 1)
    return <Carousel shots={shots} slides={media.slides} fresh={fresh} />
  if (player) return <ReelVideo shot={first} player={player} fresh={fresh(first)} />
  return (
    <span className={`absolute inset-0 ${fresh(first) ? 'bb-land' : ''}`}>
      <ShotView shot={first} sizes="480px" play />
    </span>
  )
}

/** The scrims every full-screen video app lays over the clip so white type reads. */
function Scrims({ top = 22, bottom = 46 }: { top?: number; bottom?: number }) {
  return (
    <>
      <span
        className="absolute inset-x-0 top-0"
        style={{
          height: `${top}%`,
          background: 'linear-gradient(to bottom, var(--pc-scrim-top), transparent)',
        }}
      />
      <span
        className="absolute inset-x-0 bottom-0"
        style={{
          height: `${bottom}%`,
          background: 'linear-gradient(to top, var(--pc-scrim-bottom), transparent)',
        }}
      />
    </>
  )
}

/** Two letters for a brand's avatar: "Casa Vostra" → CV, "Willow" → W. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/** The brand's own account: every platform returns its picture, so the preview shows the logo. */
function Avatar({ size, ring = false }: { size: number; ring?: boolean }) {
  const { brand } = useBrand()
  const { src } = useBrandKit(brand.id).logo
  return (
    <ProfilePicture
      src={src ?? undefined}
      size={size}
      className={`rounded-full bg-(--pc-white) ${ring ? 'shadow-[0_0_0_1px_var(--pc-white)]' : ''}`}
    >
      <Initials name={brand.name} size={size} ring={ring} />
    </ProfilePicture>
  )
}

/** A collaboration's avatars: the brand's, and the first collaborator's tucked behind it. */
function Avatars({ size, collabs }: { size: number; collabs: string[] }) {
  const faceOf = useFaceOf(useBrand().brand.id)
  if (collabs.length === 0) return <Avatar size={size} />
  return (
    <span className="relative flex shrink-0" style={{ width: size * 1.45, height: size }}>
      <span className="absolute top-0 right-0 opacity-90">
        <ProfilePicture
          src={faceOf(collabs[0]!).picture}
          size={size * 0.8}
          className="rounded-full bg-(--pc-white)"
        >
          <Initials name={collabs[0]!.slice(1)} size={size * 0.8} tone />
        </ProfilePicture>
      </span>
      <span className="absolute top-0 left-0 rounded-full shadow-[0_0_0_1.5px_var(--pc-black)]">
        <Avatar size={size} />
      </span>
    </span>
  )
}

/** Instagram's person glyph: a photo with tags shows it, bottom left. */
const PERSON = (size: number) => (
  <Svg size={size} fill="currentColor">
    <circle cx="12" cy="8" r="4.2" />
    <path d="M3.8 21c1.1-4.3 4.3-6.6 8.2-6.6s7.1 2.3 8.2 6.6H3.8Z" />
  </Svg>
)

function Initials({
  name,
  size,
  ring = false,
  tone = false,
}: {
  name: string
  size: number
  ring?: boolean
  /** A second account's avatar, a shade apart from the brand's. */
  tone?: boolean
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold tracking-[-0.02em] text-(--pc-white) ${tone ? 'bg-(--pc-ig-dark-muted)' : 'bg-(--pc-avatar)'}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        boxShadow: ring ? '0 0 0 1px var(--pc-white)' : undefined,
      }}
    >
      {initials(name)}
    </span>
  )
}

/** Cuts text at a word boundary so a "more" link can follow it, as the apps do. */
function clip(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, '')
}

/** Hashtags in bold, the way TikTok sets them in a caption. */
function Tags({ text }: { text: string }) {
  return (
    <>
      {text.split(/(#[\p{L}\p{N}_]+)/u).map((part, i) =>
        part.startsWith('#') ? (
          <span key={i} className="font-semibold">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

/** A white glyph with the soft shadow the video apps put under their rail icons. */
const lift = { filter: 'drop-shadow(0 0.5px 1.5px var(--pc-glyph-shadow))' }

function RailItem({ icon, label }: { icon: ReactNode; label?: string }) {
  return (
    <span className="flex flex-col items-center gap-[2px]" style={lift}>
      {icon}
      {label && <span className="text-[7px] leading-none font-semibold">{label}</span>}
    </span>
  )
}

function Svg({
  size,
  children,
  fill = 'none',
  stroke,
  width = 2,
}: {
  size: number
  children: ReactNode
  fill?: string
  stroke?: string
  width?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? width : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

const HEART =
  'M16.79 3.9A4.99 4.99 0 0 1 21.5 9.12c0 3.07-2.65 4.96-5.2 7.22-2.51 2.24-3.86 3.47-4.3 3.75-.48-.31-2.14-1.82-4.3-3.75C5.14 14.07 2.5 12.17 2.5 9.12A4.99 4.99 0 0 1 7.21 3.9a4.21 4.21 0 0 1 3.67 1.94c.84 1.18.98 1.77 1.12 1.77s.28-.59 1.11-1.77a4.17 4.17 0 0 1 3.68-1.94Z'
const THUMB =
  'M7 10v11H3.5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1H7Zm2 10.5V10.2l3.7-6.9a1.9 1.9 0 0 1 3.4 1.5l-1 4.2h5.2a2 2 0 0 1 2 2.4l-1.5 7.6a2.5 2.5 0 0 1-2.5 2H9Z'
const MUSIC = (
  <Svg size={8} fill="currentColor">
    <path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12.5a3 3 0 1 1-2-2.83V7.4l-8 1.67v9.43Z" />
  </Svg>
)
const GLOBE = (size: number) => (
  <Svg size={size} stroke="currentColor" width={1.8}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.6 3.6 5.6 3.6 9s-1.1 6.4-3.6 9c-2.5-2.6-3.6-5.6-3.6-9S9.5 5.6 12 3Z" />
  </Svg>
)
const DOTS_H = (size: number) => (
  <Svg size={size} fill="currentColor">
    <circle cx="5" cy="12" r="1.9" />
    <circle cx="12" cy="12" r="1.9" />
    <circle cx="19" cy="12" r="1.9" />
  </Svg>
)
const PAPER_PLANE = (size: number, width = 2) => (
  <Svg size={size} stroke="currentColor" width={width}>
    <path d="M22 3 9.2 10.1M11.7 20.3 22 3H2l7.2 7.1 2.5 10.2Z" />
  </Svg>
)
const HOUSE = 'M3 10.3 12 3l9 7.3V21h-6.2v-6.4H9.2V21H3V10.3Z'
const SEARCH = (size: number) => (
  <Svg size={size} stroke="currentColor" width={2.2}>
    <circle cx="10.5" cy="10.5" r="7" />
    <path d="m16 16 5 5" />
  </Svg>
)
const PLUS_BOX = (size: number) => (
  <Svg size={size} stroke="currentColor" width={2}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M12 8v8M8 12h8" />
  </Svg>
)
/** The reels glyph: a clapper with its play triangle. */
const REELS = (size: number, on = false) => (
  <Svg size={size} stroke="currentColor" width={2} fill={on ? 'currentColor' : 'none'}>
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M3 8.5h18M8 3l3 5.5M14 3l3 5.5" />
    <path d="M10 12v6l5-3-5-3Z" fill={on ? 'var(--pc-black)' : 'currentColor'} stroke="none" />
  </Svg>
)

/* ---------- Instagram ---------- */

function InstagramReel({
  media,
  text,
  people,
  counts,
}: {
  media: MockMedia
  text: string
  people: People
  counts?: Counts
}) {
  const { brand } = useBrand()
  const handle = useNameOn(brand, 'ig')
  const short = clip(text, 52)
  return (
    <span className="absolute inset-0 bg-(--pc-black) text-(--pc-white)">
      <span className="absolute inset-x-0 top-0 bottom-[24px]">
        <Photo media={media} />
        <Scrims />
        <span
          className="absolute top-[11px] left-[11px] flex items-center gap-[3px] text-[13px] leading-none font-bold tracking-[-0.02em]"
          style={lift}
        >
          Reels
          <Svg size={9} stroke="currentColor" width={3}>
            <path d="m6 9 6 6 6-6" />
          </Svg>
        </span>

        <span className="absolute right-[7px] bottom-[12px] flex flex-col items-center gap-[10px]">
          <RailItem
            icon={
              <Svg size={16} stroke="currentColor" width={2}>
                <path d={HEART} />
              </Svg>
            }
            label={countOf(counts, 'likes', '2,418', true)}
          />
          <RailItem
            icon={
              <Svg size={16} stroke="currentColor" width={2}>
                <path d="M20.66 17.01a9.99 9.99 0 1 0-3.59 3.61L22 22Z" />
              </Svg>
            }
            label={countOf(counts, 'comments', '86', true)}
          />
          <RailItem icon={PAPER_PLANE(15)} label={countOf(counts, 'shares', '41', true)} />
          <RailItem icon={DOTS_H(13)} />
          <span className="relative size-[16px] overflow-hidden rounded-[4px] shadow-[0_0_0_1.5px_var(--pc-white)]">
            <Photo media={media} still />
          </span>
        </span>

        <span className="absolute right-[36px] bottom-[12px] left-[10px] flex flex-col gap-[5px]">
          <span className="flex min-w-0 items-center gap-[5px]">
            <Avatars size={18} collabs={people.collabs} />
            <span className="truncate text-[8.5px] font-semibold">
              {collabHeader(handle, people.collabs)}
            </span>
            <span className="shrink-0 rounded-[5px] px-[5px] py-[2px] text-[7.5px] font-semibold shadow-[inset_0_0_0_0.75px_var(--pc-dim)]">
              Follow
            </span>
          </span>
          {short && (
            <span className="line-clamp-2 text-[8px] leading-[1.25]" style={lift}>
              {short}
              {short !== text && <span className="text-(--pc-dim)">… more</span>}
            </span>
          )}
          <span className="flex min-w-0 items-center gap-[3px] text-[7.5px] leading-none">
            {MUSIC}
            <span className="truncate">{handle.slice(1)} · Original audio</span>
            {people.tags.length > 0 && (
              <span className="flex min-w-0 shrink items-center gap-[2px] pl-[3px]">
                {PERSON(7)}
                <span className="truncate">
                  {people.tags.length === 1
                    ? people.tags[0]!.handle.slice(1)
                    : `${people.tags.length} people`}
                </span>
              </span>
            )}
          </span>
        </span>
      </span>
      <InstagramNav on="reels" />
    </span>
  )
}

/** Instagram's tab bar: home, search, new post, reels and the brand's own profile picture. */
function InstagramNav({ on }: { on: 'home' | 'reels' }) {
  return (
    <span className="absolute inset-x-0 bottom-0 flex h-[24px] items-center justify-around px-[8px] text-(--pc-white)">
      <Svg size={13} stroke="currentColor" width={2} fill={on === 'home' ? 'currentColor' : 'none'}>
        <path d={HOUSE} />
      </Svg>
      {SEARCH(13)}
      {PLUS_BOX(13)}
      {REELS(13, on === 'reels')}
      <Avatar size={13} />
    </span>
  )
}

/** Below this share of the photo's height, a tag's label sits above its arrow (as the editor). */
const LOW = 0.8

/**
 * The box tags sit in: the part of the photo Instagram shows, letterboxed as `Boxed` draws it, or
 * the crop's frame, or the whole area.
 */
function TagLayer({ shot, children }: { shot: Shot | undefined; children: ReactNode }) {
  const crop = shot?.crop ?? null
  if (!shot?.shown && !crop) return <>{children}</>
  const ratio = shot?.shown ? boxRatio(shot.shown.box, shot.shown.photo) : frameRatio(crop!)
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center [container-type:size]">
      <span
        className="relative"
        style={{ aspectRatio: ratio, width: `min(100%, ${ratio * 100}cqh)` }}
      >
        {children}
      </span>
    </span>
  )
}

/** Instagram's feed in dark mode: the app bar, the post with its carousel's dots, the tab bar. */
function InstagramPost({
  media,
  text,
  people,
  counts,
}: {
  media: MockMedia
  text: string
  people: People
  counts?: Counts
}) {
  const likes = countOf(counts, 'likes', '2,418')
  const comments = countOf(counts, 'comments', '86')
  const { brand } = useBrand()
  const handle = useNameOn(brand, 'ig')
  const short = clip(text, 50)
  return (
    <span className="absolute inset-0 flex flex-col bg-(--pc-black) text-(--pc-ig-dark-text)">
      <span className="flex h-[22px] shrink-0 items-center px-[9px] text-[11px] leading-none font-semibold tracking-[-0.03em]">
        Instagram
        <span className="ml-auto flex items-center gap-[9px]">
          <Svg size={12} stroke="currentColor" width={2}>
            <path d={HEART} />
          </Svg>
          {PAPER_PLANE(11)}
        </span>
      </span>
      <span className="flex h-[26px] shrink-0 items-center gap-[6px] px-[8px]">
        <Avatars size={people.collabs.length > 0 ? 16 : 18} collabs={people.collabs} />
        <span
          className={`truncate font-semibold ${people.collabs.length > 0 ? 'text-[7.5px]' : 'text-[8px]'}`}
        >
          {collabHeader(handle, people.collabs)}
        </span>
        <span className="ml-auto shrink-0">{DOTS_H(11)}</span>
      </span>
      <span className="relative min-h-0 w-full flex-1">
        <Photo media={media} slides />
        {/* Tags show as a tap reveals them, so the preview says who is where: on a cropped photo,
            inside its frame, as the tag editor and Instagram place them. */}
        <TagLayer shot={media.shots[0]}>
          {people.tags.map(
            (t) =>
              t.at && (
                // The arrow points at the spot; the label, near an edge, stays inside the photo.
                <Fragment key={t.handle}>
                  <span
                    className={`absolute size-0 -translate-x-1/2 border-x-[3px] border-x-transparent ${t.at.y > LOW ? 'border-t-[3px] border-t-black/80' : 'border-b-[3px] border-b-black/80'}`}
                    style={{
                      left: `${t.at.x * 100}%`,
                      top: t.at.y > LOW ? `calc(${t.at.y * 100}% - 3px)` : `${t.at.y * 100}%`,
                    }}
                  />
                  <span
                    className="absolute -translate-x-1/2 rounded-[3px] bg-black/80 px-[4px] py-[2px] text-[6.5px] leading-none font-semibold text-white"
                    style={{
                      left: `${Math.min(80, Math.max(20, t.at.x * 100))}%`,
                      top:
                        t.at.y > LOW
                          ? `calc(${t.at.y * 100}% - 3px)`
                          : `calc(${t.at.y * 100}% + 3px)`,
                      // Near the bottom, the label sits above the arrow, inside the photo.
                      ...(t.at.y > LOW && { translate: '-50% -100%' }),
                    }}
                  >
                    {t.handle.slice(1)}
                  </span>
                </Fragment>
              ),
          )}
        </TagLayer>
        {people.tags.length > 0 && (
          <span className="absolute bottom-[6px] left-[6px] flex size-[13px] items-center justify-center rounded-full bg-black/70 text-white">
            {PERSON(7)}
          </span>
        )}
      </span>
      <span className="relative flex h-[22px] shrink-0 items-center gap-[9px] px-[8px]">
        <Svg size={13} stroke="currentColor">
          <path d={HEART} />
        </Svg>
        <Svg size={13} stroke="currentColor">
          <path d="M20.66 17.01a9.99 9.99 0 1 0-3.59 3.61L22 22Z" />
        </Svg>
        {PAPER_PLANE(12)}
        {media.slides.count > 1 && (
          <span className="absolute left-1/2 -translate-x-1/2">
            <Dots
              slides={media.slides}
              on="bg-(--pc-ig-blue)"
              off="bg-(--pc-ig-dark-muted) opacity-60"
            />
          </span>
        )}
        <span className="ml-auto">
          <Svg size={13} stroke="currentColor">
            <path d="M20 21 12 13.44 4 21V3h16Z" />
          </Svg>
        </span>
      </span>
      <span className="flex min-h-0 shrink-0 flex-col gap-[2px] px-[8px] pb-[4px] text-[7.5px] leading-[1.3]">
        {likes && (
          <span className="font-semibold">{likes === '1' ? '1 like' : `${likes} likes`}</span>
        )}
        {short && (
          <span className="line-clamp-2">
            <span className="font-semibold">{handle.slice(1)}</span> {short}
            {short !== text && <span className="text-(--pc-ig-dark-muted)">… more</span>}
          </span>
        )}
        {comments && (
          <span className="text-(--pc-ig-dark-muted)">
            {comments === '1' ? 'View 1 comment' : `View all ${comments} comments`}
          </span>
        )}
        <span className="text-[6.5px] text-(--pc-ig-dark-muted)">2 hours ago</span>
      </span>
      <span className="relative h-[24px] shrink-0">
        <InstagramNav on="home" />
      </span>
    </span>
  )
}

/* ---------- TikTok ---------- */

function TikTok({
  media,
  text,
  photos,
  counts,
}: {
  media: MockMedia
  text: string
  photos: boolean
  counts?: Counts
}) {
  const { brand } = useBrand()
  return (
    <span className="absolute inset-0 bg-(--pc-tt-nav) text-(--pc-white)">
      <span className="absolute inset-x-0 top-0 bottom-[26px]">
        <Photo media={media} slides={photos} />
        <Scrims top={18} bottom={42} />
      </span>

      {/* Top bar: LIVE at left, the two feeds centred. Search sits in the reserved corner. */}
      <span className="absolute top-[12px] left-[9px]" style={lift}>
        <span className="relative flex h-[11px] w-[15px] items-center justify-center rounded-[2.5px] shadow-[inset_0_0_0_1.2px_var(--pc-white)]">
          <span className="text-[4.5px] leading-none font-extrabold">LIVE</span>
        </span>
      </span>
      <span
        className="absolute inset-x-0 top-[10px] flex justify-center gap-[10px] text-[9.5px] leading-none font-semibold"
        style={lift}
      >
        <span className="text-(--pc-dim)">Following</span>
        <span className="flex flex-col items-center gap-[3px] font-bold">
          For You
          <span className="h-[1.5px] w-[13px] rounded-full bg-(--pc-white)" />
        </span>
      </span>

      <span className="absolute right-[6px] bottom-[34px] flex flex-col items-center gap-[9px]">
        <span className="relative mb-[4px]">
          <Avatar size={22} ring />
          <span className="absolute -bottom-[4px] left-1/2 flex size-[9px] -translate-x-1/2 items-center justify-center rounded-full bg-(--pc-tt-red)">
            <Svg size={7} stroke="var(--pc-white)" width={4}>
              <path d="M12 5v14M5 12h14" />
            </Svg>
          </span>
        </span>
        <RailItem
          icon={
            <Svg size={18} fill="currentColor">
              <path d="M12 21.2s-8.6-5.1-9.9-10.6C1.3 6.8 3.7 3.6 7.1 3.6c2.2 0 3.8 1.2 4.9 2.8 1.1-1.6 2.7-2.8 4.9-2.8 3.4 0 5.8 3.2 5 7-1.3 5.5-9.9 10.6-9.9 10.6Z" />
            </Svg>
          }
          label={countOf(counts, 'likes', '24.8K', true)}
        />
        <RailItem
          icon={
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M12 2.8c5.6 0 10 3.8 10 8.6 0 4.7-4.4 8.5-10 8.5h-.6c-1.7 1.3-4.3 2.6-6.5 2.9-.5.1-.8-.5-.4-.9 1-1 1.6-2.3 1.7-3.6C3.5 16.7 2 14.2 2 11.4c0-4.8 4.4-8.6 10-8.6Z"
              />
              <circle cx="7.6" cy="11.4" r="1.35" fill="var(--pc-glyph-shadow)" />
              <circle cx="12" cy="11.4" r="1.35" fill="var(--pc-glyph-shadow)" />
              <circle cx="16.4" cy="11.4" r="1.35" fill="var(--pc-glyph-shadow)" />
            </svg>
          }
          label={countOf(counts, 'comments', '312', true)}
        />
        <RailItem
          icon={
            <Svg size={16} fill="currentColor">
              <path d="M6 2.5h12A1.5 1.5 0 0 1 19.5 4v17.2a.8.8 0 0 1-1.3.6L12 17.3l-6.2 4.5a.8.8 0 0 1-1.3-.6V4A1.5 1.5 0 0 1 6 2.5Z" />
            </Svg>
          }
          label={countOf(counts, 'saves', '1,204', true)}
        />
        <RailItem
          icon={
            <Svg size={17} fill="currentColor">
              <path d="M13.3 3.4a.9.9 0 0 1 1.5-.6l7.4 7.2a1.2 1.2 0 0 1 0 1.7l-7.4 7.2a.9.9 0 0 1-1.5-.6v-3.6c-5.2 0-8.6 1.6-10.6 4.8-.3.4-.9.2-.9-.3.6-6.1 4.2-10.6 11.5-11.1V3.4Z" />
            </Svg>
          }
          label={countOf(counts, 'shares', '418', true)}
        />
        <span className="relative mt-[2px] flex size-[20px] animate-[spin_6s_linear_infinite] items-center justify-center rounded-full bg-(--pc-tt-disc) shadow-[inset_0_0_0_3px_var(--pc-black)] motion-reduce:animate-none">
          <span className="relative size-[11px] overflow-hidden rounded-full">
            <Avatar size={11} />
          </span>
        </span>
      </span>

      <span className="absolute right-[40px] bottom-[34px] left-[9px] flex flex-col gap-[3px]">
        {photos && media.slides.count > 1 && (
          <span className="mb-[4px] self-center pl-[30px]">
            <Dots slides={media.slides} on="bg-(--pc-white)" off="bg-(--pc-faint)" wide />
          </span>
        )}
        <span className="text-[9px] leading-none font-bold" style={lift}>
          {brand.name}
        </span>
        <span className="line-clamp-2 text-[8px] leading-[1.3]" style={lift}>
          <Tags text={clip(text, 44)} />
          {clip(text, 44) !== text && <span className="font-semibold">… more</span>}
        </span>
        <span className="flex items-center gap-[3px] text-[7.5px] leading-none" style={lift}>
          {MUSIC}
          <span className="truncate">original sound - {brand.handle.slice(1)}</span>
        </span>
      </span>

      <TikTokNav />
    </span>
  )
}

function TikTokNav() {
  const item = (label: string, icon: ReactNode, on = false) => (
    <span
      className={`flex flex-col items-center gap-[1.5px] ${on ? 'text-(--pc-white)' : 'text-(--pc-dim)'}`}
    >
      {icon}
      <span className="text-[5px] leading-none font-medium">{label}</span>
    </span>
  )
  return (
    <span className="absolute inset-x-0 bottom-0 flex h-[26px] items-center justify-around px-[4px] pb-[1px]">
      {item(
        'Home',
        <Svg size={10} fill="currentColor">
          <path d="M3 10.3 12 3l9 7.3V21h-6.2v-6.4H9.2V21H3V10.3Z" />
        </Svg>,
        true,
      )}
      {item(
        'Friends',
        <Svg size={10} stroke="currentColor" width={2.2}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6M16 4.8a3.4 3.4 0 0 1 0 6.5M18.5 14.6c1.8.8 2.8 2.6 3 5.4" />
        </Svg>,
      )}
      <span className="relative h-[13px] w-[21px]">
        <span className="absolute inset-y-0 left-0 w-[18px] rounded-[3.5px] bg-(--pc-tt-cyan)" />
        <span className="absolute inset-y-0 right-0 w-[18px] rounded-[3.5px] bg-(--pc-tt-red)" />
        <span className="absolute inset-y-0 left-[1.5px] flex w-[18px] items-center justify-center rounded-[3.5px] bg-(--pc-white)">
          <Svg size={8} stroke="var(--pc-black)" width={3.5}>
            <path d="M12 5v14M5 12h14" />
          </Svg>
        </span>
      </span>
      {item(
        'Inbox',
        <Svg size={10} stroke="currentColor" width={2.2}>
          <path d="M4 4h16v12h-5l-3 4-3-4H4Z" />
        </Svg>,
      )}
      {item(
        'Profile',
        <Svg size={10} stroke="currentColor" width={2.2}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c.8-4 4-6 8-6s7.2 2 8 6" />
        </Svg>,
      )}
    </span>
  )
}

/* ---------- YouTube Shorts ---------- */

function Shorts({ media, text, counts }: { media: MockMedia; text: string; counts?: Counts }) {
  const { brand } = useBrand()
  return (
    <span className="absolute inset-0 text-(--pc-white)">
      <Photo media={media} />
      <Scrims top={16} bottom={44} />

      <span className="absolute right-[6px] bottom-[16px] flex flex-col items-center gap-[9px]">
        <RailItem
          icon={
            <Svg size={16} fill="currentColor">
              <path d={THUMB} />
            </Svg>
          }
          label={countOf(counts, 'likes', '3.1K', true)}
        />
        <RailItem
          icon={
            <span className="rotate-180">
              <Svg size={16} fill="currentColor">
                <path d={THUMB} />
              </Svg>
            </span>
          }
          label="Dislike"
        />
        <RailItem
          icon={
            <Svg size={16} fill="currentColor">
              <path d="M4.5 3h15A2.5 2.5 0 0 1 22 5.5v10a2.5 2.5 0 0 1-2.5 2.5H9l-4.6 3.8a.6.6 0 0 1-1-.5V18A2.5 2.5 0 0 1 2 15.5v-10A2.5 2.5 0 0 1 4.5 3Z" />
            </Svg>
          }
          label={countOf(counts, 'comments', '48', true)}
        />
        <RailItem
          icon={
            <Svg size={16} fill="currentColor">
              <path d="M13 3.6a.8.8 0 0 1 1.4-.6l8.2 8.3a1 1 0 0 1 0 1.4L14.4 21a.8.8 0 0 1-1.4-.6v-4.2c-5.5 0-9 1.7-11.2 5.1-.2.3-.7.2-.7-.2.5-6.5 4.6-11 11.9-11.6V3.6Z" />
            </Svg>
          }
          label="Share"
        />
        <RailItem
          icon={
            <Svg size={16} stroke="currentColor" width={2}>
              <path d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 0 1-1v-3" />
              <path d="M10 8.8v6.4l5-3.2-5-3.2Z" fill="currentColor" />
            </Svg>
          }
          label="Remix"
        />
        <span className="relative mt-[2px] size-[18px] overflow-hidden rounded-[4px] shadow-[0_0_0_1.5px_var(--pc-white)]">
          <Photo media={media} still />
        </span>
      </span>

      <span className="absolute right-[32px] bottom-[14px] left-[10px] flex flex-col gap-[5px]">
        <span className="flex items-center gap-[4px]">
          <Avatar size={16} />
          <span className="truncate text-[7.5px] font-semibold">{brand.handle}</span>
          <span className="shrink-0 rounded-full bg-(--pc-white) px-[6px] py-[3px] text-[7px] leading-none font-semibold text-(--pc-black)">
            Subscribe
          </span>
        </span>
        <span className="line-clamp-2 text-[8.5px] leading-[1.3] font-medium" style={lift}>
          {text}
        </span>
      </span>

      <span className="absolute inset-x-0 bottom-0 h-[2px] bg-(--pc-faint)">
        <span className="block h-full w-[34%] bg-(--pc-yt-red)" />
      </span>
    </span>
  )
}

/* ---------- LinkedIn ---------- */

function LinkedIn({
  format,
  media,
  text,
  duration = '0:24',
  counts,
}: {
  format: Format
  media: MockMedia
  text: string
  duration?: string
  counts?: Counts
}) {
  const { brand } = useBrand()
  const action = (label: string, icon: ReactNode) => (
    <span className="flex flex-col items-center gap-[2px]">
      {icon}
      <span className="text-[6.5px] leading-none font-semibold">{label}</span>
    </span>
  )
  const short = clip(text, 92)
  return (
    <span className="absolute inset-0 flex flex-col bg-(--pc-white) text-(--pc-li-text)">
      {/* Header. "+ Follow" stops short of the corner the check badge uses. */}
      <span className="relative flex shrink-0 items-start gap-[6px] px-[9px] pt-[11px] pb-[6px]">
        <span className="flex size-[24px] shrink-0 items-center justify-center rounded-[3px] bg-(--pc-avatar) text-[8px] font-semibold text-(--pc-white)">
          {initials(brand.name)}
        </span>
        <span className="flex min-w-0 flex-col gap-[1.5px] pt-[1px]">
          <span className="truncate text-[8.5px] leading-none font-semibold">{brand.name}</span>
          <span className="text-[6.5px] leading-none text-(--pc-li-muted)">1,204 followers</span>
          <span className="flex items-center gap-[2px] text-[6.5px] leading-none text-(--pc-li-muted)">
            2h ·{GLOBE(7)}
          </span>
        </span>
        <span className="absolute top-[33px] right-[10px] flex items-center gap-[2px] text-[8px] leading-none font-semibold text-(--pc-li-blue)">
          <Svg size={8} stroke="currentColor" width={3}>
            <path d="M12 5v14M5 12h14" />
          </Svg>
          Follow
        </span>
        <span className="absolute top-[12px] right-[12px] text-(--pc-li-muted)">{DOTS_H(11)}</span>
      </span>

      <span className="line-clamp-4 shrink-0 px-[9px] pb-[7px] text-[7.5px] leading-[1.35]">
        {short}
        {short !== text && <span className="text-(--pc-li-muted)">…more</span>}
      </span>

      <span className="relative min-h-0 flex-1 bg-(--pc-black)">
        <Photo media={media} slides={format === 'carousel'} light />
        {format !== 'carousel' && (
          <>
            <span className="absolute bottom-[6px] left-[6px] rounded-[3px] bg-(--pc-scrim-bottom) px-[4px] py-[2px] text-[6.5px] leading-none font-semibold text-(--pc-white)">
              {duration}
            </span>
            <span className="absolute right-[6px] bottom-[5px] flex size-[15px] items-center justify-center rounded-full bg-(--pc-scrim-bottom) text-(--pc-white)">
              <Svg size={9} fill="currentColor">
                <path d="M3 9h4l5-4.5v15L7 15H3V9Z" />
                <path d="m16 9 5 6m0-6-5 6" stroke="currentColor" strokeWidth="2.2" fill="none" />
              </Svg>
            </span>
          </>
        )}
      </span>

      <span className="flex shrink-0 items-center px-[9px] pt-[6px] pb-[5px] text-[6.5px] leading-none text-(--pc-li-muted)">
        <span className="flex">
          <Reaction tone="var(--pc-li-like)">
            <path d={THUMB} />
          </Reaction>
          <Reaction tone="var(--pc-li-celebrate)" shift>
            <path d="M6 13.5 9.5 5a1.4 1.4 0 0 1 2.5 1.2L10.4 10h7.1a1.8 1.8 0 0 1 .3 3.6l-1.3 5.8a2 2 0 0 1-2 1.6H8.5a2.5 2.5 0 0 1-2.5-2.5v-5Z" />
          </Reaction>
          <Reaction tone="var(--pc-li-love)" shift>
            <path d="M12 20s-8-4.7-8-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.4C20 15.3 12 20 12 20Z" />
          </Reaction>
        </span>
        <span className="pl-[3px]">{countOf(counts, 'likes', '86', true)}</span>
        <span className="ml-auto">{tally(counts, ['12 comments', '4 reposts'])}</span>
      </span>

      <span className="mx-[9px] h-px shrink-0 bg-(--pc-li-line)" />
      <span className="flex shrink-0 justify-around px-[4px] pt-[6px] pb-[8px] text-(--pc-li-muted)">
        {action(
          'Like',
          <Svg size={12} stroke="currentColor" width={1.7}>
            <path d={THUMB} />
          </Svg>,
        )}
        {action(
          'Comment',
          <Svg size={12} stroke="currentColor" width={1.7}>
            <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-6l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />
          </Svg>,
        )}
        {action(
          'Repost',
          <Svg size={12} stroke="currentColor" width={1.7}>
            <path d="M7 20 3 16l4-4M3 16h13a4 4 0 0 0 4-4v-1M17 4l4 4-4 4M21 8H8a4 4 0 0 0-4 4v1" />
          </Svg>,
        )}
        {action('Send', PAPER_PLANE(12, 1.7))}
      </span>
    </span>
  )
}

function Reaction({
  tone,
  shift = false,
  children,
}: {
  tone: string
  shift?: boolean
  children: ReactNode
}) {
  return (
    <span
      className={`flex size-[11px] items-center justify-center rounded-full shadow-[0_0_0_1px_var(--pc-white)] ${shift ? '-ml-[3px]' : ''}`}
      style={{ background: tone }}
    >
      <Svg size={7} fill="var(--pc-white)">
        {children}
      </Svg>
    </span>
  )
}

/* ---------- Facebook ---------- */

function FacebookReel({
  media,
  text,
  counts,
}: {
  media: MockMedia
  text: string
  counts?: Counts
}) {
  const { brand } = useBrand()
  const page = useNameOn(brand, 'fb')
  const short = clip(text, 46)
  return (
    <span className="absolute inset-0 bg-(--pc-black) text-(--pc-white)">
      <span className="absolute inset-x-0 top-0 bottom-[24px]">
        <Photo media={media} />
        <Scrims />
        <span
          className="absolute top-[11px] left-[9px] text-[12px] leading-none font-bold"
          style={lift}
        >
          Reels
        </span>

        <span className="absolute right-[7px] bottom-[12px] flex flex-col items-center gap-[11px]">
          <RailItem
            icon={
              <Svg size={16} fill="currentColor">
                <path d={THUMB} />
              </Svg>
            }
            label={countOf(counts, 'likes', '1.2K', true)}
          />
          <RailItem
            icon={
              <Svg size={16} fill="currentColor">
                <path d="M12 2.5c5.5 0 10 4.1 10 9.2s-4.5 9.2-10 9.2c-1.1 0-2.2-.2-3.2-.5L4 22l1.2-4.1A8.8 8.8 0 0 1 2 11.7c0-5.1 4.5-9.2 10-9.2Z" />
              </Svg>
            }
            label={countOf(counts, 'comments', '64', true)}
          />
          <RailItem
            icon={
              <Svg size={16} fill="currentColor">
                <path d="M13 3.6a.8.8 0 0 1 1.4-.6l8.2 8.3a1 1 0 0 1 0 1.4L14.4 21a.8.8 0 0 1-1.4-.6v-4.2c-5.5 0-9 1.7-11.2 5.1-.2.3-.7.2-.7-.2.5-6.5 4.6-11 11.9-11.6V3.6Z" />
              </Svg>
            }
            label={countOf(counts, 'shares', '27', true)}
          />
          <RailItem icon={DOTS_H(13)} />
        </span>

        <span className="absolute right-[36px] bottom-[10px] left-[9px] flex flex-col gap-[4px]">
          <span className="flex items-center gap-[5px] text-[8.5px] leading-none font-semibold">
            <Avatar size={18} />
            <span className="truncate">{page}</span>
            <span className="text-(--pc-dim)">·</span>
            <span className="shrink-0">Follow</span>
          </span>
          {short && (
            <span className="line-clamp-2 text-[8px] leading-[1.3]" style={lift}>
              {short}
              {short !== text && <span className="font-semibold text-(--pc-dim)">… See more</span>}
            </span>
          )}
          <span className="flex items-center gap-[3px] text-[7.5px] leading-none">
            {MUSIC}
            <span className="truncate">{page} · Original audio</span>
          </span>
        </span>
      </span>
      <FacebookNav on="video" dark />
    </span>
  )
}

/** Facebook's tab bar: home, friends, video, marketplace, notifications and the menu. */
function FacebookNav({ on, dark = false }: { on: 'home' | 'video'; dark?: boolean }) {
  const tone = (k: string) =>
    k === on
      ? dark
        ? 'text-(--pc-white)'
        : 'text-(--pc-fb-blue)'
      : dark
        ? 'text-(--pc-dim)'
        : 'text-(--pc-fb-muted)'
  const item = (k: string, icon: ReactNode) => (
    <span className={`flex items-center ${tone(k)}`}>{icon}</span>
  )
  return (
    <span
      className={`absolute inset-x-0 bottom-0 flex h-[24px] items-center justify-around px-[6px] ${dark ? '' : 'shadow-[0_-0.5px_0_var(--pc-fb-line)]'}`}
    >
      {item(
        'home',
        <Svg size={13} fill="currentColor">
          <path d={HOUSE} />
        </Svg>,
      )}
      {item(
        'friends',
        <Svg size={13} fill="currentColor">
          <circle cx="9" cy="8" r="3.6" />
          <path d="M2.4 20c.5-4 3.3-6.2 6.6-6.2s6.1 2.2 6.6 6.2H2.4Z" />
          <circle cx="17" cy="9" r="2.8" />
          <path d="M17.5 13.6c2.4.3 4 2.3 4.3 5.4h-4.1c-.2-2-.9-3.8-2.2-5.1.6-.2 1.3-.3 2-.3Z" />
        </Svg>,
      )}
      {item(
        'video',
        <Svg size={13} fill="currentColor">
          <path d="M4 3.5h16A1.5 1.5 0 0 1 21.5 5v14a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V5A1.5 1.5 0 0 1 4 3.5Zm6 5v7l5.5-3.5L10 8.5Z" />
        </Svg>,
      )}
      {item(
        'marketplace',
        <Svg size={13} fill="currentColor">
          <path d="M3 4h18l1.5 5a3.5 3.5 0 0 1-3 2.6V20.5h-5.3V15h-4.4v5.5H4.5V11.6A3.5 3.5 0 0 1 1.5 9L3 4Z" />
        </Svg>,
      )}
      {item(
        'bell',
        <Svg size={13} fill="currentColor">
          <path d="M12 2.5a6 6 0 0 1 6 6v4.2l1.8 2.9a1 1 0 0 1-.9 1.5H5.1a1 1 0 0 1-.9-1.5L6 12.7V8.5a6 6 0 0 1 6-6Zm-2.6 16h5.2a2.6 2.6 0 0 1-5.2 0Z" />
        </Svg>,
      )}
      {item(
        'menu',
        <Svg size={13} stroke="currentColor" width={2.4}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </Svg>,
      )}
    </span>
  )
}

/** Facebook's feed photo post, light mode. */
function FacebookPost({
  media,
  text,
  counts,
}: {
  media: MockMedia
  text: string
  counts?: Counts
}) {
  const { brand } = useBrand()
  const page = useNameOn(brand, 'fb')
  const short = clip(text, 68)
  const action = (label: string, icon: ReactNode) => (
    <span className="flex items-center gap-[3px]">
      {icon}
      <span className="text-[7px] leading-none font-semibold">{label}</span>
    </span>
  )
  const round = (icon: ReactNode) => (
    <span className="flex size-[13px] items-center justify-center rounded-full bg-(--pc-fb-line) text-(--pc-fb-text)">
      {icon}
    </span>
  )
  return (
    <span className="absolute inset-0 flex flex-col bg-(--pc-white) text-(--pc-fb-text)">
      <span className="flex h-[22px] shrink-0 items-center px-[9px] text-[11.5px] leading-none font-bold tracking-[-0.04em] text-(--pc-fb-blue)">
        facebook
        <span className="ml-auto flex items-center gap-[4px]">
          {round(
            <Svg size={9} stroke="currentColor" width={3}>
              <path d="M12 5v14M5 12h14" />
            </Svg>,
          )}
          {round(SEARCH(8))}
          {round(
            <Svg size={8} fill="currentColor">
              <path d="M12 2.5c5.5 0 10 4.1 10 9.2s-4.5 9.2-10 9.2c-1.1 0-2.2-.2-3.2-.5L4 22l1.2-4.1A8.8 8.8 0 0 1 2 11.7c0-5.1 4.5-9.2 10-9.2Z" />
            </Svg>,
          )}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-[6px] px-[9px] pt-[5px] pb-[5px]">
        <Avatar size={20} />
        <span className="flex min-w-0 flex-col gap-[2px]">
          <span className="truncate text-[8px] leading-none font-semibold">{page}</span>
          <span className="flex items-center gap-[2px] text-[6.5px] leading-none text-(--pc-fb-muted)">
            2h ·{GLOBE(7)}
          </span>
        </span>
        <span className="ml-auto shrink-0 text-(--pc-fb-muted)">{DOTS_H(11)}</span>
      </span>
      {short && (
        <span className="line-clamp-2 shrink-0 px-[9px] pb-[5px] text-[7.5px] leading-[1.35]">
          {short}
          {short !== text && <span className="text-(--pc-fb-muted)">… See more</span>}
        </span>
      )}
      <span className="relative min-h-0 flex-1">
        <Photo media={media} slides light />
      </span>
      {media.slides.count > 1 && (
        <span className="flex shrink-0 justify-center pt-[5px]">
          <Dots slides={media.slides} on="bg-(--pc-fb-blue)" off="bg-(--pc-fb-line)" />
        </span>
      )}
      <span className="flex shrink-0 items-center px-[9px] pt-[6px] pb-[5px] text-[6.5px] leading-none text-(--pc-fb-muted)">
        <span className="flex size-[10px] items-center justify-center rounded-full bg-(--pc-fb-blue)">
          <Svg size={6.5} fill="var(--pc-white)">
            <path d={THUMB} />
          </Svg>
        </span>
        <span className="-ml-[2px] flex size-[10px] items-center justify-center rounded-full bg-(--pc-fb-love) shadow-[0_0_0_1px_var(--pc-white)]">
          <Svg size={6} fill="var(--pc-white)">
            <path d="M12 20s-8-4.7-8-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.4C20 15.3 12 20 12 20Z" />
          </Svg>
        </span>
        <span className="pl-[3px]">{countOf(counts, 'likes', '1.2K', true)}</span>
        <span className="ml-auto">{tally(counts, ['64 comments', '27 shares'])}</span>
      </span>
      <span className="mx-[9px] h-px shrink-0 bg-(--pc-fb-line)" />
      <span className="flex shrink-0 justify-around pt-[6px] pb-[6px] text-(--pc-fb-muted)">
        {action(
          'Like',
          <Svg size={11} stroke="currentColor" width={1.8}>
            <path d={THUMB} />
          </Svg>,
        )}
        {action(
          'Comment',
          <Svg size={11} stroke="currentColor" width={1.8}>
            <path d="M12 3c5 0 9 3.7 9 8.3s-4 8.2-9 8.2c-1 0-2-.1-2.9-.4L4.5 21l1-3.7A8 8 0 0 1 3 11.3C3 6.7 7 3 12 3Z" />
          </Svg>,
        )}
        {action(
          'Share',
          <Svg size={11} stroke="currentColor" width={1.8}>
            <path d="M13.5 4.5 21 12l-7.5 7.5v-4c-5 0-8.2 1.4-10.5 4.5.6-5.6 4-9.6 10.5-10.3V4.5Z" />
          </Svg>,
        )}
      </span>
      <span className="relative mt-auto h-[24px] shrink-0">
        <FacebookNav on="home" />
      </span>
    </span>
  )
}

/* ---------- Stories (Instagram and Facebook) ---------- */

function Story({ channel, media }: { channel: 'ig' | 'fb'; media: MockMedia }) {
  const { brand } = useBrand()
  const name = useNameOn(brand, channel)
  return (
    <span className="absolute inset-0 text-(--pc-white)">
      <Photo media={media} />
      <Scrims top={20} bottom={22} />
      <span className="absolute inset-x-[6px] top-[7px] flex gap-[2px]">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-[2px] flex-1 overflow-hidden rounded-full bg-(--pc-faint)">
            {i === 0 && <span className="block h-full w-[45%] bg-(--pc-white)" />}
          </span>
        ))}
      </span>
      <span
        className="absolute top-[16px] right-[36px] left-[8px] flex items-center gap-[5px]"
        style={lift}
      >
        <Avatar size={18} />
        <span className="truncate text-[8.5px] leading-none font-semibold">
          {channel === 'ig' ? name.slice(1) : name}
        </span>
        <span className="shrink-0 text-[8px] leading-none text-(--pc-dim)">2h</span>
      </span>

      <span className="absolute inset-x-[8px] bottom-[11px] flex items-center gap-[8px]">
        <span className="flex h-[22px] min-w-0 flex-1 items-center rounded-full px-[9px] text-[7.5px] text-(--pc-white) shadow-[inset_0_0_0_0.75px_var(--pc-dim)]">
          Send message
        </span>
        {channel === 'ig' ? (
          <>
            <Svg size={15} stroke="currentColor" width={2}>
              <path d={HEART} />
            </Svg>
            {PAPER_PLANE(14)}
          </>
        ) : (
          <>
            <span className="flex size-[15px] items-center justify-center rounded-full bg-(--pc-fb-blue)">
              <Svg size={9} fill="var(--pc-white)">
                <path d={THUMB} />
              </Svg>
            </span>
            <span className="flex size-[15px] items-center justify-center rounded-full bg-(--pc-fb-love)">
              <Svg size={9} fill="var(--pc-white)">
                <path d="M12 20s-8-4.7-8-10.2A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 8 2.4C20 15.3 12 20 12 20Z" />
              </Svg>
            </span>
          </>
        )}
      </span>
    </span>
  )
}
