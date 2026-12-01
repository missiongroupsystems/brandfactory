# One Pinterest account for every brand, from All brands: plan

Branch `feat/pinterest-all-brands`, from `origin/main` at `ef849ab`.

## Why

The owner wants one Pinterest account for every brand, connected in one step from "All brands",
with the option to change it later. Since 0035 (pack 1.25.0) one Pinterest account may link to
several brands, but each brand still signs in on its own.

## Steps

1. **Pack 1.29.0, no migration.** A new internal move `account.holders` lists the brands the
   caller reaches that hold one account, with their sealed tokens. A refresh for one brand keeps
   the new tokens for each brand that held the same tokens.
2. **Server** (`packages/connect/src/brandbase/routes.ts`). `POST /pinterest/connect-all` takes
   `{ brands }` and seals `{ userId, brandIds }` in the state, for the brands the person reaches;
   it names the others as `skipped`. The callback exchanges the code once and seals one copy of
   the tokens per brand (`bound('pinterest', brand, account)`). Another account replaces the old
   one and its boards; the same account keeps its boards. A brand lost in the ten minutes is
   skipped. Refreshes are one per grant (account and a hash of the refresh token), so brands of
   one sign-in never spend one refresh token twice.
3. **Web.** The brand switcher offers "All brands" on Connections, on any screen. Connections on
   All brands shows Pinterest only, with each brand's account. Connect asks first when any brand
   holds an account (the brands with their logos and accounts; Cancel, "Replace on N brands").
   The return page opens Connections on All brands. The demo does the same with its pretend
   sign-in.

## Risks

- Pinterest's docs do not say whether a spent refresh token dies. Step 2 keeps every copy of one
  sign-in in step, for the brands the person who reads reaches.
- Pinterest calls: one sign-in is two calls whatever the number of brands; one refresh serves
  every brand of the sign-in.
