import { describe, expect, it } from 'vitest'
import { layoutDay, withSides } from '../shared/blocks'
import type { TimeBlock } from '../shared/types'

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

  it('dropping blocks in a new order keeps it for every part of a split block', () => {
    const block = (id: string, series?: string): TimeBlock => ({ id, title: id, emoji: '', color: 'red', weekday: 0, start: 0, end: 30, ...(series && { series }) })
    const blocks = [block('art'), block('art2', 'art'), block('meal'), block('other')]
    const sided = withSides(blocks, [blocks[2], blocks[0]])
    expect(sided.map((b) => b.order)).toEqual([1, 1, 0, undefined])
    const lanes = layoutDay([{ ...art, order: 1 }, { ...meal, order: 0 }])
    expect(lanes.get('meal')!.lane).toBe(0)
  })
})
