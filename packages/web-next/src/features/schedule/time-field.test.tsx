import { act, fireEvent, render, screen, within } from '@testing-library/react'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'

import { TimeField, type Hours } from './time-field'
import type { TimeLook } from './time-model'

/** The field with its own state, as the event form holds it; `seen` is the last value. */
function setup(look: TimeLook, initial: Hours = { start: null, end: null }, overnight = false) {
  const seen = { current: initial }
  function Host() {
    const [hours, setHours] = React.useState(initial)
    return (
      <TimeField
        look={look}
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

describe('look A: the field and its two lists', () => {
  it('opens on the next hour, picks a start and an end, and closes on the end', () => {
    const seen = setup('a')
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
    const seen = setup('a')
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
    setup('a', { start: '10:00', end: '11:00' })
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
    setup('a', { start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const outside = document.createElement('button')
    document.body.append(outside)
    act(() => outside.focus())
    expect(screen.queryByRole('listbox')).toBeNull()
    outside.remove()
  })

  it('a touch outside that scrolls leaves the card open', () => {
    setup('a', { start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.pointerDown(document.body, { clientX: 5, clientY: 300 })
    fireEvent.pointerUp(document.body, { clientX: 5, clientY: 200 })
    expect(screen.getByRole('listbox', { name: 'Start' })).toBeInTheDocument()
  })

  it('a press outside closes the card and leaves the focus where the press put it', () => {
    setup('a', { start: '10:00', end: '11:00' })
    const field = screen.getByRole('button', { name: /^Time,/ })
    fireEvent.click(field)
    // No focus move first: Safari leaves the focus where it was on a click, so the click alone
    // must close the card.
    const outside = document.createElement('button')
    document.body.append(outside)
    fireEvent.pointerDown(outside, { clientX: 5, clientY: 5 })
    fireEvent.pointerUp(outside, { clientX: 6, clientY: 5 })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(field).not.toHaveFocus()
    outside.remove()
  })

  it('a cleared end stays cleared when the start moves', () => {
    const seen = setup('a', { start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.click(screen.getByRole('option', { name: 'None' }))
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    fireEvent.click(
      within(screen.getByRole('listbox', { name: 'Start' })).getByRole('option', { name: '11:00' }),
    )
    expect(seen.current).toEqual({ start: '11:00', end: null })
  })

  it('moves by the arrow keys and closes on Escape', () => {
    setup('a', { start: '10:00', end: '11:00' })
    fireEvent.click(screen.getByRole('button', { name: /^Time,/ }))
    const start = screen.getByRole('listbox', { name: 'Start' })
    const at = within(start).getByRole('option', { name: '10:00' })
    expect(at).toHaveAttribute('tabindex', '0')
    at.focus()
    fireEvent.keyDown(at, { key: 'ArrowDown' })
    expect(within(start).getByRole('option', { name: '10:15' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
    expect(screen.getByRole('button', { name: /^Time,/ })).toHaveFocus()
  })
})

describe('look B: typed times and chips', () => {
  it('takes "930pm" on Enter, an end on blur, and the arrow keys by a quarter hour', () => {
    const seen = setup('b')
    const start = screen.getByLabelText('Start')
    fireEvent.change(start, { target: { value: '930pm' } })
    fireEvent.keyDown(start, { key: 'Enter' })
    expect(seen.current).toEqual({ start: '21:30', end: '22:30' })
    expect(start).toHaveValue('21:30')
    const end = screen.getByLabelText('End')
    fireEvent.change(end, { target: { value: '23' } })
    fireEvent.blur(end)
    expect(seen.current).toEqual({ start: '21:30', end: '23:00' })
    fireEvent.keyDown(start, { key: 'ArrowUp' })
    expect(seen.current).toEqual({ start: '21:45', end: '23:00' })
  })

  it('the arrow keys in an empty End start an hour after the start, and never go before it', () => {
    const seen = setup('b', { start: '20:00', end: null })
    const end = screen.getByLabelText('End')
    fireEvent.keyDown(end, { key: 'ArrowUp' })
    expect(seen.current).toEqual({ start: '20:00', end: '21:00' })
    expect(end).toHaveValue('21:00')
    for (let i = 0; i < 5; i++) fireEvent.keyDown(end, { key: 'ArrowDown' })
    // 20:00 is the start itself: refused, so the end stops at 20:15 and never shows red.
    expect(seen.current).toEqual({ start: '20:00', end: '20:15' })
    expect(end).toHaveValue('20:15')
    expect(end).not.toHaveAttribute('aria-invalid')
  })

  it('takes a start on Tab before the focus moves, so the End is there for Tab to reach', () => {
    const seen = setup('b')
    const start = screen.getByLabelText('Start')
    act(() => start.focus())
    fireEvent.change(start, { target: { value: '9' } })
    // Nothing is taken while the person types.
    expect(seen.current).toEqual({ start: null, end: null })
    expect(screen.queryByLabelText('End')).toBeNull()
    fireEvent.keyDown(start, { key: 'Tab' })
    expect(seen.current).toEqual({ start: '09:00', end: '10:00' })
    expect(screen.getByLabelText('End')).toHaveValue('10:00')
  })

  it('a Start emptied on Tab takes the End away before the focus moves', () => {
    const seen = setup('b', { start: '09:00', end: '10:00' })
    const start = screen.getByLabelText('Start')
    fireEvent.change(start, { target: { value: '' } })
    fireEvent.keyDown(start, { key: 'Tab' })
    expect(seen.current).toEqual({ start: null, end: null })
    expect(screen.queryByLabelText('End')).toBeNull()
  })

  it('a Start it cannot read goes back to the time the event had', () => {
    const seen = setup('b', { start: '19:00', end: '21:00' })
    const start = screen.getByLabelText('Start')
    fireEvent.change(start, { target: { value: '1x' } })
    fireEvent.blur(start)
    expect(start).toHaveValue('19:00')
    expect(seen.current).toEqual({ start: '19:00', end: '21:00' })
  })

  it('a time on the way does not move the end for good: 02:00–14:00 typed as 230 keeps 14:00', () => {
    const seen = setup('b', { start: '02:00', end: '14:00' })
    const start = screen.getByLabelText('Start')
    act(() => start.focus())
    for (const text of ['2', '23', '230']) fireEvent.change(start, { target: { value: text } })
    fireEvent.blur(start)
    expect(seen.current).toEqual({ start: '02:30', end: '14:00' })
  })

  it('shows no red for "21:" while it is typed, but red for an end before the start', () => {
    setup('b', { start: '09:00', end: '10:00' })
    const end = screen.getByLabelText('End')
    act(() => end.focus())
    fireEvent.change(end, { target: { value: '21:' } })
    expect(end).not.toHaveAttribute('aria-invalid')
    // "8" may become "8pm": no red yet.
    fireEvent.change(end, { target: { value: '8' } })
    expect(end).not.toHaveAttribute('aria-invalid')
    fireEvent.change(end, { target: { value: '8am' } })
    expect(end).toHaveAttribute('aria-invalid', 'true')
    fireEvent.change(end, { target: { value: 'soon' } })
    expect(end).toHaveAttribute('aria-invalid', 'true')
  })

  it('the arrow keys in an emptied Start start at the next hour, not at the old start', () => {
    const seen = setup('b', { start: '18:00', end: '19:00' })
    const start = screen.getByLabelText('Start')
    fireEvent.change(start, { target: { value: '' } })
    fireEvent.keyDown(start, { key: 'ArrowUp' })
    expect(seen.current).toEqual({ start: '15:00', end: '19:00' })
  })

  it('a start typed as 2359 takes no end, and shows no End to type', () => {
    const seen = setup('b')
    const start = screen.getByLabelText('Start')
    fireEvent.change(start, { target: { value: '2359' } })
    fireEvent.keyDown(start, { key: 'Enter' })
    expect(seen.current).toEqual({ start: '23:59', end: null })
    expect(screen.queryByLabelText('End')).toBeNull()
  })

  it('shows what it cannot read in red, then goes back to the time it held', () => {
    const seen = setup('b', { start: '09:00', end: '10:00' })
    const end = screen.getByLabelText('End')
    fireEvent.change(end, { target: { value: '8am' } })
    expect(end).toHaveAttribute('aria-invalid', 'true')
    fireEvent.blur(end)
    expect(end).toHaveValue('10:00')
    expect(seen.current).toEqual({ start: '09:00', end: '10:00' })
  })

  it('a chip sets a usual start; All day clears the hours', () => {
    const seen = setup('b')
    fireEvent.click(screen.getByRole('button', { name: '19:00' }))
    expect(seen.current).toEqual({ start: '19:00', end: '20:00' })
    expect(screen.getByRole('button', { name: '19:00' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'All day' }))
    expect(seen.current).toEqual({ start: null, end: null })
    expect(screen.queryByLabelText('End')).toBeNull()
  })
})

describe('look C: All day or Set time, and a clock picker', () => {
  it('Set time starts at the next hour; an hour keeps the picker open, a minute closes it', () => {
    const seen = setup('c')
    fireEvent.click(screen.getByRole('radio', { name: 'Set time' }))
    expect(seen.current).toEqual({ start: '15:00', end: '16:00' })
    fireEvent.click(screen.getByRole('button', { name: 'Start, 15:00' }))
    const hours = screen.getByRole('group', { name: 'Start hour' })
    fireEvent.click(within(hours).getByRole('button', { name: '19' }))
    expect(seen.current).toEqual({ start: '19:00', end: '20:00' })
    fireEvent.click(screen.getByRole('button', { name: '19:30' }))
    expect(seen.current).toEqual({ start: '19:30', end: '20:00' })
    expect(screen.queryByRole('group', { name: 'Start hour' })).toBeNull()
  })

  it('the end picker shuts the hours before the start and clears to no end', () => {
    const seen = setup('c', { start: '19:30', end: '21:00' })
    fireEvent.click(screen.getByRole('button', { name: 'End, 21:00' }))
    const hours = screen.getByRole('group', { name: 'End hour' })
    expect(within(hours).getByRole('button', { name: '18' })).toBeDisabled()
    expect(within(hours).getByRole('button', { name: '19' })).not.toBeDisabled()
    fireEvent.click(within(hours).getByRole('button', { name: '19' }))
    expect(seen.current).toEqual({ start: '19:30', end: '19:45' })
    fireEvent.click(screen.getByRole('button', { name: 'No end' }))
    expect(seen.current).toEqual({ start: '19:30', end: null })
    expect(screen.getByRole('button', { name: 'Add end' })).toBeInTheDocument()
  })

  it('an end off the quarter hours keeps its hour open and in reach of the keyboard', () => {
    setup('c', { start: '10:50', end: '10:55' })
    fireEvent.click(screen.getByRole('button', { name: 'End, 10:55' }))
    const hours = screen.getByRole('group', { name: 'End hour' })
    const ten = within(hours).getByRole('button', { name: '10' })
    expect(ten).not.toBeDisabled()
    expect(ten).toHaveFocus()
    expect(within(hours).getByRole('button', { name: '09' })).toBeDisabled()
  })

  it('an end at or before the start (made elsewhere) puts the focus on the first open hour', () => {
    setup('c', { start: '19:00', end: '18:00' })
    fireEvent.click(screen.getByRole('button', { name: 'End, 18:00' }))
    const hours = screen.getByRole('group', { name: 'End hour' })
    expect(within(hours).getByRole('button', { name: '19' })).toHaveFocus()
    expect(within(hours).getByRole('button', { name: '18' })).toBeDisabled()
  })

  it('All day clears the hours and shuts the picker', () => {
    const seen = setup('c', { start: '09:00', end: null })
    fireEvent.click(screen.getByRole('button', { name: 'Start, 09:00' }))
    fireEvent.click(screen.getByRole('radio', { name: 'All day' }))
    expect(seen.current).toEqual({ start: null, end: null })
    expect(screen.queryByRole('group', { name: 'Start hour' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Start/ })).toBeNull()
  })

  it('moves through the hours by the arrow keys, six to a row', () => {
    setup('c', { start: '09:00', end: '10:00' })
    fireEvent.click(screen.getByRole('button', { name: 'Start, 09:00' }))
    const hours = screen.getByRole('group', { name: 'Start hour' })
    const nine = within(hours).getByRole('button', { name: '09' })
    expect(nine).toHaveFocus()
    fireEvent.keyDown(nine, { key: 'ArrowDown' })
    expect(within(hours).getByRole('button', { name: '15' })).toHaveFocus()
  })
})
