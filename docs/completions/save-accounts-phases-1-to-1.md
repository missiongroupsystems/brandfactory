# Save accounts, phase 1

Release 2.107.0, pack 1.46.0, migration `0047_capture_accounts.sql` (additive). The plan is
`docs/completions/save-accounts-plan.md`.

## Phase 1: several accounts per company, and a post that always saves

**The pack**

- `capture_accounts`: a save account, its company, its Page, its sealed token, and the brand it saves
  to when it does not ask. One Instagram account saves for one company. `capture_people`: who may
  save, the only `brands` they may save to (null for every one), and who asked (kept 30 days). `captures.title`: the start of the post's caption.
- Owners and admins of a company on the operator's list add, change and remove an account
  (`capture.manage`), and say who may save and to which brands. A member reads the accounts alone. Row
  rules repeat this.
- `capture.take` answers the brands of the account's own company that the sender may save to;
  `capture.brand_reached` refuses any other, whatever a tap says. `capture.save` keeps a
  post by its address when there is no copy.

**The server**

- `save-routes.ts`: `GET /brands/:brand/saving`, `POST .../saving/connect`,
  `PUT|DELETE .../saving/accounts/:id`, `PUT|DELETE .../saving/people/:handle`,
  `GET .../saving/faces`. The sign-in is
  Facebook's own flow in `meta-routes.ts`; its sealed state says it is for a save account.
- `save-faces.ts` reads profile pictures from Meta when the page opens, and stores none: the account's
  own, those of people who wrote to it, and those of creator and business accounts. Instagram gives
  none for a personal account that never wrote; it shows an initial.
- A Page keeps its webhooks while a brand or a save account uses it, whichever lets it go last.
- `meta-capture.ts` tries the message's own media when the share holds only an address, then keeps the
  address. More than 13 brands show in pages. A tap counts for posts shared in the last ten minutes.
- The DM read (`meta-poll.ts`) reads save accounts too. A token Meta refuses shows as "Stopped
  working", with "Connect again".
- `META_CAPTURE_BRAND` and `META_CAPTURE_SENDERS` are gone.

**The screen**

- `/saving`, "Save by DM" in the menu under a person's own picture, for owners and admins: the
  accounts and where each saves, and the trusted senders and which brands each may save to.
- Ideas: one line names the accounts to share to. An owner or admin gets "Set up", "Manage" or how many
  wait, which opens the page; a member is told to ask an admin.
- Connections does not change.

## Release

1. Production workflow: release pack 1.46.0, then deploy the server.
2. `agent-loadout` gains `capture.accounts`, `capture.page_used` and `capture.forget_people`. Without
   the first two nothing is saved, without the last old names stay past 30 days, and the log says so.
3. An owner adds each account on the Save by DM page. Until then, nothing is saved by DM: the old
   setting is not carried over, because its token is sealed to the brand's own row.
4. The Fly secrets `META_CAPTURE_BRAND` and `META_CAPTURE_SENDERS` can go.

## Owed

- The cause of the failed reel is proved in a test, not from the live log. One shared reel after the
  release confirms it.
- Until Meta's App Review passes, Meta delivers DMs only from people with a role on the app.
