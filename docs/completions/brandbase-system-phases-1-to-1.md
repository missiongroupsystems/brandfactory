# BrandBase system: as built

The server's own work ran as an agent of one of our people (`<person>/meta`, the setting
`META_WEBHOOK_AS`): Meta's comments and messages, the regular reads, save by DM, Insights, creator
stats and tags, Google reviews with their drafts, Google Calendar. It reached only that person's
companies, so a new company needed that person in it, and all of it would stop with their account.

## Phase 1: a principal of its own (pack 1.46.0, migration `0047_system.sql`)

- **The account** `brandbase-system` ("BrandBase system") is a `users` row the migration adds. Its id
  is no Supabase id, so no sign-in can prove it, and its email is no address. It has no screen.
- **Its reach** is every company, a new one from its first moment, and it is a member of none:
  `is_system()` opens the `organizations` wall to it, and `reached_orgs()` is now the companies the
  caller sees under that wall. `member_orgs()` is what `reached_orgs()` was, so a person reaches what
  they did. `managed_orgs()` is empty for it: it is no company's owner or admin. Setting its
  `deactivated_at` stops it at once.
- **What it may do** is `SYSTEM_OPS` in `packs/brandbase/demo/system-setup.ts`: the moves the
  server's jobs make and no other. A test reads the jobs' code and fails when the list and the code
  part. Each `release` sets the list again, so a new move needs no `agent-loadout` run.
- **Its agent** `brandbase-system/meta` is what `META_WEBHOOK_AS` names. An agent stays narrower than
  a person (`PERSON_ONLY` moves), as before.
- The staging exports leave it out: they read as each person principal.
- `review-company` no longer puts the person in the reviewers' company once the system is set up.

### The switch: Production, task `system`

| `system_step` | Does |
| --- | --- |
| `check` | gives the system its moves, then holds its reach against the person's agent: brands, linked Meta accounts, review locations, calendars; an empty delivery to each account. Lists the moves that agent holds and the system does not |
| `switch` | `check`, then `META_WEBHOOK_AS=brandbase-system/meta` on the server, which restarts; fails if the reads fail in the first 100 s |
| `back` | gives the person their place in the reviewers' company again and sets their agent |
| `finish` | takes that person out of the reviewers' company; refused if it would keep nobody |

1. Merge, then `release` 1.46.0. No server deploy is needed: only the setting changes.
2. `system` with `check`, and read the list of moves it does not hold.
3. `system` with `switch`. Send a comment and a DM to a test account, and see both in the Inbox. If
   they do not come, `system` with `back`. A message sent meanwhile is read again: the reads go back a
   day after a restart.
4. `system` with `finish`.

### Left

- After `finish`, `shownCompanies` in `packages/web-next/src/lib/remote.ts` hides nothing and can go.
- The person's old agent stays, for `back`. Remove it once the switch has held for a while.
