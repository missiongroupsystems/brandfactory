import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { blankWeek } from './month'
import { BrandProvider } from './posts-store'
import { EventEditor } from './event-form'
import {
  addTeamEvent,
  dropTeamEvent,
  editTeamEvent,
  openTeamEvent,
  useTeamEvents,
  withTeamEvents,
  type TeamEvent,
} from './team-events'

// A wide screen: the editor is a dialog.
vi.stubGlobal('matchMedia', () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}))

const event = (over: Partial<TeamEvent>): TeamEvent => ({
  id: 'e1',
  name: 'Wine night',
  day: '2026-10-09',
  lastDay: '2026-10-09',
  start: null,
  end: null,
  ...over,
})

describe('the team events on the "Our events" row', () => {
  it('cuts an event to each week it is in, with its start time, and keeps the events from Mission Events', () => {
    const weeks = [blankWeek('2026-10-05', '2026-10-06'), blankWeek('2026-10-12', '2026-10-06')]
    weeks[0]!.events = [
      { layer: 'ours', text: 'Demo label', col: 1, span: 1 },
      { layer: 'ours', text: 'From Mission Events', col: 2, span: 1, eventId: 'm1' },
    ]
    const out = withTeamEvents(weeks, [
      event({ id: 'e1', start: '19:00' }),
      event({ id: 'e2', name: 'Harvest', day: '2026-10-10', lastDay: '2026-10-13' }),
    ])
    expect(out[0]!.events.filter((e) => e.layer === 'ours')).toEqual([
      { layer: 'ours', text: 'From Mission Events', col: 2, span: 1, eventId: 'm1' },
      { layer: 'ours', text: 'Wine night · 19:00', col: 5, span: 1, teamId: 'e1' },
      { layer: 'ours', text: 'Harvest', col: 6, span: 2, teamId: 'e2' },
    ])
    expect(out[1]!.events.filter((e) => e.layer === 'ours')).toEqual([
      { layer: 'ours', text: 'Harvest', col: 1, span: 2, teamId: 'e2' },
    ])
  })

  it('the demo starts with its own events, which the store adds to, changes and removes', () => {
    const seen: TeamEvent[][] = []
    function Probe() {
      seen.push(useTeamEvents('casa-vostra'))
      return null
    }
    render(<Probe />)
    const start = seen.at(-1)!
    expect(start.map((e) => e.name)).toContain('Private dinner · 40')
    let id = ''
    act(() => {
      id = addTeamEvent('casa-vostra', event({ name: 'Tasting' }))
    })
    expect(seen.at(-1)!.find((e) => e.id === id)?.name).toBe('Tasting')
    act(() => editTeamEvent('casa-vostra', id, { ...event({}), name: 'Tasting, Barolo' }))
    expect(seen.at(-1)!.find((e) => e.id === id)?.name).toBe('Tasting, Barolo')
    act(() => dropTeamEvent('casa-vostra', id))
    expect(seen.at(-1)!.some((e) => e.id === id)).toBe(false)
  })
})

describe('the event editor', () => {
  const editor = () =>
    render(
      <BrandProvider>
        <EventEditor />
      </BrandProvider>,
    )

  it('adds an event with a name and a time, then edits it, then deletes it', () => {
    let events: TeamEvent[] = []
    function Probe() {
      events = useTeamEvents('casa-vostra')
      return null
    }
    render(<Probe />)
    editor()
    act(() => openTeamEvent({ brandId: 'casa-vostra', date: '2026-10-14' }))
    const dialog = screen.getByRole('dialog', { name: 'New event' })
    const add = within(dialog).getByRole('button', { name: 'Add event' })
    expect(add).toBeDisabled()
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: ' Tasting ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Time, All day' }))
    fireEvent.click(
      within(within(dialog).getByRole('listbox', { name: 'Start' })).getByRole('option', {
        name: '19:00',
      }),
    )
    expect(within(dialog).getByRole('button', { name: 'Time, 19:00–20:00' })).toBeInTheDocument()
    fireEvent.click(add)
    expect(screen.queryByRole('dialog')).toBeNull()
    const made = events.find((e) => e.name === 'Tasting')!
    expect(made).toMatchObject({
      day: '2026-10-14',
      lastDay: '2026-10-14',
      start: '19:00',
      end: '20:00',
    })

    act(() => openTeamEvent({ brandId: 'casa-vostra', id: made.id }))
    const edit = screen.getByRole('dialog', { name: 'Edit event' })
    fireEvent.click(within(edit).getByRole('button', { name: 'Time, 19:00–20:00' }))
    fireEvent.click(within(edit).getByRole('switch', { name: 'All day' }))
    expect(within(edit).getByRole('button', { name: 'Time, All day' })).toBeInTheDocument()
    fireEvent.click(within(edit).getByRole('button', { name: 'Save' }))
    expect(events.find((e) => e.id === made.id)).toMatchObject({ start: null, end: null })

    act(() => openTeamEvent({ brandId: 'casa-vostra', id: made.id }))
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    expect(events.some((e) => e.id === made.id)).toBe(false)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Escape with the Time card open closes the card and keeps the dialog and its draft', () => {
    editor()
    act(() => openTeamEvent({ brandId: 'casa-vostra', date: '2026-10-15' }))
    const dialog = screen.getByRole('dialog', { name: 'New event' })
    fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Quiz' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Time, All day' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(within(dialog).queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('dialog', { name: 'New event' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Name')).toHaveValue('Quiz')
  })

  it('sends each change to its move on the core, the path naming the brand and the event', async () => {
    const { coreCall } = await import('@/lib/core-routes')
    expect(
      coreCall('POST', '/brands/casa/events', { id: 'e1', name: 'A', day: '2026-10-09' }),
    ).toEqual({
      op: 'event.create',
      input: { id: 'e1', name: 'A', day: '2026-10-09', brand: 'casa' },
    })
    expect(coreCall('PATCH', '/brands/casa/events/e1', { brand: 'x', name: 'B' })).toEqual({
      op: 'event.edit',
      input: { brand: 'casa', name: 'B', id: 'e1' },
    })
    expect(coreCall('DELETE', '/brands/casa/events/e1', undefined)?.op).toBe('event.drop')
    expect(coreCall('GET', '/me/calendar', undefined)?.op).toBe('calendar.link')
    expect(coreCall('POST', '/me/calendar', undefined)?.op).toBe('calendar.link_reset')
  })

  it('gives an event made one day an end after its start, never one the server refuses', () => {
    let events: TeamEvent[] = []
    function Probe() {
      events = useTeamEvents('casa-vostra')
      return null
    }
    render(<Probe />)
    editor()
    let id = ''
    act(() => {
      id = addTeamEvent('casa-vostra', {
        name: 'Overnight',
        day: '2026-10-16',
        lastDay: '2026-10-17',
        start: '18:00',
        end: '10:00',
      })
    })
    act(() => openTeamEvent({ brandId: 'casa-vostra', id }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove end day' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(events.find((e) => e.id === id)).toMatchObject({
      lastDay: '2026-10-16',
      start: '18:00',
      end: '19:00',
    })
  })

  it('closes on Escape without a change', () => {
    editor()
    act(() => openTeamEvent({ brandId: 'casa-vostra' }))
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
