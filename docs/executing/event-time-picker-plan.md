# Event time picker: plan

**State.** Three looks are behind `?look=a|b|c` (2.83.0). The owner picks one. Without a flag the
Time field is the old select.

## Why

The New event dialog's Time field was a native select of 49 rows (All day, then each half hour from
00:00). On macOS Chrome the list ran far past the dialog and opened at 00:00.

## The looks

- **A** (`ListField`): a pill with the hours; a card with an All day switch and two short lists,
  Start and End, each quarter hour, open on the event's time or the next hour.
- **B** (`TypedField`): a typed start and end ("9", "930", "9:30pm", "21:30"), the arrow keys by a
  quarter hour, and chips: All day, 09:00, 12:00, 19:00.
- **C** (`SwitchField`): All day | Set time (`Segmented`); a start chip and an end chip, each with
  a grid of the hours and the quarter hours.

All three are in `packages/web-next/src/features/schedule/time-field.tsx`; the rules are in
`time-model.ts`. The data stays `start` and `end` ("HH:MM" or `null`); no pack or server change.

## Next, once the owner picks

1. Keep the look picked as the only Time field in `event-form.tsx`; remove the select, the other
   two looks, `timeLookOf` and the `?look=` read.
2. Use the same field for the shoot's Hours (`features/shoot/shoot-page.tsx`, two selects today),
   with the shoot's rules (`moveStart`, `setEnd`; a shoot always has an end).
3. Move this plan to `docs/completions/` beside `event-time-picker-phases-1-to-1.md`.
