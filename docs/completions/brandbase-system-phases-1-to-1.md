# BrandBase system: as built

The server's own work ran as an agent of one of our people (`<person>/meta`, the setting
`META_WEBHOOK_AS`): Meta's comments and messages, the regular reads, save by DM, Insights, creator
stats and tags, Google reviews with their drafts, Google Calendar. It reached only that person's
companies, so a new company needed that person in it, and all of it would stop with their account.

## Phase 1: a principal of its own (pack 1.47.0, migration `0048_system.sql`)

- **The account** `brandbase-system` ("BrandBase system") is a `users` row the migration adds. Its id
  is no Supabase id, so no sign-in can prove it, and its email is no address. It has no screen.
- **Its reach** is every company, a new one from its first moment, and it is a member of none:
  `is_system()` opens the `organizations` wall to it, and `reached_orgs()` is now the companies the
  caller sees under that wall. `member_orgs()` is what `reached_orgs()` was, so a person reaches what
  they did. `managed_orgs()` is empty for it: it is no company's owner or admin. Setting its
  `deactivated_at` stops it at once.
- **What it may do** is `SYSTEM_OPS` in `packs/brandbase/demo/system-setup.ts`: the moves the
  server's jobs make and no other. A test reads every connect file that names a move: each file is a
  job's or a person's, and the test fails when the list and the jobs' code part. Each `release` sets
  the list again, so a new move needs no `agent-loadout` run.
- **Its agent** `brandbase-system/meta` is what `META_WEBHOOK_AS` names. An agent stays narrower than
  a person (`PERSON_ONLY` moves), as before.
- The staging exports leave it out: they read as each person principal.
- `review-company` no longer puts the person in the reviewers' company once the server works as the
  system.
- **Save by DM** offers each save account its own company's brands only, whoever reads them.
- **The one-off run of review drafts** (`review-drafts`) works as this principal, so it now covers every
  company. The owner of the reviewers' company cannot start it.

### The switch: Production, task `system`

| `system_step` | Does |
| --- | --- |
| `check` | gives the system its moves, then holds its reach against the person's agent: brands, linked Meta accounts, save accounts, review locations, calendars; an empty delivery to each account. Fails if that agent made a move in the last 14 days that the system may not |
| `switch` | stops if a job names a principal of its own (`INSIGHTS_AS`, `STATS_AS`, `TAGS_AS`, `REVIEWS_AS`, `GCAL_AS`); then `check`, then `META_WEBHOOK_AS=brandbase-system/meta` on the server, which restarts; then five minutes of its work, read from the call log |
| `back` | gives the person their place in the reviewers' company again, gives their agent the server's moves it lacks (a release never widens it), sets it, and reads the call log the same way |
| `finish` | takes that person out of the reviewers' company; refused until the server works as the system, or if the company would keep nobody |

The call log (`packs.op_calls`) says whom the server works as: only it can make the internal move
`account.meta_list`, and it does so each minute. The same proof finds the person's agent for `back`,
because anyone may start an agent of their own called `meta`.

1. Merge, then `release` 1.47.0, then `deploy` (for the rule on the review drafts run).
2. `system` with `check`, and read the list of moves it does not hold.
3. `system` with `switch`. Send a comment and a DM to a test account, and see both in the Inbox. If
   they do not come, `system` with `back`. A message sent meanwhile is read again: the reads go back a
   day after a restart.
4. `system` with `finish`.

### Left

- `MAKE_READINGS_AS`, the Make scenario that sends Instagram readings, still names a person's agent.
  It is another setting, and stops being needed once the Insights job covers every brand.
- Any company's owner or admin, but the reviewers', may start the paid run of review drafts, and it
  covers every company. Its cap and its one run at a time hold. Narrow it before companies outside
  Mission join.
- After `finish`, `shownCompanies` in `packages/web-next/src/lib/remote.ts` hides nothing and can go.
- The person's old agent stays, for `back`. Remove it once the switch has held for a while.
