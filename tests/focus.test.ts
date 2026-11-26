import { describe, expect, it } from 'vitest'
import { focusHides, nextFocus, type ShiftChoices } from '../shared/focus'

const both: ShiftChoices = { weekShiftHides: 'both', zenShiftHides: 'both' }
const none = { tools: false, title: false, pills: false, clock: false, panel: false, topBar: false }

describe('Shift focus levels', () => {
  it('goes 0, 1, 2, 3 and back to 0', () => {
    expect([0, 1, 2, 3].map(nextFocus)).toEqual([1, 2, 3, 0])
  })

  it('Week: the buttons, then title and pills, then the top bar', () => {
    expect(focusHides(0, 'week', both)).toEqual(none)
    expect(focusHides(1, 'week', both)).toEqual({ ...none, tools: true })
    expect(focusHides(2, 'week', both)).toEqual({ ...none, tools: true, title: true, pills: true })
    expect(focusHides(3, 'week', both)).toEqual({ ...none, tools: true, title: true, pills: true, topBar: true })
  })

  it('Week: the second press follows the choice', () => {
    expect(focusHides(2, 'week', { ...both, weekShiftHides: 'title' })).toMatchObject({ title: true, pills: false })
    expect(focusHides(2, 'week', { ...both, weekShiftHides: 'pills' })).toMatchObject({ title: false, pills: true })
    expect(focusHides(3, 'week', { ...both, weekShiftHides: 'none' })).toEqual({ ...none, tools: true, topBar: true })
  })

  it('Zen: the bar, then the chosen card, both or none, then the top bar', () => {
    expect(focusHides(1, 'zen', both)).toEqual({ ...none, tools: true })
    expect(focusHides(2, 'zen', { ...both, zenShiftHides: 'clock' })).toMatchObject({ clock: true, panel: false })
    expect(focusHides(2, 'zen', { ...both, zenShiftHides: 'panel' })).toMatchObject({ clock: false, panel: true })
    expect(focusHides(2, 'zen', { ...both, zenShiftHides: 'none' })).toEqual({ ...none, tools: true })
    expect(focusHides(3, 'zen', both)).toEqual({ ...none, tools: true, clock: true, panel: true, topBar: true })
  })
})
