import { describe, expect, it } from 'vitest'
import { nextTurn, turned, turnedSize } from '../src/viewer/rotation'

describe('turning an image', () => {
  it('goes round a quarter at a time', () => {
    expect([0, 90, 180, 270].map((t) => nextTurn(t as 0 | 90 | 180 | 270))).toEqual([90, 180, 270, 0])
  })
  it('swaps width and height for a quarter turn only', () => {
    const size = { width: 400, height: 300 }
    expect(turnedSize(size, 0)).toEqual(size)
    expect(turnedSize(size, 90)).toEqual({ width: 300, height: 400 })
    expect(turnedSize(size, 180)).toEqual(size)
    expect(turnedSize(size, 270)).toEqual({ width: 300, height: 400 })
  })
  it('remembers turns by path in lower case and forgets a straight one', () => {
    const one = turned({}, 'C:/Art/Vase.PNG', 90)
    expect(one).toEqual({ 'c:/art/vase.png': 90 })
    expect(turned(one, 'c:/art/vase.png', 180)).toEqual({ 'c:/art/vase.png': 180 })
    expect(turned(one, 'C:/Art/Vase.PNG', 0)).toEqual({})
  })
})
