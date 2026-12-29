# Save accounts: several per company, set in the app

Plan of 29 Dec 2026. The owner asked for more than one Instagram account that takes shared posts,
because one account for every company mixes their brands, and for the reason a shared reel did not
save.

## The fault

Someone shared a reel of another creator. The account asked for the brand, then said "This post did
not save." Meta sent the reel's address on instagram.com as the attachment's URL, where its own
documentation says a media URL comes. The server tried to download that address as a video, refused
it as "not a Meta media host", and dropped the post. The live log line that would prove it was not
visible, so this is the likely cause, reproduced in a test; another developer reports the same
payload from Meta.

## What changes

1. **A company has any number of save accounts.** An owner or admin adds one on its own page,
   Save by DM, in the menu under their picture, with Facebook's sign-in, the same as a brand's Page. No server setting names an account.
2. **An account belongs to one company.** It offers that company's brands only. It can also save
   straight to one brand, with no question.
3. **An account answers only the people the company lists**, by Instagram username. Anyone else hears
   nothing. If the account is not also a brand's own, they show as waiting, with Allow and Ignore.
4. **A post always saves.** When there is no media, or it does not copy, the post is kept by its
   address with the start of its caption.
5. **Each trusted sender has their brands**: every brand of the company, or the ones picked. This is
   apart from access in brand base, which is for a whole company: an Instagram username is not an
   account there.
6. **Posts shared together take one tap.** Instagram hides the first question's buttons when the next
   message comes, so a tap answers for every post the sender shared in the last ten minutes.

## Rejected

- One account with a list of companies: the sender would see other companies' brand names.
- Matching a sender to a brand base account: people save from personal accounts nobody has linked.
- A pop-up on Ideas, or a section in Connections: the owner wanted a page of its own, and Connections
  kept short.
- A list of accounts in a server setting: adding one would need an engineer.
