# The company for Meta's app reviewers: as built

Meta's reviewers sign in to brand base with an account we give them and connect a Page of their own.
They must see no real brand, so they get a company of their own.

## Phase 1: the `review-company` task and the privacy page (2.106.0)

- `packs/brandbase/demo/review-company.ts` makes the company `meta-review` with Brand A (`review-a`; our test
  Page and Instagram are linked to it by hand) and Brand B (`review-b`; empty, for the reviewer's Page), and
  adds it to `brandbase.make_orgs`.
- `make_orgs` also opens Make, whose login reaches every Page of Mission's by a typed id. So the
  server refuses this company Make (`make-routes.ts`, `review-org.ts`), and the roster pictures never
  read through its accounts. **Deploy the server before the reviewer is added.**
- The person behind the agent `<person>/meta` (`META_WEBHOOK_AS`) joins as an owner: Meta's webhooks, the regular
  reads and the Insights job run as that agent, and reach only that person's companies. So that person
  would see the two test brands too; the app leaves them out for anyone who is in another company
  (`shownCompanies` in `remote.ts`, 2.106.1). More than one such person stops the run.
  Once the server works as BrandBase system (`brandbase-system-phases-1-to-1.md`, 2.108.0) nobody joins.
- The writes run as `pack_migrator` in one transaction with a 3 s lock limit. The forced row rules of
  six tables are lifted for it and checked again before it ends, as `launchpad-setup.ts` does.
- The reviewer comes from the input `reviewer`, read from the event's file and masked.

### Steps

1. Supabase, Authentication, Add user, Auto Confirm on. Sign in once and set the final password, or the
   reviewer meets the first-sign-in screen. Type the password into Meta's form only.
2. Check that the server runs 2.106.0 or later. Run `review-company` with `reviewer` = `<user id>:<email>`.
3. Before filming: disconnect the test accounts from Casa Vostra, then connect them on Brand A. An
   Instagram account or Page belongs to one brand. Mission Group's creator numbers wait until one of
   its own brands is linked through Meta, and `META_CAPTURE_BRAND` names the brand that takes shared
   reels by DM.

### Left

- After the review: decide whether the company stays.
