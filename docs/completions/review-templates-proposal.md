# Review reply templates: proposal

## The ask

The client wrote its own reply templates for Google reviews, brand by brand, in the Google Doc
"Brand Autoreply Templates - Google Reviews". The AI drafts on the Reviews page must follow them,
not only the Brand Kit voice. The doc has sections for Petra, Casa Vostra, Chin Mee Chin, Firebird
(empty), Willow (empty), Carlitos and Temper. A section holds some of: a tone line, an Adopt/Avoid
table (Temper), templates under POSITIVE, MIXED and NEGATIVE (general, food, service, a staff
member, an occasion, a rating with no words, a serious complaint, a dining limit, pricing and
more), and contact emails. Casa Vostra has one email per outlet (Raffles City, Tampines Mall, JEM,
Wisma Atria).

Two lines in the doc are for the team, not for the model, and stay out: "All outlet emails are
currently linked to Shah's email." and each "Current Google Reviews responder" name.

## The idea

Each brand gets a **guide for review replies** beside its voice on the Brand Kit, versioned as the
voice is: the tone, the adopt and avoid pairs, a default contact email and one per outlet (keyed to
a Google location), and the templates. A template has a sentiment, a name, an optional "applies
when" hint and its words, placeholders included as the client wrote them (`[Name]`, `{Name}`,
`[dish names]`, `[relevant outlet email]`). A template for a rating with no words also says which
stars it takes.

When a brand has a guide, the drafter sends it with the review. The model picks the closest
template, keeps its sentences and sign-off, and fills each placeholder only from the review; a
placeholder the review gives no value for goes with its clause. The contact email comes from the
guide only: the outlet's email for the review's location, else the default. A rating with no words
takes its template with only the name and the email filled, and asks no model, so it costs nothing.
Each draft keeps the name of the template it followed, and the Reviews page shows it quietly beside
"Draft ready" ("Food · Casa Vostra template"), so the person sees why the draft reads as it does.

A brand with no guide drafts from its Brand Kit voice, as today. (Firebird and Willow had none in
the first export; the second export added both.)

## Safety

- The output check rejects a draft that still holds a `[…]` or `{…}` placeholder, or an email the
  guide does not give for that review, and asks once more, under the same daily caps and ledger.
  A second bad answer keeps no draft.
- The reviewer's first name only, as now. The model never sees another outlet's email.
- No new secret, no new paid service, no change to the caps or the lock.

## The edit screen

"Review replies" is a new part of the Brand page, after Voice. It is a new layout, so three looks
went up behind `?look=a|b|c` for the owner to pick. **The owner picked C**; A, B and `?look=` are
gone (`review-templates-phases-1-to-2.md`).

- **A, the page.** The guide reads as a document, as the rest of the Brand page; Edit turns the
  whole section into fields in place.
- **B, the list.** The tone and contacts in a short block with its own Edit; the templates under
  Positive, Mixed and Negative tabs, one row each, opened and edited in place, one at a time.
- **C, an index.** The template names on the left under their sentiment; the one picked on the
  right, in full, with Edit in place.

## Out of scope

- Inbox (DM) drafts: the Inbox has no AI drafts today.
- A restore of an old guide version (the versions are kept; a restore can come later).
- Drafts without `REVIEWS_OPENROUTER_API_KEY`: the template drafts for a rating with no words ask
  no model, but they still need the drafter to be on.

## Later: DM drafts from the same guide

The guide's tone, adopt and avoid pairs and contact emails apply to a DM as they do to a review. A
DM drafter would send them with the message, and add DM templates as a fourth group ("direct
message") with the same placeholder and output checks.
