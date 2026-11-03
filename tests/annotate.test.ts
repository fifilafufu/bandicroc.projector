import { describe, expect, it } from 'vitest'
import { addMark, markBounds, mergeLineRects, movedBy, removeMark, strokePath, touchesMark, touchesRect, updateMark, type Mark } from '../src/annotate/model'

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

describe('updateMark', () => {
  const text = (id: string): Mark => ({ id, kind: 'text', x: 10, y: 20, text: 'hi', color: '#000', size: 12 })

  it('changes only the given mark, without changing the old object', () => {
    const before = { 1: [text('a'), text('b')] }
    const after = updateMark(before, 1, 'b', { x: 50, text: 'moved' })
    expect(after[1][1]).toMatchObject({ id: 'b', x: 50, y: 20, text: 'moved' })
    expect(after[1][0]).toBe(before[1][0])
    expect(before[1][1]).toMatchObject({ x: 10, text: 'hi' })
  })
  it('keeps the id and kind', () => {
    const after = updateMark({ 0: [text('a')] }, 0, 'a', { id: 'x', kind: 'pen' } as Partial<Mark>)
    expect(after[0][0]).toMatchObject({ id: 'a', kind: 'text' })
  })
  it('leaves the marks alone when the mark is not there', () => {
    const before = { 0: [text('a')] }
    expect(updateMark(before, 0, 'zz', { x: 1 })).toBe(before)
    expect(updateMark(before, 3, 'a', { x: 1 })).toBe(before)
  })
})

describe('removeMark', () => {
  it('removes one mark and drops a page left empty', () => {
    const marks = { 0: [mark('a'), mark('b')], 2: [mark('c')] }
    expect(removeMark(marks, 0, 'a')[0].map((m) => m.id)).toEqual(['b'])
    expect(removeMark(marks, 2, 'c')).toEqual({ 0: marks[0] })
    expect(removeMark(marks, 2, 'nope')).toBe(marks)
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

describe('touchesMark', () => {
  const stroke = (points: number[], width = 2): Mark => ({ id: 's', kind: 'pen', color: '#000', width, points })

  it('touches a stroke anywhere along a segment, not only at its points', () => {
    const line = stroke([0, 0, 100, 0]) as Extract<Mark, { kind: 'pen' }>
    expect(touchesMark(line, 50, 5, 4)).toBe(true) // 5 away, reach 4 + 1
    expect(touchesMark(line, 50, 6, 4)).toBe(false)
    expect(touchesMark(line, 106, 0, 4)).toBe(false) // past the end
  })
  it('counts the stroke width', () => {
    expect(touchesMark(stroke([0, 0, 100, 0], 20) as Extract<Mark, { kind: 'pen' }>, 50, 13, 4)).toBe(true)
  })
  it('touches a single-point dot', () => {
    expect(touchesMark(stroke([10, 10]) as Extract<Mark, { kind: 'pen' }>, 13, 14, 4)).toBe(true)
    expect(touchesMark(stroke([10, 10]) as Extract<Mark, { kind: 'pen' }>, 20, 20, 4)).toBe(false)
  })
  it('touches a text highlight on any of its lines', () => {
    const hl = { id: 'h', kind: 'text-highlight' as const, color: '#ff0', rects: [{ x: 0, y: 0, width: 50, height: 10 }, { x: 0, y: 20, width: 30, height: 10 }] }
    expect(touchesMark(hl, 20, 25, 1)).toBe(true)
    expect(touchesMark(hl, 40, 25, 1)).toBe(false) // second line is shorter
    expect(touchesMark(hl, 20, 15, 1)).toBe(false) // gap between lines
  })
})

describe('touchesRect', () => {
  it('measures to the nearest edge or corner', () => {
    const r = { x: 10, y: 10, width: 20, height: 10 }
    expect(touchesRect(r, 15, 15, 0)).toBe(true)
    expect(touchesRect(r, 5, 15, 5)).toBe(true)
    expect(touchesRect(r, 5, 5, 7.1)).toBe(true) // corner is ~7.07 away
    expect(touchesRect(r, 5, 5, 7)).toBe(false)
  })
})

describe('mergeLineRects', () => {
  const r = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

  it('joins the words of one line into one rectangle', () => {
    expect(mergeLineRects([r(50, 10, 20, 10), r(10, 10, 30, 10), r(40, 11, 8, 9)])).toEqual([r(10, 10, 60, 10)])
  })
  it('keeps separate lines separate, top to bottom', () => {
    expect(mergeLineRects([r(10, 30, 50, 10), r(10, 10, 80, 10)])).toEqual([r(10, 10, 80, 10), r(10, 30, 50, 10)])
  })
  it('folds duplicate and overlapping rectangles together', () => {
    expect(mergeLineRects([r(10, 10, 40, 10), r(10, 10, 40, 10), r(30, 10, 40, 10)])).toEqual([r(10, 10, 60, 10)])
  })
  it('keeps a wide gap (two columns) apart', () => {
    expect(mergeLineRects([r(10, 10, 40, 10), r(200, 10, 40, 10)])).toEqual([r(10, 10, 40, 10), r(200, 10, 40, 10)])
  })
  it('drops empty rectangles', () => {
    expect(mergeLineRects([r(10, 10, 0, 10), r(10, 10, 20, 0)])).toEqual([])
  })
})

describe('movedBy', () => {
  it('moves each kind of mark', () => {
    expect(movedBy({ id: 't', kind: 'text', x: 1, y: 2, text: 'a', color: '#000', size: 10 }, 5, -1)).toEqual({ x: 6, y: 1 })
    expect(movedBy({ id: 'p', kind: 'pen', color: '#000', width: 1, points: [0, 0, 10, 20] }, 5, -1)).toEqual({ points: [5, -1, 15, 19] })
    expect(movedBy({ id: 'h', kind: 'text-highlight', color: '#000', rects: [{ x: 1, y: 2, width: 3, height: 4 }] }, 5, -1)).toEqual({ rects: [{ x: 6, y: 1, width: 3, height: 4 }] })
  })
})

describe('markBounds', () => {
  it('surrounds a stroke, counting its width', () => {
    expect(markBounds({ id: 'p', kind: 'marker', color: '#000', width: 4, points: [10, 20, 30, 5] })).toEqual({ x: 8, y: 3, width: 24, height: 19 })
  })
  it('surrounds all lines of a text highlight', () => {
    const rects = [{ x: 10, y: 0, width: 50, height: 10 }, { x: 0, y: 20, width: 30, height: 10 }]
    expect(markBounds({ id: 'h', kind: 'text-highlight', color: '#000', rects })).toEqual({ x: 0, y: 0, width: 60, height: 30 })
  })
})
