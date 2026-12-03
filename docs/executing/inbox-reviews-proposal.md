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

- **One Inbox.** The header and the phone tab bar have one Inbox item and no Reviews. `/inbox`
  opens on the reviews, and `/reviews` redirects to `/inbox`, so a bookmark or a shared link still
  lands on the reviews. `/inbox?view=dms` opens the comments, mentions and DMs.
- **One red badge.** The Inbox item carries a small red badge: the messages and the reviews to
  reply to that the person has not marked as read. Hidden at 0, "99+" above 99. It follows the
  brand switcher: the brand's, or every brand's on the Inbox's All brands.
- **Mark all as read.** An outlined button with a check on the title's line, disabled while
  nothing is unread, clears the badge for what is on screen (one brand, or every brand on All brands). It posts,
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
  the Muted fold, a filter by source, the phone's full screen. Reviews: the AI draft, Regenerate,
  Post reply and Edit, To reply and Posted, the 1–3 star filter, the phone's full screen. All
  brands covers the messages too: every brand's items in one list, each marked with its brand's
  logo.

## The layout (the owner's pick)

Three looks were on trial behind `?look=`; the owner picked a fourth, the split, and then cleaned
it up. It is the only layout; the looks and the flag are gone.

- **The left column.** A grey segmented picker, Reviews first and the default ("Reviews 5 | DMs
  8"); each side counts what it has to reply to, and the DMs count agrees with the All chip under
  it. Under the picker, one filter row: for the reviews, "To reply N", "Posted" and a small filter
  button whose menu holds "All stars" and "1–3 stars" (no rating line); for the DMs, a chip per
  source (All, Instagram, TikTok, Facebook) with its count. Then the list.
- **A row.** The name in ink, a review's stars, the brand's logo on All brands only, the age and a
  small unread dot. A DM's face carries its source's mark; a review's face has none. No draft
  mark, no posted tick, no brand summary over the list on All brands.
- **The right column.** The open item: the thread and its reply box, or the review and its AI
  draft. The draft box keeps Regenerate; the line naming the brand's voice is gone.
- **The head.** "Inbox" alone, with Mark all as read on its line. The header is opaque, so the
  page does not show through it as it scrolls.
- **Contrast.** Every text a person clicks reads at 4.5:1 or more; one dark button only (Post
  reply or Send); a picked chip and the star filter are outlined.

## The reply's motion

One sequence, for Post reply and Send, on one curve (`cubic-bezier(0.2, 0, 0, 1)`), run by one
controller with one timer; a click on another item ends it at once and the reply still lands.

1. **Confirm (300 ms).** The button keeps its width while its words lift out and a check with
   "Posted" or "Sent" rises in, ink easing to green. The reply box fades out over the posted
   panel ("Posted on Google · Just now", "Sent on Instagram · Just now"), and the height eases
   from the one to the other. The panel's green circle pops (0.6 to 1.08, then 1), its white
   check draws from left to right, one soft ring goes out, and the words rise in after the check.
2. **Hold (800 ms).** The person sees it went.
3. **Leave (350 ms).** The row folds, fades and slides 8 px while the card cross-fades to the next
   item (the old clears first, the next rises 6 px in), with the card's height eased. With
   nothing left, "All caught up".

With reduced motion nothing moves: the panel and its check show, then the next item at once.

## Out of scope

- A read state per item ("read" and "unread" rows). Only the badge clears.
- Bubbles' cards still link to `/inbox`; they need no change.
