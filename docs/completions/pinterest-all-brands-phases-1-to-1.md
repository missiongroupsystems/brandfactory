# One Pinterest account for every brand, from All brands: as built

Plan: `docs/completions/pinterest-all-brands-plan.md`. Branch `feat/pinterest-all-brands`.

## Phase 1: pack 1.29.0, the server and Connections on All brands

### What changed

- **Pack 1.29.0, no migration.** `ops/account.holders.json`: an internal move that answers every
  brand the caller reaches (the accounts table's row rule) that holds an account on a platform,
  with its sealed tokens, by brand id. A deactivated person is refused.
- **Server** (`packages/connect/src/brandbase/`).
  - `POST /pinterest/connect-all` with `{ brands: [...] }` (1 to 100 distinct brand ids): each
    brand is read as the person (`account.read`, under `brand.reachable`); a brand they do not
    reach, or one gone, is skipped and named in `skipped`. None left is 404, before Pinterest is
    asked. The sealed state is `{ userId, brandIds, skipped }` (`SignIn` in `pinterest.ts`).
  - `POST /pinterest/callback` with such a state reads each brand again, exchanges the code once
    (two Pinterest calls), and links each brand in its own row with its own copy of the tokens,
    sealed to that brand and account. It answers `{ brandIds, skipped, username }`; `skipped`
    names the brands skipped at the start, lost in the ten minutes, or refused by the link. Another
    account replaces the brand's old one and clears its boards (`account.link`); the same account
    keeps its boards. The single-brand flow is unchanged.
  - A refresh is one per grant: the key is the account and a SHA-256 of the refresh token. After
    the refresh, `account.holders` finds each brand the person reaches whose tokens open to the
    same refresh token, and keeps the new tokens for each, sealed to each (the brand read first,
    then the others; a refusal for another brand leaves only that brand out). A brand with tokens
    of its own sign-in keeps them. A waiter whose brand the first reader does not reach keeps its own
    copy.
- **Web** (`packages/web-next/src/`).
  - `components/brand-switcher.tsx`: "All brands" on Connections too, on a phone as well; the pill
    says "All brands" there.
  - `features/connections/all-connections.tsx`: Connections on All brands: one card, no group label. Pinterest with one line
    ("One account for every brand", "On 2 of 3 brands", "@x on every brand"), Connect or Change,
    and each brand with its logo and account. `ReplaceDialog`: "Replace Pinterest?", "A different
    account clears their boards.", the brands
    that hold an account with their logos and accounts, Cancel (focused) and "Replace on N
    brands"; Tab stays on its two buttons, and a cancel gives the focus back to Connect. No dialog
    when no brand holds one. After the return, the brands the server skipped are named under the
    card until the page is left.
  - `features/connections/pinterest-all.ts`: the rules (`replaced`, `replaceLabel`, `summary`,
    `sharedAccount`, `notChanged`) and `startPinterestAll`.
  - `features/ideate/pinterest-return.tsx`: a return from Connect on All brands reloads each brand
    and opens Connections on All brands.
  - `features/connections/connect-sheet.tsx`: `everyBrand`, the demo's one pretend sign-in for
    every brand.
  - A single brand changes its own account as before (its Pinterest row's Reconnect).

### Tests

- `packs/brandbase/tests/accounts.json`: `account.holders` lists only the brands the caller
  reaches, none for an unknown account, and refuses a deactivated person.
- `pinterest.test.ts` ("Pinterest on all brands"): one sign-in links every brand with two
  Pinterest calls, each brand with its own sealed copy, the old account and its boards cleared; a
  single brand changes its own afterwards; the same account keeps its boards; brands the person
  does not reach are skipped and untouched, none reached is 404 before Pinterest; a brand lost
  before the return is skipped; a bad list is 400; a stolen state is refused; a refresh keeps the
  new tokens for the other brand of the sign-in when Pinterest voids spent tokens (fails without
  the shared keep); two brands reading at once refresh once (fails with a per-brand key).
- `pinterest-all.test.tsx`: the rules; the demo flow with and without the dialog; Cancel changes
  nothing. `pinterest-all-remote.test.tsx`: on the core, the dialog lists each brand's handle,
  nothing is sent before the confirm, the confirm sends every brand and leaves for Pinterest; the
  page after the return shows each account and names a brand left as it was; the return page
  opens Connections on All brands.

### Review

A fresh cloud session reviewed the whole diff. Round 1 found six items, all fixed: a refused
link in the middle of the list is now skipped and named; a refused keep for another brand no
longer fails the refresh; the dialog keeps Tab inside and gives the focus back only on a cancel;
"Not changed" shows the server's `skipped` once; the button's name holds its visible words. Round 2 found
three, all fixed: every brand gets the refreshed tokens before the read brand's own failure
fails the request; any failure of one brand's link (not only a refusal) skips and names it; a
failed start gives the focus back to Connect. Round 3 found two low items, both fixed: a read whose
refresh fails after another read stored new tokens uses the stored tokens; a read that joined a
refresh no longer fails when the first read's own keep fails. Round 4 found three, all fixed: the return page
moves on when one brand's reload fails (the accounts are linked); the brand read keeps its new
tokens before the other brands are looked up, and a failed lookup or keep for another brand never
fails the refresh; the dialog says "A different account clears their boards.", since the same
account keeps them.

### Checked in a browser

Playwright on the demo (`next dev`), the whole flow step by step at 1440x900 (Chromium), Pixel 7
(Chromium) and iPhone 15 (WebKit): two brands connect on their own, the switcher's All brands,
Connections on All brands, the replace dialog, the sign-in for every brand, every brand on one
account, a single brand's own Reconnect, and Connect with no account straight to the sign-in.

### Not known yet

- Whether Pinterest voids a spent refresh token. The shared keep is safe either way.
- The shared keep reaches only the brands the reading person reaches (the row rules). A sign-in
  by a person in two companies links brands of both; a later refresh by a person of one company
  keeps the new tokens for that company's brands only. If Pinterest voids a spent refresh token,
  the other company's brands ask to connect again (409 `PINTEREST_RECONNECT`, as before 0035's
  per-brand sign-ins). Round 5 of the review named this; it stays by design, since no move may
  write across the company wall, and one sign-in gives one grant.
