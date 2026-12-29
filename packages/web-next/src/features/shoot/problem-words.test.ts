import { describe, expect, it } from 'vitest'

import { problemLine } from './problem-words'

describe('problemLine', () => {
  it('names who can mend it, and the organiser when Launchpad names nobody', () => {
    expect(problemLine({ problem: 'no_google', who: 'Pranav' })).toBe(
      'Invites to people outside wait for Pranav to connect Google in Launchpad',
    )
    expect(problemLine({ problem: 'google_refused', who: null })).toContain(
      'from the organiser’s calendar',
    )
    expect(problemLine({ problem: 'google_refused', who: 'Pranav' })).toContain('Pranav’s')
  })

  it('has a line for every kind', () => {
    for (const problem of [
      'not_made',
      'no_google',
      'google_refused',
      'guests_off',
      'meeting_deleted',
      'cancel_stuck',
    ] as const) {
      expect(problemLine({ problem, who: null }).length).toBeGreaterThan(10)
    }
  })
})
