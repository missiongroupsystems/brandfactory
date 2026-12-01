# Event time picker: proposal

**State.** Done in 2.83.0. The owner picked look A of three; the other two are gone. Completion:
`event-time-picker-phases-1-to-1.md` beside this file.

**Problem.** The New event dialog's Time field was a native select: All day, then each half hour
from 00:00 to 23:30. On macOS Chrome it opened as a system list of 49 rows that ran far past the
dialog and started at 00:00. The owner wanted a field that is more premium and more intuitive.

**Proposal.** Build three looks behind `?look=a|b|c` and let the owner pick one. Each look fits
inside the dialog, works by keyboard, shows the chosen time clearly, and keeps the data
(`start` and `end`, "HH:MM" or `null`) and the moves. No pack or server change.

- **A.** A pill that opens two short lists, Start and End, on the next hour. (Picked.)
- **B.** A typed time ("9", "930", "9:30pm") with chips for usual starts and All day.
- **C.** All day | Set time, with a start chip and an end chip that open an hour and minute grid.

**Scope.** The event form only. The shoot's Hours use their own selects and a post's time is the
day picker's chips. Plan: `event-time-picker-plan.md`.
