import type { LaunchpadProblem } from './shoots-store'

/**
 * What Launchpad could not do for a shoot, in one short line a person can act on. Launchpad tells
 * Brand Base the kind and who can mend it (the meeting's organiser); the words are Brand Base's.
 */
export function problemLine(p: Pick<LaunchpadProblem, 'problem' | 'who'>): string {
  const who = p.who ?? 'The organiser'
  switch (p.problem) {
    case 'not_made':
      return 'Launchpad couldn’t update this shoot’s meeting. It keeps trying'
    case 'no_google':
      return `Invites to people outside wait for ${who} to connect Google in Launchpad`
    case 'google_refused':
      return `Google refused the invites from ${p.who ? `${p.who}’s` : 'the organiser’s'} calendar. Launchpad tries again tomorrow`
    case 'guests_off':
      return 'Launchpad isn’t emailing people outside the company yet'
    case 'meeting_deleted':
      return 'Its meeting was deleted in Launchpad, so nobody new is invited'
    case 'cancel_stuck':
      return 'Launchpad couldn’t tell everyone it’s off. Let them know yourself'
  }
}
