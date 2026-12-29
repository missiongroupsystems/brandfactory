# Save accounts, phase 1

Release 2.107.0, pack 1.46.0, migration `0047_capture_accounts.sql` (additive). The plan is
`docs/completions/save-accounts-plan.md`.

## Phase 1: several accounts per company, and a post that always saves

**The pack**

- `capture_accounts`: a save account, its company, its Page, its sealed token, and the brand it saves
  to when it does not ask. One Instagram account saves for one company. `capture_people`: who may
  save, and who asked (kept 30 days). `captures.title`: the start of the post's caption.
- Owners and admins of a company on the operator's list add, change and remove an account
  (`capture.manage`). Any member says who may save. Row rules repeat both.
- `capture.take` answers the brands of the account's own company, whoever asks. `capture.save` keeps a
  post by its address when there is no copy.

**The server**

- `save-routes.ts`: `GET /brands/:brand/saving`, `POST .../saving/connect`,
  `PUT|DELETE .../saving/accounts/:id`, `PUT|DELETE .../saving/people/:handle`. The sign-in is
  Facebook's own flow in `meta-routes.ts`; its sealed state says it is for a save account.
- A Page keeps its webhooks while a brand or a save account uses it, whichever lets it go last.
- `meta-capture.ts` tries the message's own media when the share holds only an address, then keeps the
  address. More than 13 brands show in pages. A tap counts for posts shared in the last ten minutes.
- The DM read (`meta-poll.ts`) reads save accounts too. A token Meta refuses shows as "Stopped
  working", with "Connect again".
- `META_CAPTURE_BRAND` and `META_CAPTURE_SENDERS` are gone.

**The screen**

- Ideas, Shared: one line names the accounts to share to, with "Set up", "Manage" or how many wait. It
  opens one sheet: the accounts, where each saves, and who can save.

## Release

1. Production workflow: release pack 1.46.0, then deploy the server.
2. `agent-loadout` gains `capture.accounts` and `capture.page_used`. Without them nothing is saved
   and the log says so.
3. An owner adds each account on Ideas, under Shared. Until then, nothing is saved by DM: the old
   setting is not carried over, because its token is sealed to the brand's own row.
4. The Fly secrets `META_CAPTURE_BRAND` and `META_CAPTURE_SENDERS` can go.

## Owed

- The cause of the failed reel is proved in a test, not from the live log. One shared reel after the
  release confirms it.
- Until Meta's App Review passes, Meta delivers DMs only from people with a role on the app.
