import { describe, expect, it } from 'vitest'
import { layoutDay, sidesAfterDrop, withSides } from '../shared/blocks'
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

describe('a side drop in a crowded day', () => {
  // Two blocks side by side, a third starting before they end, and two short ones that only touch the third.
  const day = [
    { id: 'polish', start: 960, end: 1125 },
    { id: 'art', start: 960, end: 1125 },
    { id: 'artClass', start: 1110, end: 1290, order: 1 },
    { id: 'meal', start: 1125, end: 1155, order: 0 },
    { id: 'german', start: 1245, end: 1305 }
  ]
  const after = (id: string, target: number) => {
    const order = sidesAfterDrop(day, id, target)!
    return layoutDay(day.map((b) => ({ ...b, order: order.indexOf(b.id) })))
  }

  it('starts with the short blocks on the left and the third block on the right', () => {
    const lanes = layoutDay(day)
    expect(lanes.get('german')).toEqual({ lane: 0, lanes: 3, span: 2 })
    expect(lanes.get('artClass')!.lane).toBe(2)
  })

  it('brings each of the three to every side', () => {
    for (const id of ['polish', 'art', 'artClass']) {
      const from = layoutDay(day).get(id)!.lane
      for (const target of [0, 1, 2]) if (target !== from) expect(after(id, target).get(id)!.lane, `${id} to ${target}`).toBe(target)
    }
  })

  it('moves a short block to the right by putting its taller neighbour on the left', () => {
    const lanes = after('german', 2)
    expect(lanes.get('german')!.lane).toBeGreaterThan(lanes.get('artClass')!.lane)
    expect(lanes.get('german')!.lanes).toBe(3)
  })

  it('and back to the left again', () => {
    const order = sidesAfterDrop(day, 'german', 2)!
    const moved = day.map((b) => ({ ...b, order: order.indexOf(b.id) }))
    const from = layoutDay(moved).get('german')!.lane
    const back = sidesAfterDrop(moved, 'german', 0)!
    const lanes = layoutDay(moved.map((b) => ({ ...b, order: back.indexOf(b.id) })))
    expect(from).toBeGreaterThan(0)
    expect(lanes.get('german')!.lane).toBe(0)
  })

  it('leaves a goal where it is and says when nothing would change', () => {
    expect(sidesAfterDrop(day, 'german', 0)).toBeNull()
    const order = sidesAfterDrop([...day, { id: 'goal', start: 1000, end: 1030, fixed: true }], 'polish', 1)!
    expect(order).not.toContain('goal')
  })
})
