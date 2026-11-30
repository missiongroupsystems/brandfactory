# One Pinterest account on several brands, and a picker that says what to do: plan

Branch `fix/pinterest-connect`, from `origin/main` at `5b585b7`.

## Why

A client could not connect Pinterest (30 Nov). Two screens:

- "This Pinterest account belongs to another brand": the client's company has several brands and
  keeps one Pinterest account for them. `accounts_platform_account` allowed an account on one
  brand only (0015). The owner decided that one Pinterest account may link to several brands.
- "Pinterest did not answer" in the board picker, with no way on. The Production task `pinterest`
  (run 46354315824) showed that one brand's setup answers 502 `PLATFORM`, and the server's log
  holds `Pinterest /boards: HTTP 403` for it: Pinterest refuses that account's boards read with a
  live token. Another brand's account reads fine. The picker showed the error and nothing else.

## Steps

1. **Pack 1.25.0, migration `0035_pinterest_shared.sql`.** The unique constraint becomes a partial
   unique index of the same name, `WHERE platform <> 'pinterest'`. Instagram, Facebook and TikTok
   keep one account to one brand: Meta's webhooks find the brand by the account, and a TikTok
   send is per brand. Each brand keeps its own row, tokens, boards and disconnect.
2. **Refresh risk.** Each brand holds the tokens of its own sign-in. Pinterest's docs, as far as
   this session could read them, do not say whether a new grant or a refresh voids another grant's
   tokens (developers.pinterest.com is outside this session's network). The design is safe either
   way: a 401 or a refused refresh asks only that brand to connect again (`PINTEREST_RECONNECT`),
   and every write is scoped to the brand and the account (`account.retoken`, `account.forget`).
   If Pinterest does void older grants, two brands on one account take turns asking to connect
   again: a nuisance, never a leak or a lost board.
3. **Server.** A 403 from Pinterest is `PinterestRefused`, answered 502 `PINTEREST_REFUSED`
   "Pinterest refused access to this account. Connect Pinterest again. If it still fails, tell
   the Brand Base team". Any other failure says "Pinterest did not answer. Try again in a few
   minutes". The log keeps Pinterest's own error code and words (never a token), so the next
   refusal names its reason.
4. **Web.** The picker's failed first read shows the reason, Try again and Connect Pinterest again.
5. **Tests**, the gate, a browser pass at 1440 px, review loops.
