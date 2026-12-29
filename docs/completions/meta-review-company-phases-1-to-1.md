# The company for Meta's app reviewers: as built

Meta's reviewers sign in to brand base with an account we give them and connect a Page of their own.
They must see no real brand, so they get a company of their own.

## Phase 1: the `review-company` task and the privacy page (2.106.0)

- `packs/brandbase/demo/review-company.ts` makes the company `meta-review` with `review-a` (our test
  Page and Instagram are linked to it by hand) and `review-b` (empty, for the reviewer's Page), and
  adds it to `brandbase.make_orgs`.
- The person whose agent holds `inbox.meta_receive` joins as an owner: Meta's webhooks, the regular
  reads and the Insights job run as that agent, and reach only that person's companies. So that person
  sees the two test brands in their switcher. More than one such person stops the run.
- The writes run as `pack_migrator` in one transaction with a 3 s lock limit. The forced row rules of
  six tables are lifted for it and checked again before it ends, as `launchpad-setup.ts` does.
- The reviewer comes from the input `reviewer`, read from the event's file and masked.

### Steps

1. Supabase, Authentication, Add user, Auto Confirm on. Sign in once and set the final password, or the
   reviewer meets the first-sign-in screen. Type the password into Meta's form only.
2. Run `review-company` with `reviewer` = `<user id>:<email>`.
3. Before filming: disconnect the test accounts from Casa Vostra, then connect them on Review A. An
   Instagram account or Page belongs to one brand. Mission Group's creator numbers wait until one of
   its own brands is linked through Meta, and `META_CAPTURE_BRAND` names the brand that takes shared
   reels by DM.

### Left

- After the review: decide whether the company stays.
