# Deleting a shoot: phases 1 to 1

Asked for by the owner on 28 December 2026: delete a shoot from its page and from the calendar, and
take the invitation back from everyone. Web 2.104.0, pack 1.45.0, no migration. Launchpad's half is
its pull request 271.

## Phase 1

### Deleting on purpose

- **The shoot page** has a quiet "Shoot actions" menu beside Share with one line, "Delete shoot…",
  which asks once in the menu (`shoot/delete-shoot.tsx`).
- **The calendar** (one brand and All brands, every view) opens a pressed shoot in the same card a
  Mission or a Google event opens in: when, where, who comes, "Delete" and "Open shoot"
  (`shoot/shoot-detail.tsx`). The chip is still a link, so a new tab opens the page.
- **The question says who is told**: "Launchpad calls off its meeting and tells the 4 people
  invited." There is a meeting to call off while anyone is invited, Launchpad has ever read the brand
  and the shoot is not over, on the
  brand's own clock (`hasMeeting`); the count is those invited who have an email (`toldOf`).
- **The shoot leaves the screen once the server has deleted it** (`dropShoot`); a refusal is said and
  leaves it as it was.
- Its crew, comments, replies and share link go with it. Its ideas stay.

### Not by accident

- A planned shoot whose last idea leaves used to go, invited people and all. Now it goes only with
  nobody on its crew: `idea.drop`, `shoot.add_idea`, `shoot.create`, `shoot.on_day` and
  `shoot.remove_idea`.
- Taking the last invited person off the crew calls the meeting off in Launchpad, so it asks first.
  Each person carries whether they are invited, so two with one name are told apart.
- `idea.drop`, `shoot.remove_idea` and `shoot.add_crew` now take the brand's lock, as the other moves
  that empty a shoot do: a person added at that moment cannot be lost with the shoot.
- Bubbles says which shoot and how many are invited, and waits for a yes (`bubbles.md`). This is an
  instruction to the model, not a check in code.

### Telling people

Launchpad reads the deletion within a minute, calls the meeting off, tells everyone who has an
account and asks Google to cancel the event for the outside guests.

### Left

- Comments and share links of shoots deleted before this release stay in the database, unread.
- Deleting the meeting in Launchpad takes the invitations back too, but leaves the shoot here.
