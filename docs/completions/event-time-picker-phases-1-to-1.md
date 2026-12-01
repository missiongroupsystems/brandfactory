# Event time picker: phases 1 to 1

Plan: `event-time-picker-plan.md` beside this file; proposal: `event-time-picker-proposal.md`.
Branch `feat/event-time-picker`; web 2.84.0. No pack or server change, no migration.

## Phase 1

### What the owner picked

- Three looks went up behind `?look=a|b|c`: A, two short lists; B, a typed time with chips; C,
  All day | Set time with an hour grid. The owner picked **A**. B, C, the native select and
  `?look=` are gone.

### The Time field

- `features/schedule/time-field.tsx` (`TimeField`) is the event form's Time field, in the dialog
  on a wide screen and in the sheet on a phone. A pill shows the hours: "19:00–21:30", "19:00"
  with no end, or "All day".
- The pill opens a card under it, inside the dialog, so nothing runs past the dialog. The card
  holds an All day switch and two short lists, Start and End, every quarter hour.
- Each list opens on the event's time, or on the next full hour from now (23:45 after 23:00),
  never on 00:00. A start picked turns All day off; an end picked closes the card. End's first
  row is "None". While the event is all day, End is shown dim and out of reach.
- The keyboard: Tab into a list lands on its picked row (or the row it opens at); the arrow keys,
  Page Up and Page Down (an hour by the clock), Home and End move between rows; Enter or Space
  picks. Escape closes the card and gives the focus back to the pill, and never closes the dialog
  under it, wherever the focus is (Safari leaves it on the page after a click). The card closes when
  the focus leaves it, and on a tap or a click outside; a touch that scrolls the phone's sheet
  leaves it open. A press outside closes the card only after its click, so one click on Add event or
  Save works with the card open (Chrome focuses a button on the press, and the card closing at once
  moved the button).
- All day on and off again, with the card open, gives back the hours the event had.
- A card that opens comes into view in the phone's sheet. The dialog's frame (`Dialog` in
  `event-form.tsx`, which the New menu's shoot and the filters also use) scrolls when what it holds
  is taller than the window, so on a short laptop the card never pushes Add event or Save out of
  reach. The press-to-close layer scrolls with the frame, so a wheel over it scrolls too.

### The rules

- `features/schedule/time-model.ts` holds the rules apart from React: `withStart` (what a new
  start does to the end), `endChoices`, `endAfter`, `nextHour`, `nearest` and `rangeText`.
- Two fixes from the review: an end the person cleared ("None") stays cleared when the start
  moves; a start at 23:59 takes no end, since the server refuses an end at the start
  (`0032_calendar.sql`). The end list always offers the end a late start takes (23:59 after
  23:30), so a late start that lost its end can have one again.

### Tests

- `time-model.test.ts`: the rules, the steps and the edges (23:59, overnight, a cleared end).
- `time-field.test.tsx`: the field by mouse and by keyboard, Escape, a press and a scroll
  outside, a cleared end.
- `team-events.test.tsx`: an event added, edited and saved all day through the lists, and Escape
  with the card open keeps the dialog and its draft.

### Shoot and post

- The shoot's Hours use their own selects (`features/shoot/shoot-page.tsx`, 07:00 to 22:00) and a
  post's time is the day picker's chips; neither shares this field, so neither changed. The
  shoot's Hours are the next place for it (the plan's "Later").
