import { describe, expect, it } from 'vitest'
import { commit, emptyHistory, HISTORY_LIMIT, redo, undo, type History } from '../src/annotate/history'
import { addMark, removeMark, updateMark, type Mark } from '../src/annotate/model'

const mark = (id: string): Mark => ({ id, kind: 'text', x: 0, y: 0, text: id, color: '#000', size: 10 })

describe('undo / redo', () => {
  it('undoes 20 actions one by one back to a clean page, and redoes them all', () => {
    let h: History = emptyHistory
    const states = [h.marks]
    for (let i = 0; i < 20; i++) {
      // A mix of adds, edits and erases.
      const next = i % 4 === 3 ? removeMark(h.marks, 0, `m${i - 3}`) : i % 4 === 2 ? updateMark(h.marks, 0, `m${i - 1}`, { text: 'edited' }) : addMark(h.marks, 0, mark(`m${i}`))
      h = commit(h, next)
      states.push(h.marks)
    }
    for (let i = 19; i >= 0; i--) {
      h = undo(h)
      expect(h.marks).toBe(states[i])
    }
    expect(h.marks).toEqual({})
    expect(undo(h)).toBe(h)
    for (let i = 1; i <= 20; i++) {
      h = redo(h)
      expect(h.marks).toBe(states[i])
    }
    expect(redo(h)).toBe(h)
  })

  it('a new change after undo drops the steps that could be redone', () => {
    let h = commit(emptyHistory, addMark({}, 0, mark('a')))
    h = undo(h)
    h = commit(h, addMark(h.marks, 0, mark('b')))
    expect(h.future).toHaveLength(0)
    expect(redo(h)).toBe(h)
  })

  it('changes in one group (one eraser drag) are one step', () => {
    let h = commit(emptyHistory, addMark(addMark({}, 0, mark('a')), 0, mark('b')))
    h = commit(h, removeMark(h.marks, 0, 'a'), 'drag1')
    h = commit(h, removeMark(h.marks, 0, 'b'), 'drag1')
    expect(h.marks).toEqual({})
    h = undo(h)
    expect(h.marks[0].map((m) => m.id)).toEqual(['a', 'b'])
  })

  it('a change that changes nothing is not a step', () => {
    const h = commit(emptyHistory, addMark({}, 0, mark('a')))
    expect(commit(h, h.marks)).toBe(h)
  })

  it(`keeps at most ${HISTORY_LIMIT} steps`, () => {
    let h: History = emptyHistory
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) h = commit(h, addMark(h.marks, 0, mark(`m${i}`)))
    expect(h.past).toHaveLength(HISTORY_LIMIT)
  })
})
