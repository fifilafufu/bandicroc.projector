import { describe, expect, it } from 'vitest'
import { magnetEdge, magnetShift, snapMinutes } from '../shared/blocks'

const at = (h: number, m = 0) => h * 60 + m

describe('dragging in 5-minute steps', () => {
  it('lands on any 5 minutes, not only quarter hours', () => {
    expect(snapMinutes(at(14, 31), 5)).toBe(at(14, 30))
    expect(snapMinutes(at(14, 38), 5)).toBe(at(14, 40))
  })
})

describe('magnetShift', () => {
  // The class 13:00–14:30; the meal is 30 minutes.
  const edges = [at(13), at(14, 30)]
  it('closes a 5-minute gap: the meal at 14:35 moves to 14:30', () => {
    expect(magnetShift(at(14, 35), at(15, 5), edges)).toBe(-5)
  })
  it('snaps its end to the start of the next block', () => {
    expect(magnetShift(at(12, 25), at(12, 55), edges)).toBe(5)
  })
  it('leaves it alone when nothing is within 10 minutes, or it already touches', () => {
    expect(magnetShift(at(14, 45), at(15, 15), edges)).toBe(0)
    expect(magnetShift(at(14, 30), at(15), edges)).toBe(0)
  })
})

describe('magnetEdge', () => {
  it('pulls a resized edge onto a nearby block edge', () => {
    expect(magnetEdge(at(14, 25), [at(14, 30)])).toBe(at(14, 30))
    expect(magnetEdge(at(14, 10), [at(14, 30)])).toBe(at(14, 10))
  })
})
