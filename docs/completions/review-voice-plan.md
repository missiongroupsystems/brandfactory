# The Brand Kit voice in template drafts: implementation plan

One phase. The owner picked option A after a staging test: the template stays the backbone, and
the voice's explicit rules apply on top of it.

## The problem

A brand with a guide for review replies (`kit.review_guide_save`) got its drafts from
`GUIDE_SYSTEM` alone, which keeps the template's wording and fills only its placeholders. The
brand's Brand Kit voice (its summary, its words to use and to avoid, its example lines) did not
reach the model on that path. On staging, "Always sign off with 'Grazie mille'" in the voice
changed no draft, while an edit to a template showed up in the next draft word for word.

## Phase 1: the voice on top of the template

1. **The prompt** (`packages/connect/src/brandbase/review-drafts.ts`). The guided user message
   carries `voice: voiceOf(input.voice)`, the same short form as the voice's own path (a summary of
   at most 600 characters, at most 20 word pairs and 6 example lines of 300 characters).
2. **The precedence** in `GUIDE_SYSTEM`. The template comes first: its structure, sentences,
   wording and sign-off. The voice's explicit rules come on top: a sign-off it asks for, a phrase
   it says to always write, a word it says never to use, a pair in its words ("use" in place of
   "avoid"). Where a rule conflicts with the template, the rule wins; where it adds, the model adds
   it once. Nothing else changes for the voice: its summary and example lines give only the tone of
   what the model fills in. No rule of the voice overrides the rules on placeholders, emails,
   invented facts and offers, so a missing outlet email still drops the sentence that asks for it.
3. **The checks.** `flawOf` is unchanged: a sign-off holds no placeholder and no email, so it
   passes. An email in the voice is not added to the emails a reply may write; the guide's emails
   stay the only ones.
4. **The free template.** A rating with no words that a no-words template covers is still filled
   with no model call and without the voice: it costs nothing and stays the brand's own words.
5. **The pack.** No change: `review.voice` and `review.draft_due` already send the voice
   (`coalesce(k.voice, '{}')`) beside the guide.
6. **Tests** (`review-guides.test.ts`, the fake model): the guided prompt holds the voice; a reply
   with the voice's sign-off is kept with one call; the voice is cut short; the free template asks
   no model with a voice; `GUIDE_SYSTEM` holds the precedence; `flawOf` takes a sign-off.
