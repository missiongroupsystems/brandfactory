# Event time picker: plan

**State.** Done in 2.83.0: the owner picked look A; it is the only Time field of the event form,
with no `?look=` flag. Completion: `event-time-picker-phases-1-to-1.md` beside this file.

## Why

The New event dialog's Time field was a native select of 49 rows (All day, then each half hour from
00:00). On macOS Chrome the list ran far past the dialog and opened at 00:00.

## Phase 1

1. Build three looks behind `?look=a|b|c`, the select without a flag: A (two short lists), B (a
   typed time with chips), C (All day | Set time with an hour grid).
2. Move the rules of the hours to `features/schedule/time-model.ts`, with tests.
3. Screenshots of each look at 1440×900, on a Pixel 7 and an iPhone 15, for the owner to pick.
4. Once the owner picks: keep the look picked as the only Time field in `event-form.tsx`; remove
   the select, the other two looks, the `?look=` read and what served only them.

## Later

- Use the same field for the shoot's Hours (`features/shoot/shoot-page.tsx`, two selects today),
  with the shoot's rules (`moveStart`, `setEnd`; a shoot always has an end).
