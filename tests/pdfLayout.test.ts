import { describe, expect, it } from 'vitest'
import { CSS_UNITS, PAGE_GAP, PAGE_PAD, autoZoom, layoutPages, pageZoom, pageAt, pagesInView } from '../src/viewer/pdfLayout'

const A4 = { width: 595, height: 842 }
const SLIDE = { width: 720, height: 405 }

describe('layoutPages', () => {
  it('stacks pages with padding and gaps', () => {
    const { boxes, width, height } = layoutPages([A4, A4, A4], 1)
    const h = Math.floor(842 * CSS_UNITS)
    expect(boxes.map((b) => b.top)).toEqual([PAGE_PAD, PAGE_PAD + h + PAGE_GAP, PAGE_PAD + 2 * (h + PAGE_GAP)])
    expect(width).toBe(Math.floor(595 * CSS_UNITS) + 2 * PAGE_PAD)
    expect(height).toBe(3 * h + 2 * PAGE_GAP + 2 * PAGE_PAD)
  })

  it('scales with zoom', () => {
    expect(layoutPages([A4], 2).boxes[0].width).toBe(Math.floor(595 * CSS_UNITS * 2))
  })
})

describe('pageAt / pagesInView', () => {
  const { boxes } = layoutPages(Array(100).fill(A4), 1)
  const h = boxes[0].height + PAGE_GAP

  it('finds the page at a position', () => {
    expect(pageAt(boxes, 0)).toBe(0)
    expect(pageAt(boxes, PAGE_PAD + h * 50 + 5)).toBe(50)
    expect(pageAt(boxes, 1e9)).toBe(99)
  })

  it('lists the pages overlapping a range', () => {
    expect(pagesInView(boxes, 0, 800)).toEqual([0, 0])
    expect(pagesInView(boxes, PAGE_PAD + h * 10 - 5, PAGE_PAD + h * 11 + 5)).toEqual([10, 11])
    expect(pagesInView([], 0, 100)).toEqual([0, -1])
  })
})

describe('autoZoom', () => {
  it('fits a portrait page to the width, capped at 125%', () => {
    expect(autoZoom(A4, { width: 600, height: 800 })).toBeCloseTo((600 - 2 * PAGE_PAD) / (595 * CSS_UNITS))
    expect(autoZoom(A4, { width: 3000, height: 800 })).toBe(1.25)
  })

  it('fits a whole landscape slide in the window', () => {
    expect(autoZoom(SLIDE, { width: 1200, height: 500 })).toBeCloseTo((500 - 2 * PAGE_PAD) / (405 * CSS_UNITS))
  })
})

describe('one page at a time', () => {
  const A4 = { width: 595, height: 842 }
  it('fits the whole page in the window, portrait too', () => {
    expect(pageZoom(A4, { width: 1600, height: 800 })).toBeCloseTo((800 - 2 * PAGE_PAD) / (842 * CSS_UNITS))
    expect(pageZoom(A4, { width: 500, height: 2000 })).toBeCloseTo((500 - 2 * PAGE_PAD) / (595 * CSS_UNITS))
  })
  it('puts the pages a whole window apart, so a centred page never shows a neighbour', () => {
    const stage = 800
    const { boxes, height } = layoutPages([A4, A4], pageZoom(A4, { width: 1600, height: stage }), true, stage)
    expect(boxes[0].top).toBe(stage / 2)
    expect(boxes[1].top - (boxes[0].top + boxes[0].height)).toBe(stage)
    // Centred, page 1 ends above the window's bottom edge and page 2 starts below it.
    const scrollTop = boxes[0].top + boxes[0].height / 2 - stage / 2
    expect(boxes[1].top).toBeGreaterThan(scrollTop + stage)
    expect(height).toBe(boxes[1].top + boxes[1].height + stage / 2)
  })
})
