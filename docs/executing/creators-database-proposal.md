# The Creators database: proposal

The client's notes on the Creators tab, 30 Nov 2026, and what we propose for each.

## The notes

1. "Refer to the headers in this sheet for the info we'd need." Their KOL Master Database has one
   row per creator (names, the handles, followers and ER of Instagram, TikTok and Xiaohongshu, when
   the stats were updated, content categories, brands engaged, engagement types, paid collab
   before, fee or barter value, past campaigns, content links, performance, email, phone, address,
   dietary restrictions, notes, an ID). A second tab, "Paid KOL Engagements", has one row per paid
   engagement (name, country, Instagram handle, followers, fee, brand, visit date, approved,
   content link).
2. "Filter by brand / niche / follower count."
3. "Automatically populate, and refresh follower count & engagement rate on a monthly basis."
4. "Other F&B/our own accounts shouldn't be there – e.g. Mission Group, Petra (also why marked as a
   CV creator?)."
5. "Upload/link new sheets to update the database."
6. "Formalise RSVPs by event/year vs text in notes."

## What we propose

- **The sheet's fields on each creator.** Content categories (the sheet's twelve, any number), paid
  collab before, the usual fee or barter value, performance, country and the sheet's ID. Each
  account keeps followers and ER with when they were set and by whom (Meta, a person, the sheet).
- **Engagements as records, not one summarised row.** An engagement is one event invite, gifting,
  media tasting or paid collab: its name, date, brand, kinds, RSVP (invited, accepted, declined,
  backup, attended), fee or barter value, approved, content links, performance and notes. The
  invitations of note 6 are the same records, shown in the sidebar by year. An engagement's brand
  links the creator to the brand, so the brand filter finds them.
- **Personal data behind a wall (PDPA).** Email, phone, address and dietary needs live in their
  own table. Only a person of the creator's company reads them, never an agent; no list and no job
  reads them, so the tag job's model never gets them.
- **Filters.** Brand (as now), niche (a category or a tag), followers in five bands (the creator's
  largest account), and a sort by engagement rate. The list rows stay as they are; sorted by
  engagement, the number column shows the rate.
- **A monthly Instagram read.** A server job reads each roster Instagram account through Business
  Discovery once every 30 days: followers, and the ER as the mean likes and comments of the last
  12 posts over the followers. It takes at most 40 calls an hour of each reader account, and every
  job (pictures, tags, stats) waits an hour after Meta's rate limit. TikTok and Xiaohongshu stats
  are set by hand or by the import for now.
- **No own accounts.** The company's own accounts (each brand's handle and linked accounts) are
  never creators. A person can mark any account "Not a creator": the page hides it, the import
  never adds it again, and no job reads it. A migration marks the accounts the client named.
- **Import.** Upload a CSV or an XLSX in the sheet's layout (either tab, or a workbook with both);
  a preview says by handle who is new, who is updated with what, and who is left out; Apply writes
  it. Linking a live Google Sheet is out of scope.

## How the wrong accounts got in

The Creators page lists, beside the roster, every Instagram account a brand saved as a
collaborator (the post page's Collaborators list) that no one on the roster holds. Migration 0025
seeded those lists from each brand's Instagram Collab posts, and Casa Vostra's list starts with
`@thisismissiongroup`, `@casanostrasg`, `@lifestyleasiasg`, `@labottegasg` and `@petra.singapore`:
the group and its sister restaurants post Collab posts with Casa Vostra. So they showed as
Casa Vostra's creators. Mission Group shows four brand coins because Casa Vostra, Petra, Firebird
and Willow each saved it. Petra shows Casa Vostra's coin because Casa Vostra saved Petra's own
account, from a Collab post the two restaurants made together; Petra's brand has no say in it.

## Decisions to settle

1. The layout of the sidebar and the filters: three looks behind `?look=a|b|c`.
2. Whether other F&B accounts in the saved lists (hotels, media, other restaurants) are hidden too:
   we hide only those the client named and the company's own; the team marks the rest.
