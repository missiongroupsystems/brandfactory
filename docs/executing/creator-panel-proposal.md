# Creator panel: brands at the top, a clear hierarchy — proposal

## The ask

The owner, on the Creators page: "For creators, we should be able to add/remove brands on this
sidebar on the creator page in a very clean, minimal and intuitive way. The panel looks a bit
cluttered now; we need to bring back a nice visual hierarchy."

## What the panel was (2.85.0)

From top to bottom: picture, name, the tags as removable chips and an "Add tag" field, the status
pills "Active / Past", the content categories as removable chips and a round "+", "+ Add details",
Accounts, Engagements, a read-only Brands line (only when the person had brands, below the
engagements), Contact, Notes, "Not a creator".

- **Active / Past** is the person's roster status (`influencers.status`). The team sets it; the
  page's Status filter reads it. A `prospect` from the old roster shows as Active (`shownStatus`).
- **"Food: recommendations ×"** is one of the KOL sheet's content categories (`categories`, pack
  1.28.0). A person has any number of the twelve; the round "+" listed the rest.
- **Tags** are short free topics (pack 1.21.0), the team's and a model's.

The problems: every row had the same weight; tags, status pills and category chips looked alike;
there were four "+" styles (chip field, round outline "+", "+ text", round header "+"); section
labels were 12 px grey; the brands were read-only and far down.

## The data already holds a person's brands

`influencer_brands` (migration 0029) links a person to brands of their own company. The pack has
`influencer.brand_link` and `influencer.brand_unlink` with the rule `influencer.brand_in_company`
(409 `BRAND_ELSEWHERE`), `brand.reachable`, and row rules by company; `tests/influencers.json`
covers them. The web app did not call them.

One gap: the `brands` the list answers is a union — stored links, posts that name the person (a
saved post, or a `posted` link), and engagements' brands. `brand_unlink` takes off only a stored
link that is not `posted`. A remove of any other brand would do nothing on the core, and the brand
would come back on the next read.

## Proposal

1. **Pack 1.34.0** (1.31.0 is #61, 1.32.0 is #62 and 1.33.0 is the Inbox and Reviews PR). `influencer.list` and
   `influencer.read` also answer `keptBrands`: the brands of `brands` that a remove cannot take
   off. No migration; no new move; the add and remove moves are the ones above.
2. **Web routes.** `POST /roster/{id}/brands` → `influencer.brand_link`;
   `DELETE /roster/{id}/brands/{brand}` → `influencer.brand_unlink`.
3. **Panel.** Three looks behind `?look=a|b|c` (none is a), for the owner to pick one. Each:
   - the identity block first (picture, name, handle and the key numbers), then the brands, then
     the details;
   - the brands as the switcher's logos with names; one "Add brand" opens a menu of the company's
     brands with logos and ticks; a press on a ticked brand removes it; a remove badge on hover
     (or a tap on a phone); a kept brand has no remove and its menu row says why;
   - status as a two-way switch, categories as filled chips, tags as plain `#` words;
   - one style for every add control (`AddButton`: a quiet plus and a word);
   - one style for every section title per look.

   | Look | Head                                    | Brands                         | Details                     |
   | ---- | --------------------------------------- | ------------------------------ | --------------------------- |
   | a    | picture beside name; handle · numbers   | a line of logos and names      | "Profile": labelled rows    |
   | b    | centred; three numbers under it         | logo tiles with names under    | "About": stacked groups     |
   | c    | a card with the three numbers           | a card that lists them         | "About" card, labelled rows |

Every existing function stays: name, tags, status, categories, the sheet's fields, accounts,
engagements, contact, notes, "Not a creator".

## The pick

The owner picked a hybrid: look C's cards (head, Brands, About) with look B's brand row (logo
tiles with names, "Add" in the card's title row). Only this look ships.

## Out of scope

- The list's rows and filters.
- A saved handle's panel (no roster person, so no links to edit).
