# Inbox and Reviews in one: proposal

## What the owner asked

> "I think we should merge the Reviews and Inbox pages into one. There are too many things in the
> top bar now."

And, added while the work was under way:

> "Inbox should show a little red badge to show that there are x many things to reply to. They
> should also be able to clear this using a read all button or something."

The top bar had seven items (Schedule, Ideas, Creators, Feed, Inbox, Reviews, Bubbles), and the
phone tab bar the same seven. Inbox counted its messages quietly; Reviews counted its reviews to
reply to on its own.

## What changes

- **One Inbox.** The header and the phone tab bar have one Inbox item and no Reviews. `/reviews`
  redirects to `/inbox?view=reviews` (with its `look`), so a bookmark or a shared link still lands
  on the reviews.
- **One red badge.** The Inbox item carries a small red badge: the messages and the reviews to
  reply to that the person has not marked as read. Hidden at 0, "99+" above 99. It follows the
  brand switcher: the brand's, or every brand's on the Inbox's All brands.
- **Mark all as read.** A quiet text button in the Inbox, shown only while something is unread,
  clears the badge for what is on screen (one brand, or every brand on All brands). It posts,
  hides and clears nothing: a review stays in To reply until its reply posts. A message or a
  review that arrives after it counts again.
- **Read marks per person.** In the demo they are kept in the browser. On the core they are the
  person's own (pack 1.33.0): a table `inbox_seen` (person, brand, item) under row rules that
  let a person see and change only their own marks on a brand they reach, and two moves,
  `inbox.seen` (the caller's marks) and `inbox.mark_seen` (the brand's marks become the items
  given, so marks for items that have left drop away). Only a person marks as read, not an agent.
  Nothing read-related existed before: `inbox.meta_read` is an internal read of one message for a
  Meta reply, not a read state.
- **Every function kept.** Messages: the three reply directions, Send, Hide, Send to a person,
  the Muted fold, the Comments and DMs filters, the phone's full screen. Reviews: the AI draft,
  Regenerate, Post reply and Edit, To reply / Posted / All, the 1–3 star filter, the rating
  summary, the brand strip on All brands, the phone's full screen. All brands now covers the
  messages too: every brand's messages in one list, each marked with its brand.

## Three looks, for the owner to pick one

Behind `?look=a|b|c` (A when none is named; a look named once is kept for the session).

- **A, a switch.** A quiet segmented control under the title, "Messages 8 · Reviews 5". Each view
  keeps its own layout, as the two pages had it. Mark all as read sits at the end of that row.
- **B, one stream, newest first.** Messages and reviews in one list, newest first. Each row has
  the same shape: the face with its source's mark (Instagram, TikTok, Facebook, Google), the name,
  a review's stars, the age, one line of the words. Chips filter by source, each with a logo and a
  count. The pane fits the item: the thread and reply box for a message, the review and its AI
  draft for a review. The Google chip brings the rating summary, To reply / Posted / All and the
  star filter.
- **C, one queue, most urgent first.** The same list and pane, but complaints and reviews of two
  stars or fewer lead, then the rest newest first; text tabs filter by kind (All, Comments, DMs,
  Reviews), as the old Inbox's tabs did.

Once the owner picks, the other two looks and the flag are deleted, and this proposal and its
plan move to `docs/completions/` with a completion document.

## Out of scope

- A read state per item ("read" and "unread" rows). Only the badge clears.
- Bubbles' cards still link to `/inbox`; they need no change.
