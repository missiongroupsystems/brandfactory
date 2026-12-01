import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { TimeField, type Hours } from './time-field'

/** The field with its own state, as the event form holds it; `seen` is the last value. */
function setup(initial: Hours = { start: null, end: null }, overnight = false) {
  const seen = { current: initial }
  function Host() {
    const [hours, setHours] = React.useState(initial)
    return (
      <TimeField
        {...hours}
        overnight={overnight}
        now={() => new Date(2026, 11, 1, 14, 10)}
        onChange={(h) => {
          seen.current = h
          setHours(h)
        }}
      />
    )
  }
  render(<Host />)
  return seen
}

describe('the Time field and its two lists', () => {
  it('opens on the next hour, picks a start and an end, and closes on the end', () => {
    const seen = setup()
    const field = screen.getByRole('button', { name: /^Time,/ })
    expect(field).toHaveTextContent('All day')
    fireEvent.click(field)
    fireEvent.click(screen.getByRole('switch', { name: 'All day' }))
    expect(seen.current).toEqual({ start: '15:00', end: '16:00' })
    const start = screen.getByRole('listbox', { name: 'Start' })
    expect(within(start).getByRole('option', { name: '15:00' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.click(within(start).getByRole('option', { name: '19:15' }))
    expect(seen.current).toEqual({ start: '19:15', end: '20:15' })
    const end = screen.getByRole('listbox', { name: 'End' })
    // The ends start after the start.
    expect(within(end).queryByRole('option', { name: '19:00' })).toBeNull()
    fireEvent.click(within(end).getByRole('option', { name: '21:00' }))
    expect(seen.current).toEqual({ start: '19:15', end: '21:00' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(field).toHaveTextContent('19:15–21:00')
  })

  it('an all-day event shows the lists too: a start picked there turns All day off', () => {
    const seen = setup()
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const start = screen.getByRole('listbox', { name: 'Start' })
    // Tab lands on the next hour, not on midnight.
    expect(within(start).getByRole('option', { name: '15:00' })).toHaveAttribute('tabindex', '0')
    expect(within(start).getByRole('option', { name: '00:00' })).toHaveAttribute('tabindex', '-1')
    fireEvent.click(within(start).getByRole('option', { name: '18:30' }))
    expect(seen.current).toEqual({ start: '18:30', end: '19:30' })
    expect(screen.getByRole('switch', { name: 'All day' })).toHaveAttribute('aria-checked', 'false')
  })

  it('Escape with the focus on the page (Safari after a click) closes the card, not the dialog', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    ;(document.activeElement as HTMLElement | null)?.blur()
    const dialog = vi.fn()
    window.addEventListener('keydown', dialog)
    fireEvent.keyDown(document, { key: 'Escape' })
    window.removeEventListener('keydown', dialog)
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(dialog).not.toHaveBeenCalled()
  })

  it('closes when the focus leaves the card', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const outside = document.createElement('button')
    document.body.append(outside)
    act(() => outside.focus())
    expect(screen.queryByRole('listbox')).toBeNull()
    outside.remove()
  })

  it('a touch outside that scrolls leaves the card open', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.pointerDown(document.body, {
      clientX: 5,
      clientY: 300,
      button: 0,
      pointerType: 'touch',
    })
    fireEvent.pointerUp(document.body, {
      clientX: 5,
      clientY: 200,
      button: 0,
      pointerType: 'touch',
    })
    expect(screen.getByRole('listbox', { name: 'Start' })).toBeInTheDocument()
  })

  it('a click outside (Safari: no focus move) closes the card', async () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const outside = document.createElement('div')
    document.body.append(outside)
    fireEvent.pointerDown(outside, { clientX: 5, clientY: 5, button: 0, pointerType: 'mouse' })
    fireEvent.pointerUp(outside, { clientX: 40, clientY: 5, button: 0, pointerType: 'mouse' })
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    outside.remove()
  })

  it('a press on another button leaves the focus there, not back on the pill', async () => {
    setup({ start: '10:00', end: '11:00' })
    const field = screen.getByRole('button', { name: /^Time,/ })
    act(() => field.focus())
    fireEvent.click(field)
    const other = document.createElement('button')
    document.body.append(other)
    fireEvent.pointerDown(other, { button: 0, pointerType: 'mouse' })
    act(() => other.focus())
    fireEvent.pointerUp(other, { button: 0, pointerType: 'mouse' })
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    expect(other).toHaveFocus()
    other.remove()
  })

  it('All day on and off again gives back the hours the event had', () => {
    const seen = setup({ start: '19:30', end: '22:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const allDay = screen.getByRole('switch', { name: 'All day' })
    fireEvent.click(allDay)
    expect(seen.current).toEqual({ start: null, end: null })
    fireEvent.click(allDay)
    expect(seen.current).toEqual({ start: '19:30', end: '22:00' })
  })

  it('a press outside waits for its click before the card closes, so the click lands', async () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const add = document.createElement('button')
    document.body.append(add)
    // Chrome: the press focuses the button, then the release, then the click.
    fireEvent.pointerDown(add, { button: 0, pointerType: 'mouse' })
    act(() => add.focus())
    fireEvent.pointerUp(add, { button: 0, pointerType: 'mouse' })
    // The card is still there for the click, which lands where the press was.
    expect(screen.getByRole('listbox', { name: 'Start' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('listbox')).toBeNull())
    add.remove()
  })

  it('after a touch scroll is cancelled, Tab past the card still closes it', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'touch' })
    fireEvent.pointerCancel(document.body, { pointerType: 'touch' })
    const next = document.createElement('button')
    document.body.append(next)
    act(() => next.focus())
    expect(screen.queryByRole('listbox')).toBeNull()
    next.remove()
  })

  it('a press whose release never came does not stop Tab from closing the card', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' })
    fireEvent.keyDown(document, { key: 'Tab' })
    const next = document.createElement('button')
    document.body.append(next)
    act(() => next.focus())
    expect(screen.queryByRole('listbox')).toBeNull()
    next.remove()
  })

  it('a right click on empty space outside leaves the card open', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.pointerDown(document.body, { button: 2, pointerType: 'mouse' })
    fireEvent.pointerUp(document.body, { button: 2, pointerType: 'mouse' })
    expect(screen.getByRole('listbox', { name: 'Start' })).toBeInTheDocument()
  })

  it('Page Down moves an hour by the clock, past a time off the quarter hours', () => {
    setup({ start: '19:10', end: '20:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const start = screen.getByRole('listbox', { name: 'Start' })
    const seven = within(start).getByRole('option', { name: '19:00' })
    seven.focus()
    fireEvent.keyDown(seven, { key: 'PageDown' })
    expect(within(start).getByRole('option', { name: '20:00' })).toHaveFocus()
  })

  it('a cleared end stays cleared when the start moves', () => {
    const seen = setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.click(screen.getByRole('option', { name: 'None' }))
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Start' })).getByRole('option', { name: '11:00' }),
    )
    expect(seen.current).toEqual({ start: '11:00', end: null })
  })

  it('moves by the arrow keys and closes on Escape', () => {
    setup({ start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const start = screen.getByRole('listbox', { name: 'Start' })
    const at = within(start).getByRole('option', { name: '10:00' })
    expect(at).toHaveAttribute('tabindex', '0')
    at.focus()
    fireEvent.keyDown(at, { key: 'ArrowDown' })
    expect(within(start).getByRole('option', { name: '10:15' })).toHaveFocus()
    fireEvent.keyDown(within(start).getByRole('option', { name: '10:15' }), { key: 'PageDown' })
    expect(within(start).getByRole('option', { name: '11:15' })).toHaveFocus()
    fireEvent.keyDown(within(start).getByRole('option', { name: '11:15' }), { key: 'PageUp' })
    expect(within(start).getByRole('option', { name: '10:15' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /^Time,/ })).toHaveFocus()
  })
})
