# All brands everywhere — proposal

## The ask

The owner: "All brands should be consistent throughout the website. You should be able to see
Ideas, Creators, Bubbles, etc. on All brands. For things like Feed, we need to handle it in a
premium and clean way instead of just silently switching."

Before this change, "All brands" was three separate flags:

- the calendar's (`calendarPlace().all`, in `localStorage` with the calendar's place);
- Connections' own (`connections-all.ts`), split from the calendar's in 2.82.1 because the
  calendar's All brands carried into Connections, so a "Connect" link from one brand's post
  opened the All brands Pinterest card;
- Reviews' own (`reviews-all.ts`, 2.83.0), a copy of the Connections pattern.

The switcher offered All brands only on those three pages. Creators had its own "All brands"
dropdown beside the switcher. Ideas, Bubbles, Feed and Brand kit had no All brands at all: the
switcher dropped back to one brand without saying so.

## The rule

All brands is one choice in the header's switcher. Once picked, it holds on every page until the
person picks a brand. Picking a brand anywhere ends it everywhere.

Pages fall into three kinds (`features/all-brands/pages.ts`):

| Kind | Pages | On All brands |
| ---- | ----- | ------------- |
| many | Schedule, Ideas, Creators, Bubbles, Reviews, Connections | Every brand's items, each with its brand's logo; a filter where it helps. |
| one | Feed, Brand kit | The page asks which brand, with context; it never switches in silence. |
| item | a post, an idea, a shoot, the profile, … | The pill names the item's brand; All brands waits underneath, so Back lands on it. |

A write that needs one brand asks for it: "New idea" on Ideas opens a picker with each brand's
logo; "Import sheet" on Creators asks when the account has more than one company. A write on an
item in an All brands view (Plan it, a moodboard pick, a Bubbles card) goes to that item's own
brand, never to the brand that the header held last.

### Per tab, not per person

All brands is kept in `sessionStorage` (`brandbase.all`), so it is per tab:

- A reload keeps it.
- A new tab opens on the last brand (`localStorage` `brandbase.brand`), as before.
- A link opened in a new tab shows one brand, which is what a shared link to a brand's page means.
- Sign-out clears it.

Per person (in `localStorage` or on the server) would carry All brands into every new tab and
every shared link, which is the 2.82.1 bug in a new form. Per tab keeps one rule and keeps a
link's meaning.

The 2.82.1 bug itself stays fixed under the one flag: the links that leave one brand's context
for Connections (the composer's two "Connect" links, the TikTok inbox's link) pick that brand
before they go.

## The one-brand pages: a row per brand

Three looks went up behind `?look=a|b|c`: a, tiles; b, the Feed as one grid of every brand's
latest posts; c, a row per brand. The owner picked c for both pages. Looks a and b and the flag
are gone.

- **Feed** — a row per brand: logo, name, followers and posts in 30 days on the left, the five
  latest posts on the right.
- **Brand kit** — a row per brand: logo, name and line, the colour bar, and the first sentence of
  the brand's voice.

## Out of scope

- The calendar grid (PR #62 changes its All brands chips and week height). The calendar reads
  the one flag through `setCalendarPlace`, so no calendar file changes.
- The Inbox, and an All brands view for Reviews. The Inbox + Reviews work owns both. Reviews keeps
  its view; the Inbox is an `item` page, as before: the switcher names the brand it shows.
