import { describe, expect, it } from 'vitest'
import { emptyHistory, JOIN_MS, MAX_UNDO, recordChange, redoStep, undoStep } from '../shared/undo'

describe('calendar undo', () => {
  it('takes changes back one by one and does them again', () => {
    let h = emptyHistory<string>()
    h = recordChange(h, 'a', 0)
    h = recordChange(h, 'b', 1000)
    // Now showing 'c'.
    const back = undoStep(h, 'c')!
    expect(back.shown).toBe('b')
    const back2 = undoStep(back.history, 'b')!
    expect(back2.shown).toBe('a')
    expect(undoStep(back2.history, 'a')).toBeNull()
    const again = redoStep(back2.history, 'a')!
    expect(again.shown).toBe('b')
    expect(redoStep(again.history, 'b')!.shown).toBe('c')
  })

  it('joins changes made close together into one step', () => {
    let h = emptyHistory<string>()
    h = recordChange(h, 'a', 0)
    h = recordChange(h, 'a+blocks', JOIN_MS - 1)
    expect(h.past).toEqual(['a'])
  })

  it('a new change drops what could be redone', () => {
    let h = recordChange(emptyHistory<string>(), 'a', 0)
    h = undoStep(h, 'b')!.history
    h = recordChange(h, 'a', 5000)
    expect(h.future).toEqual([])
  })

  it(`keeps the last ${MAX_UNDO} steps`, () => {
    let h = emptyHistory<number>()
    for (let i = 0; i < MAX_UNDO + 20; i++) h = recordChange(h, i, i * 1000)
    expect(h.past).toHaveLength(MAX_UNDO)
    expect(h.past[0]).toBe(20)
  })
})
