# One Pinterest account on several brands: as built

Plan: `docs/completions/pinterest-shared-plan.md`. Branch `fix/pinterest-connect`.

## Phase 1: pack 1.25.0, the server and the picker

### What changed

- **Pack 1.25.0.** `migrations/0035_pinterest_shared.sql` drops the constraint
  `accounts_platform_account` and makes a unique index of the same name on
  `(platform, account_id) WHERE platform <> 'pinterest'`, so the manifest still answers 409
  `ACCOUNT_TAKEN` for Instagram, Facebook and TikTok. No move changes: each brand's row was
  already its own (`on conflict (brand_id, platform)`), and `account.retoken` and
  `account.forget` name the brand and the account.
- **Server** (`packages/connect/src/brandbase/`). `pinterest.ts`: a 403 throws
  `PinterestRefused`; every failed answer carries Pinterest's code and words for the log.
  `routes.ts`: `ask()` answers 502 `PINTEREST_REFUSED` (`REFUSED_WORDS`) for a 403 and 502
  `PLATFORM` (`NO_ANSWER_WORDS`) for any other failure. A dead token still answers 409
  `PINTEREST_RECONNECT`, for that brand only.
- **Web** (`ideate-page.tsx`, `PinterestSetup`). When the first read of the account and its
  boards fails, the picker shows the reason, a Try again button and a Connect Pinterest again
  link. The loading rows no longer stand in for an error, and the card stays while the sign-in
  starts ("Connecting…"). The return page (`pinterest-return.tsx`) ends the server's words with a
  full stop.
- **Production workflow.** Task `pinterest` (PR #50): each brand's setup status and code, then the
  server's Pinterest log lines. Its first run found the 403.

### Tests

- `packs/brandbase/tests/accounts.json`: one Pinterest account on two brands, each with its own
  boards; a forget on one leaves the other; a TikTok account another brand holds is still
  refused.
- `pinterest.test.ts`: two brands with one account (own tokens sealed to each brand, own boards,
  own disconnect); both finishing at the same moment; a new grant that voids the older grant's
  tokens asks only the brand whose tokens died to connect again, and a refused refresh likewise;
  a 403 answers `PINTEREST_REFUSED` and logs Pinterest's code, a 500 answers `PLATFORM`.
- `pinterest-setup-error-remote.test.tsx`: the picker's refused read shows the reason, Connect
  Pinterest again asks the server for the sign-in (and shows "Connecting…" while it starts), and
  Try again shows the boards. `pinterest-return.test.tsx`: the return page's refused callback.
- `upgrade.test.ts`: 0035 on a 1.21.0 database with accounts keeps them, lets a Pinterest account
  join a second brand and refuses a TikTok one under `accounts_platform_account`.

### Checked in a browser

Playwright at 1440 px on a local core (pack 1.25.0 migrated on Postgres 16) with the web on
`next dev`; only the server's Pinterest answer was stood in for. Screenshots: the moodboard as the
client saw it, the refused read with its two actions, a failed Connect again with its reason, and
Try again showing the boards.

### Numbers

Migration 0035 and pack 1.25.0: 0032 to 0034 and 1.22.0 to 1.24.0 are held by branches not yet
merged. The core applies every migration not yet recorded, by name, so the gap is safe, and 0035
touches only `brandbase.accounts`, so its result is the same before or after them.

### Not known yet

- Why Pinterest refuses the one account. Likely the app's Trial access (an account other than the
  app owner's) or the account's type; the log now names Pinterest's code once the server is
  deployed. If Trial is the cause, the fix is Standard access for app 1627547.
