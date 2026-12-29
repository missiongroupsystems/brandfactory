/**
 * The app's routes as the core's moves (`packages/core`, the `brandbase` pack): each becomes one
 * move, `POST /ops/brandbase/<move>` with the input the route's path and body held. The stores
 * keep the route paths the old BrandBase API had; this table is the only place they meet the core.
 */

export const PACK = 'brandbase'

export interface CoreCall {
  op: string
  input: Record<string, unknown>
  /**
   * An effect a person fires by pressing a button: the press is their yes, so the client
   * approves what it sends (`POST /approve/...`) just before the call.
   */
  approveFirst?: boolean
}

type Route = [
  method: string,
  path: RegExp,
  make: (m: string[], body: object, query: URLSearchParams) => CoreCall,
]

// The path's ids come last, so a body cannot point a route at another brand or post.
const ROUTES: Route[] = [
  ['GET', /^\/me$/, () => ({ op: 'account.me', input: {} })],
  // The person's own picture: the core takes the person from the session, never from the body.
  ['POST', /^\/me\/avatar$/, (_m, body) => ({ op: 'account.avatar_upload', input: { ...body } })],
  ['PUT', /^\/me\/avatar$/, (_m, body) => ({ op: 'account.avatar_set', input: { ...body } })],
  ['GET', /^\/brands$/, () => ({ op: 'brand.list', input: {} })],
  // The company's influencer roster: the people the post page's fields offer.
  ['GET', /^\/roster$/, () => ({ op: 'influencer.list', input: {} })],
  // The saved collaborators' Instagram accounts no one on the roster holds, and their names.
  ['GET', /^\/roster\/profiles$/, () => ({ op: 'influencer.profile_list', input: {} })],
  [
    'PUT',
    /^\/roster\/profiles\/([^/]+)\/([^/]+)$/,
    ([org, handle], body) => ({ op: 'influencer.profile_name', input: { ...body, org, handle } }),
  ],
  // A creator's tags, added and removed in the Creators panel.
  [
    'POST',
    /^\/roster\/([^/]+)\/tags$/,
    ([id], body) => ({ op: 'influencer.tag_add', input: { ...body, id } }),
  ],
  [
    'DELETE',
    /^\/roster\/([^/]+)\/tags\/([^/]+)$/,
    ([id, tag]) => ({ op: 'influencer.tag_drop', input: { id, tag } }),
  ],
  // The brands a creator works with, added and removed in the Creators panel; the move checks
  // that the brand is one of the person's own company (pack 1.34.0 names the ones that stay).
  [
    'POST',
    /^\/roster\/([^/]+)\/brands$/,
    ([id], body) => ({ op: 'influencer.brand_link', input: { ...body, id } }),
  ],
  [
    'DELETE',
    /^\/roster\/([^/]+)\/brands\/([^/]+)$/,
    ([id, brand]) => ({ op: 'influencer.brand_unlink', input: { id, brand } }),
  ],
  // The accounts that are no creators, and the mark "Not a creator" (pack 1.28.0).
  ['GET', /^\/roster\/hidden$/, () => ({ op: 'influencer.hidden_list', input: {} })],
  [
    'POST',
    /^\/roster\/hidden$/,
    (_m, body) => ({ op: 'influencer.not_creator', input: { ...body } }),
  ],
  // One creator of the KOL sheet, from the Creators page's import.
  [
    'POST',
    /^\/roster\/import$/,
    (_m, body) => ({ op: 'influencer.sheet_row', input: { ...body } }),
  ],
  // A creator's engagements and invitations, by the engagement's own id once made.
  [
    'POST',
    /^\/roster\/([^/]+)\/engagements$/,
    ([id], body) => ({ op: 'influencer.engagement_add', input: { ...body, id } }),
  ],
  [
    'PATCH',
    /^\/roster\/engagements\/([^/]+)$/,
    ([id], body) => ({ op: 'influencer.engagement_edit', input: { ...body, id } }),
  ],
  [
    'DELETE',
    /^\/roster\/engagements\/([^/]+)$/,
    ([id]) => ({ op: 'influencer.engagement_drop', input: { id } }),
  ],
  // A creator's personal data: read only when the panel shows it, never with the list.
  [
    'GET',
    /^\/roster\/([^/]+)\/contact$/,
    ([id]) => ({ op: 'influencer.contact_read', input: { id } }),
  ],
  [
    'PATCH',
    /^\/roster\/([^/]+)\/contact$/,
    ([id], body) => ({ op: 'influencer.contact_edit', input: { ...body, id } }),
  ],
  // A creator's accounts: one added, or its stats set by hand; one removed.
  [
    'PUT',
    /^\/roster\/([^/]+)\/accounts$/,
    ([id], body) => ({ op: 'influencer.account_save', input: { ...body, id } }),
  ],
  [
    'DELETE',
    /^\/roster\/([^/]+)\/accounts\/([^/]+)\/([^/]+)$/,
    ([id, platform, handle]) => ({
      op: 'influencer.account_drop',
      input: { id, platform, handle },
    }),
  ],
  // One roster person with the team's notes (the list leaves them out).
  ['GET', /^\/roster\/([^/]+)$/, ([id]) => ({ op: 'influencer.read', input: { id } })],
  // A roster person's name, status or notes, fixed from a row or the Creators panel.
  [
    'PATCH',
    /^\/roster\/([^/]+)$/,
    ([id], body) => ({ op: 'influencer.edit', input: { ...body, id } }),
  ],
  ['POST', /^\/brands$/, (_m, body) => ({ op: 'brand.create', input: { ...body } })],
  ['GET', /^\/brands\/([^/]+)\/state$/, ([b]) => ({ op: 'brand.state', input: { brand: b } })],
  // The brand's insights between two days: its posts, reels and stories with their counts, the
  // account's own figures by day, and the company's tags (pack 1.43.0).
  [
    'GET',
    /^\/brands\/([^/]+)\/insights$/,
    ([b], _body, query) => ({
      op: 'insight.list',
      input: { brand: b, from: query.get('from'), to: query.get('to') },
    }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/insights\/labels$/,
    ([b], body) => ({ op: 'insight.label_save', input: { ...body, brand: b } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/insights\/posts\/([^/]+)\/([^/]+)\/labels$/,
    ([b, channel, key], body) => ({
      op: 'insight.label_set',
      input: { ...body, brand: b, channel, key },
    }),
  ],
  // A post left out of the insights, such as a test post, or put back (pack 1.44.0).
  [
    'PUT',
    /^\/brands\/([^/]+)\/insights\/posts\/([^/]+)\/([^/]+)\/hidden$/,
    ([b, channel, key], body) => ({
      op: 'insight.hide',
      input: { ...body, brand: b, channel, key },
    }),
  ],
  // The brand's Google reviews, read by the server's job from its Google Business Profile.
  ['GET', /^\/brands\/([^/]+)\/reviews$/, ([b]) => ({ op: 'review.list', input: { brand: b } })],
  [
    'POST',
    /^\/brands\/([^/]+)\/posts$/,
    ([b], body) => ({ op: 'post.create_draft', input: { ...body, brand: b } }),
  ],
  [
    'PATCH',
    /^\/brands\/([^/]+)\/posts\/([^/]+)$/,
    ([b, id], body) => ({ op: 'post.edit', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/posts\/([^/]+)\/move$/,
    ([b, id], body) => ({ op: 'post.move', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/posts\/([^/]+)\/mark$/,
    ([b, id], body) => ({ op: 'post.mark', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/posts\/([^/]+)$/,
    ([b, id]) => ({ op: 'post.unplan', input: { brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/posts\/([^/]+)\/send$/,
    ([b, id], body) => ({ op: 'post.schedule', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/ideas$/,
    ([b], body) => ({ op: 'idea.create', input: { ...body, brand: b } }),
  ],
  [
    'PATCH',
    /^\/brands\/([^/]+)\/ideas\/([^/]+)$/,
    ([b, id], body) => ({ op: 'idea.edit', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/ideas\/([^/]+)$/,
    ([b, id]) => ({ op: 'idea.drop', input: { brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/ideas\/([^/]+)\/plan$/,
    ([b, id], body) => ({ op: 'idea.plan', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/ideas\/([^/]+)\/place$/,
    ([b, id], body) => ({ op: 'idea.place', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/ideas\/([^/]+)\/calendar$/,
    ([b, id], body) => ({ op: 'idea.to_calendar', input: { ...body, brand: b, id } }),
  ],
  // The team's own events on the calendar ("Our events").
  [
    'POST',
    /^\/brands\/([^/]+)\/events$/,
    ([b], body) => ({ op: 'event.create', input: { ...body, brand: b } }),
  ],
  [
    'PATCH',
    /^\/brands\/([^/]+)\/events\/([^/]+)$/,
    ([b, id], body) => ({ op: 'event.edit', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/events\/([^/]+)$/,
    ([b, id]) => ({ op: 'event.drop', input: { brand: b, id } }),
  ],
  // The person's own calendar feed: when it was made, and a new secret address.
  ['GET', /^\/me\/calendar$/, () => ({ op: 'calendar.link', input: {} })],
  ['POST', /^\/me\/calendar$/, () => ({ op: 'calendar.link_reset', input: {} })],
  [
    'POST',
    /^\/brands\/([^/]+)\/shoots$/,
    ([b], body) => ({ op: 'shoot.create', input: { ...body, brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/shoots\/on-day$/,
    ([b], body) => ({ op: 'shoot.on_day', input: { ...body, brand: b } }),
  ],
  [
    'PATCH',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)$/,
    ([b, id], body) => ({ op: 'shoot.edit', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)$/,
    ([b, id]) => ({ op: 'shoot.drop', input: { brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/ideas$/,
    ([b, id], body) => ({ op: 'shoot.add_idea', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/ideas\/([^/]+)$/,
    ([b, id, ideaId], _body, query) => ({
      op: 'shoot.remove_idea',
      input: { brand: b, id, ideaId, ...(query.get('leave') === '1' && { leave: true }) },
    }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/order$/,
    ([b, id], body) => ({ op: 'shoot.order', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/crew$/,
    ([b, id], body) => {
      // The body names the crew member by `id`; the move keeps `id` for the shoot.
      const { id: crewId, ...person } = body as { id?: string }
      return { op: 'shoot.add_crew', input: { ...person, brand: b, id, crewId } }
    },
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/crew\/([^/]+)$/,
    ([b, id, crewId]) => ({ op: 'shoot.remove_crew', input: { brand: b, id, crewId } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/crew\/([^/]+)\/email$/,
    ([b, id, crewId], body) => ({
      op: 'shoot.crew_email',
      input: { ...body, brand: b, id, crewId },
    }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/crew\/([^/]+)\/reply$/,
    ([b, id, crewId], body) => ({ op: 'shoot.reply', input: { ...body, brand: b, id, crewId } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/invites$/,
    // A write since pack 1.40.0: Launchpad sends the invites, so the press needs no yes of its own.
    ([b, id]) => ({ op: 'shoot.invite', input: { brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/shoots\/([^/]+)\/launchpad-problem$/,
    // What Launchpad could not do for a shoot, put away once seen to (pack 1.46.0).
    ([b, id]) => ({ op: 'launchpad.problem_dismiss', input: { brand: b, key: `shoot:${id}` } }),
  ],
  // The person's own read marks in the Inbox, and Mark all as read for one brand (pack 1.35.0).
  ['GET', /^\/inbox\/seen$/, () => ({ op: 'inbox.seen', input: {} })],
  [
    'PUT',
    /^\/brands\/([^/]+)\/inbox\/seen$/,
    ([b], body) => ({ op: 'inbox.mark_seen', input: { ...body, brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/inbox\/clear-noise$/,
    ([b]) => ({ op: 'inbox.clear_noise', input: { brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/inbox\/([^/]+)\/reply$/,
    ([b, id], body) => ({ op: 'inbox.reply', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/inbox\/([^/]+)\/send-to$/,
    ([b, id], body) => ({ op: 'inbox.send_to', input: { ...body, brand: b, id } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/voice$/,
    ([b], body) => ({ op: 'kit.voice', input: { ...body, brand: b } }),
  ],
  // The brand's guide for review replies, versioned as the voice (pack 1.31.0).
  [
    'GET',
    /^\/brands\/([^/]+)\/kit\/review-guide$/,
    ([b]) => ({ op: 'kit.review_guide', input: { brand: b } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/review-guide$/,
    ([b], body) => ({ op: 'kit.review_guide_save', input: { ...body, brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/kit\/voice\/restore$/,
    ([b], body) => ({ op: 'kit.voice_restore', input: { ...body, brand: b } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/colours$/,
    ([b], body) => ({ op: 'kit.colours', input: { ...body, brand: b } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/logo$/,
    ([b], body) => ({ op: 'kit.logo', input: { ...body, brand: b } }),
  ],
  // The brand's logos: one added after an upload, one made the main logo, one removed.
  [
    'POST',
    /^\/brands\/([^/]+)\/kit\/logos$/,
    ([b], body) => ({ op: 'kit.logo_add', input: { ...body, brand: b } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/logos\/([^/]+)\/main$/,
    ([b, id]) => ({ op: 'kit.logo_main', input: { brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/kit\/logos\/([^/]+)$/,
    ([b, id]) => ({ op: 'kit.logo_drop', input: { brand: b, id } }),
  ],
  // The line under the brand's name on its page.
  [
    'PUT',
    /^\/brands\/([^/]+)\/line$/,
    ([b], body) => ({ op: 'brand.line', input: { ...body, brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/kit\/files$/,
    ([b], body) => ({ op: 'kit.file_add', input: { ...body, brand: b } }),
  ],
  [
    'PATCH',
    /^\/brands\/([^/]+)\/kit\/files\/([^/]+)$/,
    ([b, id], body) => ({ op: 'kit.file_rename', input: { ...body, brand: b, id } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/kit\/files\/([^/]+)\/version$/,
    ([b, id], body) => ({ op: 'kit.file_version', input: { ...body, brand: b, id } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/kit\/files\/([^/]+)$/,
    ([b, id]) => ({ op: 'kit.file_drop', input: { brand: b, id } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/connections\/([^/]+)$/,
    ([b, key], body) => ({ op: 'connection.set', input: { ...body, brand: b, key } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/tiktok-defaults$/,
    ([b], body) => ({ op: 'brand.tiktok_defaults', input: { ...body, brand: b } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/locations$/,
    ([b], body) => ({ op: 'brand.location_add', input: { ...body, brand: b } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/locations\/([^/]+)$/,
    ([b, label]) => ({ op: 'brand.location_drop', input: { brand: b, label } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/collaborators$/,
    ([b], body) => ({ op: 'brand.collaborator_add', input: { ...body, brand: b } }),
  ],
  [
    'DELETE',
    /^\/brands\/([^/]+)\/collaborators\/([^/]+)\/([^/]+)$/,
    ([b, platform, handle]) => ({
      op: 'brand.collaborator_drop',
      input: { brand: b, platform, handle },
    }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/pasted$/,
    ([b], body) => ({ op: 'pasted.add', input: { ...body, brand: b } }),
  ],
  [
    'GET',
    /^\/brands\/([^/]+)\/share\/(idea|shoot)\/([^/]+)$/,
    ([b, kind, id]) => ({ op: 'share.link', input: { brand: b, kind, id } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/share\/(idea|shoot)\/([^/]+)$/,
    ([b, kind, id], body) => ({ op: 'share.set', input: { ...body, brand: b, kind, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/comments\/([^/]+)\/replies$/,
    ([b, id], body) => ({ op: 'comment.reply', input: { ...body, brand: b, id } }),
  ],
  [
    'PUT',
    /^\/brands\/([^/]+)\/comments\/([^/]+)\/done$/,
    ([b, id], body) => ({ op: 'comment.done', input: { ...body, brand: b, id } }),
  ],
  [
    'POST',
    /^\/brands\/([^/]+)\/media$/,
    ([b], body) => ({ op: 'media.create', input: { ...body, brand: b } }),
  ],
]

/**
 * The brands' own accounts, which the server holds beside the core (`packages/connect`):
 * Pinterest's sign-in, its boards and pins read live, TikTok's sign-in, the send of a planned
 * video to the brand's TikTok inbox and the account's public videos read live, the brand's Instagram account and Facebook Page (posted to
 * through Make, or linked by our own Meta app's sign-in), and forgetting an account. These go to the server as they are, not as moves.
 */
const ACCOUNT_ROUTES: Array<[method: string, path: RegExp]> = [
  ['POST', /^\/brands\/[^/]+\/pinterest\/connect$/],
  ['POST', /^\/pinterest\/callback$/],
  ['POST', /^\/pinterest\/connect-all$/],
  ['GET', /^\/brands\/[^/]+\/pinterest(\/pins)?$/],
  ['PUT', /^\/brands\/[^/]+\/pinterest$/],
  ['DELETE', /^\/brands\/[^/]+\/pinterest$/],
  ['POST', /^\/brands\/[^/]+\/tiktok\/connect$/],
  ['POST', /^\/tiktok\/callback$/],
  ['DELETE', /^\/brands\/[^/]+\/tiktok$/],
  ['GET', /^\/brands\/[^/]+\/tiktok\/videos$/],
  ['POST', /^\/brands\/[^/]+\/posts\/[^/]+\/tiktok$/],
  ['GET', /^\/brands\/[^/]+\/posts\/[^/]+\/tiktok$/],
  ['PUT', /^\/brands\/[^/]+\/make\/(instagram|facebook)$/],
  ['DELETE', /^\/brands\/[^/]+\/make\/(instagram|facebook)$/],
  ['POST', /^\/brands\/[^/]+\/meta\/connect$/],
  ['POST', /^\/meta\/(callback|select)$/],
  ['DELETE', /^\/brands\/[^/]+\/meta$/],
  ['GET', /^\/brands\/[^/]+\/meta\/pictures$/],
  ['POST', /^\/brands\/[^/]+\/inbox\/[^/]+\/meta-(reply|hide)$/],
  ['GET', /^\/brands\/[^/]+\/meta\/(instagram|facebook)\/posts$/],
  ['GET', /^\/brands\/[^/]+\/posts\/[^/]+\/collaborators$/],
  ['GET', /^\/brands\/[^/]+\/instagram\/accounts\/[^/]+$/],
  ['POST', /^\/brands\/[^/]+\/insights\/refresh$/],
  // Saving by DM: the company's save accounts, and who may save.
  ['GET', /^\/brands\/[^/]+\/saving(\/faces)?$/],
  ['POST', /^\/brands\/[^/]+\/saving\/connect$/],
  ['PUT', /^\/brands\/[^/]+\/saving\/(accounts|people)\/[^/]+$/],
  ['DELETE', /^\/brands\/[^/]+\/saving\/(accounts|people)\/[^/]+$/],
  // Google Business Profile: the sign-in, the brand's location, Post reply and Regenerate.
  ['POST', /^\/brands\/[^/]+\/google\/connect$/],
  ['POST', /^\/google\/(callback|connect-all)$/],
  ['GET', /^\/brands\/[^/]+\/google$/],
  ['PUT', /^\/brands\/[^/]+\/google\/location$/],
  ['DELETE', /^\/brands\/[^/]+\/google$/],
  ['POST', /^\/brands\/[^/]+\/reviews\/[^/]+\/(reply|draft)$/],
  // Google Calendar: the sign-in, the calendars a brand reads, Disconnect.
  ['POST', /^\/brands\/[^/]+\/gcal\/connect$/],
  ['POST', /^\/gcal\/(callback|connect-all)$/],
  ['GET', /^\/brands\/[^/]+\/gcal$/],
  ['PUT', /^\/brands\/[^/]+\/gcal\/calendars$/],
  ['DELETE', /^\/brands\/[^/]+\/gcal$/],
]

/** Whether a route is one of the accounts' routes on the server. */
export const isAccountRoute = (method: string, path: string) =>
  ACCOUNT_ROUTES.some(([m, pattern]) => m === method && pattern.test(path))

/** The move a route becomes on the core, or null when the route is not ported yet. */
export function coreCall(method: string, path: string, body: unknown): CoreCall | null {
  const [bare = '', search = ''] = path.split('?')
  for (const [m, pattern, make] of ROUTES) {
    const match = m === method ? pattern.exec(bare) : null
    if (match) {
      const parts = match.slice(1).map((p) => decodeURIComponent(p))
      return make(parts, (body ?? {}) as object, new URLSearchParams(search))
    }
  }
  return null
}

/**
 * The guest's routes (no sign-in), as guest moves: `POST /guest/brandbase/<move>` with the
 * link's token in the input. The token is the right; the core runs the move with no person.
 */
const GUEST_ROUTES: Route[] = [
  ['GET', /^\/share\/([^/]+)$/, ([token]) => ({ op: 'guest.view', input: { token } })],
  [
    'POST',
    /^\/share\/([^/]+)\/comments$/,
    ([token], body) => ({ op: 'guest.comment', input: { ...body, token } }),
  ],
  [
    'PATCH',
    /^\/share\/([^/]+)\/brief$/,
    ([token], body) => ({ op: 'guest.edit', input: { ...body, token } }),
  ],
]

/** The guest move a share route becomes on the core, or null when there is none. */
export function guestCall(method: string, path: string, body: unknown): CoreCall | null {
  for (const [m, pattern, make] of GUEST_ROUTES) {
    const match = m === method ? pattern.exec(path) : null
    if (match) {
      const parts = match.slice(1).map((p) => decodeURIComponent(p))
      return make(parts, (body ?? {}) as object, new URLSearchParams())
    }
  }
  return null
}
