import { describe, expect, it } from 'vitest'
import { addMark, strokePath, type Mark } from '../src/annotate/model'

const mark = (id: string): Mark => ({ id, kind: 'pen', color: '#000', width: 1, points: [0, 0] })

describe('addMark', () => {
  it('adds to the right page without changing the old object', () => {
    const before = { 2: [mark('a')] }
    const after = addMark(before, 2, mark('b'))
    expect(after[2].map((m) => m.id)).toEqual(['a', 'b'])
    expect(before[2]).toHaveLength(1)
    expect(addMark(after, 0, mark('c'))[0]).toHaveLength(1)
  })
})

describe('strokePath', () => {
  it('draws a dot for a single point', () => {
    expect(strokePath([10, 20])).toBe('M10 20l0.01 0')
  })
  it('draws a straight line for two points', () => {
    expect(strokePath([0, 0, 10, 5])).toBe('M0 0L10 5')
  })
  it('curves through midpoints and ends on the last point', () => {
    expect(strokePath([0, 0, 10, 0, 10, 10])).toBe('M0 0Q10 0 10 5L10 10')
  })
  it('rounds to 2 decimals', () => {
    expect(strokePath([1.23456, 2, 3, 4.5678])).toBe('M1.23 2L3 4.57')
  })
})
