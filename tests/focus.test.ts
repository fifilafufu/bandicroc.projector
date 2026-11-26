import { describe, expect, it } from 'vitest'
import { focusHides, nextFocus } from '../shared/focus'

describe('Shift focus levels', () => {
  it('goes 0, 1, 2, 3 and back to 0', () => {
    expect([0, 1, 2, 3].map(nextFocus)).toEqual([1, 2, 3, 0])
  })

  it('Week: the buttons, then the head, then the top bar', () => {
    expect(focusHides(0, 'week', 'both')).toEqual({ tools: false, head: false, clock: false, panel: false, topBar: false })
    expect(focusHides(1, 'week', 'both')).toEqual({ tools: true, head: false, clock: false, panel: false, topBar: false })
    expect(focusHides(2, 'week', 'both')).toEqual({ tools: true, head: true, clock: false, panel: false, topBar: false })
    expect(focusHides(3, 'week', 'both')).toEqual({ tools: true, head: true, clock: false, panel: false, topBar: true })
  })

  it('Zen: the bar, then the chosen card or both, then the top bar', () => {
    expect(focusHides(1, 'zen', 'both')).toMatchObject({ tools: true, clock: false, panel: false, head: false })
    expect(focusHides(2, 'zen', 'clock')).toMatchObject({ clock: true, panel: false })
    expect(focusHides(2, 'zen', 'panel')).toMatchObject({ clock: false, panel: true })
    expect(focusHides(3, 'zen', 'both')).toEqual({ tools: true, head: false, clock: true, panel: true, topBar: true })
  })
})
