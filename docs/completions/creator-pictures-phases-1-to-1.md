# Creator pictures by themselves: as built

A new creator showed initials until someone ran the Production task `roster-pictures` by hand. The
owner asked for the pictures to come from Instagram by themselves, for every company, and to show
wherever a creator or a collaborator is picked or named, the Save by DM page included.

## Phase 1 (pack 1.48.0, no migration)

### The job

`packages/connect/src/brandbase/picture-job.ts`, beside the server's other jobs, as the principal
`META_WEBHOOK_AS` names. Every half minute it asks `influencer.picture_due` with `linked` for the
Instagram accounts that have no picture read yet, or none for 30 days: the roster's, the brands' saved
collaborators and the people a post saved in the last day names. Companies take turns, so one with a
long import holds up no other.

- **Each company is read through its own linked Instagram.** With none linked, its accounts are not
  read and not marked as read: they come once a brand links one through Facebook's sign-in.
- **Meta's hourly limit** (about 200 calls an account) is shared with the Inbox and the other jobs.
  The job makes at most 60 calls an hour through an account, none while all jobs together made 120, and
  waits an hour after a rate limit.
- **Only a business or creator account answers.** Meta says "no such user" for a personal one, which
  keeps its initials and is asked for again after 30 days. A sign-in Meta refused is put aside for an
  hour and marks nobody. Any other failure is tried three times, five minutes apart.
- The picture is copied into our files (`picture-copy.ts`, shared with the run by hand), since Meta's
  address expires.

`influencer.picture_due` without `linked` answers what it did, for `roster-pictures`, which stays.

### Where pictures show

- **Creators.** After an account is added or a sheet is imported, the roster loads again at 15, 40, 80
  and 180 seconds, so the picture comes with no reload.
- **New post.** The Collaborators and Tag people lists had pictures; now each picked account's chip has
  one, and the phone preview shows the first collaborator's. Picking someone new starts the same wait.
- **Save by DM.** A person's picture comes from, in this order: the save account's latest
  conversations; Instagram's id from a post they shared before (`capture.faces`); our own copy, where
  they are also a creator or a collaborator; Business Discovery. A save account falls back to our copy.
  People who asked to be let in are read too.

### What Meta does not give

Nobody's picture by a personal account's name alone. Meta gives a personal account's picture only to an
account that person has messaged (User Profile API: a message to the business is the consent), so on
Save by DM a trusted sender with a personal account shows initials until their first DM.

### Release

`release` 1.48.0 first (it also gives the system principal the five moves the job makes), then `deploy`.
Before the pack is live the job rests ten minutes between tries and changes nothing.
