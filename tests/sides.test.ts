import { describe, expect, it } from 'vitest'
import { layoutDay, swappedOrder } from '../shared/blocks'

describe('which side a block sits on', () => {
  const art = { id: 'art', start: 1110, end: 1290 }
  const meal = { id: 'meal', start: 1125, end: 1155 }

  it('the earlier block goes left when neither has a side set', () => {
    const lanes = layoutDay([art, meal])
    expect(lanes.get('art')).toEqual({ lane: 0, lanes: 2 })
    expect(lanes.get('meal')).toEqual({ lane: 1, lanes: 2 })
  })

  it('a lower order goes left, whatever the time', () => {
    const lanes = layoutDay([art, { ...meal, order: -1 }])
    expect(lanes.get('meal')!.lane).toBe(0)
    expect(lanes.get('art')!.lane).toBe(1)
  })

  it('swapping moves the leftmost block right, and any other block all the way left', () => {
    expect(swappedOrder(undefined, [undefined], true)).toBe(1)
    expect(swappedOrder(undefined, [undefined, -2], false)).toBe(-3)
    const swapped = layoutDay([{ ...art, order: swappedOrder(undefined, [undefined], true) }, meal])
    expect(swapped.get('meal')!.lane).toBe(0)
    expect(swapped.get('art')!.lane).toBe(1)
  })
})
