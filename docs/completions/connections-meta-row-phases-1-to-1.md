# One Meta row on Connections: as built

Instagram and Facebook were two rows on Connections, though one Facebook sign-in links both and one
Disconnect forgets both. They are one row now.

## Phase 1: the row and the pictures

- `meta-row.tsx`: a "Meta" row in Publishing, on the core once the server has our own Meta app
  (`metaOn`). It reads "Connected", or "Only Facebook connected" when one is
  linked. The row opens in place, with no pop-up, on the two accounts: picture, `@handle` or Page
  name, and which of the two it is. The one not linked says "Not connected" with its own Connect,
  which starts the same Facebook sign-in.
- The row is open already when the person comes back from the sign-in, once, so they see what they
  linked (`takeMetaLinked` in `make.ts`). It is open too while only one of the two is linked, so the
  other's Connect shows. A sign-in whose one Page came with no Instagram account says so.
- Reconnect and Disconnect are in the row's menu and act on both. Disconnect also forgets an account
  of the brand that was typed in for Make.
- `GET /brands/{brand}/meta/pictures` (`meta-pictures.ts`) reads the two profile pictures from Meta
  each time and stores none. With no picture, the platform's logo stands in.
- The static demo and a server that posts through Make only keep two rows: there each account is
  linked on its own.
- The privacy page says "disconnect Meta in Connections", and names the pictures.

No migration, no pack change.
