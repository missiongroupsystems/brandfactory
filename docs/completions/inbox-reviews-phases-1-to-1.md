# Inbox and Reviews in one: phases 1 to 1

## Phase 1: one Inbox, the split, the red badge

Proposal: `inbox-reviews-proposal.md`. Plan: `inbox-reviews-plan.md`. Version 2.90.0. Pack 1.35.0,
migration `0039_inbox_seen.sql` (additive), after #61 (pack 1.31.0, `0037`) and #62 (pack 1.32.0,
`0038`) and #63 (2.89.0, pack 1.34.0, no migration).

### What changed

- **One Inbox.** The header and the phone tab bar have one Inbox item with one red badge (the
  messages and the reviews to reply to that the person has not marked as read, "99+" above 99).
  `/inbox` opens on the reviews, `/inbox?view=dms` on the comments, mentions and DMs, and
  `/reviews` redirects to `/inbox`. Bubbles' Inbox cards open `/inbox?view=dms`.
- **The split (the owner's pick).** The left column: a picker, Reviews first; one filter row (To
  reply N, Posted and a star menu for the reviews; a chip per source for the DMs); then quiet rows.
  The right column: the open review with its AI draft, or the thread with its reply box. The head
  is "Inbox" with Mark all as read on its line. The header is opaque. The three trial looks and
  `?look=` are gone.
- **The DMs.** The complaints come first, then the newest, and each complaint row carries its mark.
  A brand whose account needs a new sign-in shows "Reconnect your accounts".
- **The reply's motion** (`features/inbox/motion.tsx`). One controller and one curve,
  `cubic-bezier(0.2, 0, 0, 1)`: confirm 300 ms (the button turns to "Posted" or "Sent", the box
  cross-fades into the posted panel with a green check that pops, draws and rings), hold 800 ms,
  leave 350 ms (the row folds while the card cross-fades to the next item, its height eased). A
  click on another item, a filter change or `pagehide` ends it at once, and the work lands. With
  reduced motion, nothing moves. A DM reply goes to the server when Send is pressed; the row
  leaves after the motion, unless the server refused it. Hide shows no "Sent".
- **Read marks on the core.** Moves `inbox.seen` and `inbox.mark_seen`, only for a person (rule
  `inbox.seen_by_a_person`, also on the read). A brand whose messages or reviews have not loaded
  keeps its earlier marks of that kind, first, under the 1000-mark limit. A save that fails loads
  the stored marks again; a press while the marks could not load reads them first, and says so
  when that fails too. An item holds the longest review id the pack takes (`r:` and 400
  characters). Mark all as read reads the stored marks first and saves what is open merged with
  them, so one device does not undo another; the marks load again on the live signal and the
  poll. Past 1000 open items on a brand, one quiet line says the rest stay unread.
- **Poll and refusals.** Without the live signal, the Inbox of all brands asks every 30 s. A reply
  refused after its row left comes back with its words and the line that it did not send.
- **Removed.** The old Reviews page (`Reviews`, `BrandStrip`, `ListAndPane`, `Filters`,
  `RatingBlock`, `useToReply`), the Inbox's old list and `nextAfter`.

### Verified

- Tests: `inbox-split.test.tsx` (the nav, Mark all as read, the picker, the filter row, Post reply
  and Send with their hold and leave, a click and a tab closed mid-flow, a post that lands after a
  move, the complaints first, the directions locked while sent, reduced motion, All brands),
  `inbox-lapsed.test.tsx`, `seen-remote.test.tsx`, `seen-count.test.ts`, `inbox-cards.test.tsx`,
  `meta-inbox-remote.test.tsx` (a reply sent at once, no "Sent" on Hide), `tests/seen.json` (an
  agent may not read or mark; the longest review id).
- Browser (Playwright, static data, 1440x900 and an iPhone 15): the reviews with a draft, the DMs,
  the filter menu, All brands, the phone. The motion recorded with a per-frame trace of the rows'
  and the card's boxes: no height jump and no blank frame.
- Contrast on `--page` (#fff): ink-2 7.50:1, ink-3 5.21:1 (4.73:1 on `--surface`), white on
  `--live` 4.99:1, white on ink 18.73:1. ink-4 (3.47:1) is on text no one clicks.
- Four code review passes; the last had no high or medium item, and its nits are fixed.

### Left

- Production verification after the deploy: the badge, Mark all as read and a real reply on the
  live app.
- #63 (pack 1.34.0) merges first; #65 takes 2.88.0. The numbers are agreed.
