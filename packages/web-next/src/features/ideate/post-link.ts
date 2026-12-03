/** A post a link names: its own address, its platform, the account, and the idea it seeds. */
export interface PostLink {
  link: string
  platform: 'ig' | 'tt'
  /** The `@name` the address holds, else the platform's name. */
  account: string
  /** A story for a story; a reel for the rest, as no format says "a post of any kind". */
  format: 'reel' | 'story'
}

/** The kinds of post on Instagram, after an optional account name. */
const IG_POST = new Set(['p', 'reel', 'reels', 'tv'])

/** Share trackers Instagram and TikTok add to a copied link. */
const TRACKERS = /^(igsh|igshid|utm_.*|_t|_r|is_from_webapp|sender_device)$/

/** An account name as Instagram and TikTok allow it. */
const NAME = /^[A-Za-z0-9._]{1,30}$/

/** A part of the path, decoded, or none when it is not valid. */
function decoded(part: string | undefined): string | undefined {
  if (part === undefined) return undefined
  try {
    return decodeURIComponent(part)
  } catch {
    return undefined
  }
}

/** `@name` for a valid account name, else the platform's name. */
const accountOf = (name: string | undefined, fallback: string) =>
  name !== undefined && NAME.test(name) ? `@${name}` : fallback

/**
 * A pasted link to one post on Instagram or TikTok, or null. The core takes the same links: https
 * (http is upgraded), the site or one name before it, no user name, password or port.
 */
export function readPostLink(raw: string): PostLink | null {
  let url: URL
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password || url.port) return null
  url.protocol = 'https:'
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKERS.test(key)) url.searchParams.delete(key)
  }
  url.hash = ''
  const on = (site: 'instagram' | 'tiktok') =>
    new RegExp(`^([a-z0-9-]+\\.)?${site}\\.com$`).test(url.hostname)
  const parts = url.pathname.split('/').filter(Boolean).map(decoded)

  if (on('instagram')) {
    // A story: /stories/<name>/<id>. Highlights are not one post.
    if (parts[0] === 'stories') {
      if (parts[1] === 'highlights' || !parts[2]) return null
      return {
        link: url.href,
        platform: 'ig',
        account: accountOf(parts[1], 'Instagram'),
        format: 'story',
      }
    }
    // A post: /p/<id>, /reel/<id> or /tv/<id>, or the same after the account's name.
    const named = !IG_POST.has(parts[0] ?? '')
    const [kind, id] = named ? [parts[1], parts[2]] : [parts[0], parts[1]]
    if (!kind || !IG_POST.has(kind) || !id) return null
    return {
      link: url.href,
      platform: 'ig',
      account: accountOf(named ? parts[0] : undefined, 'Instagram'),
      format: 'reel',
    }
  }

  if (on('tiktok')) {
    // A short link (vm.tiktok.com/<code>, tiktok.com/t/<code>) or /@<name>/video|photo/<id>.
    const short = url.hostname !== 'tiktok.com' && url.hostname !== 'www.tiktok.com'
    const handle = parts[0]?.startsWith('@') ? parts[0].slice(1) : undefined
    const post =
      handle !== undefined
        ? (parts[1] === 'video' || parts[1] === 'photo') && Boolean(parts[2])
        : short
          ? parts.length === 1
          : parts[0] === 't' && parts.length === 2
    if (!post) return null
    return { link: url.href, platform: 'tt', account: accountOf(handle, 'TikTok'), format: 'reel' }
  }

  return null
}
