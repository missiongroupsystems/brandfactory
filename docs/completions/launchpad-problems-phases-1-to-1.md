# Launchpad problems on shoots — phases 1 to 1

Mission asked, on 29 December 2026, that errors from Launchpad come back to BrandBase when a shoot
is made, changed or deleted in BrandBase. Launchpad's half is its own pull request, stacked on its
BrandBase calendars work.

## Phase 1 — the problem a shoot has, and where it shows

**What Launchpad sends.** One call per shoot whose problem changed:
`POST /launchpad/problems` with the shoot's key, one of six kinds or `null`, the organiser's name,
and, for a deleted shoot, its title and day. Connect checks the key and the kind, and runs the
internal move `launchpad.problem` as the account that linked the calendar. `null` deletes the row.
A row keeps its `since` while its kind stays the same.

**Where it shows.**

- A shoot's page: a red dot and one sentence in place of "On Launchpad's calendar". Each sentence
  says what happens next, for example "Launchpad tries again tomorrow", or what the reader should
  do, for example "Let them know yourself". The × appears on hover and puts the line away.
- The calendar: only `cancel_stuck`, which belongs to a shoot that no longer exists. A pill beside
  the title opens a list of the titles and days. A phone shows a dot and a count, and a list the
  width of the screen.
- Nothing shows when the brand is not linked, and the calendar ignores a row whose shoot still
  exists.

**Rejected.**

- A pop-up or a toast. A problem can last for days, and Mission wants no pop-ups.
- A problem list on every page. Only the shoot's own page and the calendar need it.
- Writing the problem into the shoot's own row. Launchpad then had to know the shoot's columns, and a
  shoot that is deleted has no row.

**Still owed.**

- A put-away problem comes back if Launchpad sends it again, for example when its kind changes. That
  is on purpose: the new kind is new news.
- Bubbles does not read the problems yet.

**Checks.** Pack: `launchpad.json` covers keep, change, clear, `cancel_stuck` with its title and day,
validation, dismiss, and another brand's owner (404). Connect: a route test. Web: word tests, the
shoot page, and three calendar tests. Screens checked with Playwright on desktop and on a phone size.
