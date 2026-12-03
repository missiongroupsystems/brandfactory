/**
 * The Inbox's two views: the Google reviews (the default, `/inbox`) or the comments, mentions and
 * DMs (`/inbox?view=dms`).
 */
export type InboxView = 'messages' | 'reviews'

export const viewOf = (v: string | null | undefined): InboxView =>
  v === 'dms' ? 'messages' : 'reviews'

/** The Inbox's address for a view. */
export const inboxUrl = (view: InboxView): string =>
  view === 'messages' ? '/inbox?view=dms' : '/inbox'
