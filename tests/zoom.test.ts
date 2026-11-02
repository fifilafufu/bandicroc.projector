import { describe, expect, it } from 'vitest'
import { clampView, fitScale, fitView, panBy, zoomAt } from '../src/viewer/zoom'

const big = { width: 4000, height: 3000 }
const small = { width: 400, height: 300 }
const stage = { width: 1200, height: 700 }

describe('fit', () => {
  it('fits a large image inside the stage and centres it', () => {
    const v = fitView(big, stage)
    expect(v.scale).toBeCloseTo(700 / 3000)
    expect(v.y).toBeCloseTo(0)
    expect(v.x).toBeCloseTo((1200 - 4000 * v.scale) / 2)
  })

  it('never enlarges a small image past 100%', () => {
    expect(fitScale(small, stage)).toBe(1)
    expect(fitView(small, stage)).toEqual({ scale: 1, x: 400, y: 200 })
  })
})

describe('zoomAt', () => {
  it('keeps the image point under the mouse in place', () => {
    const start = fitView(big, stage)
    const mouse = [800, 300] as const
    const before = [(mouse[0] - start.x) / start.scale, (mouse[1] - start.y) / start.scale]
    const v = zoomAt(start, 2, mouse[0], mouse[1], big, stage)
    expect(v.scale).toBe(2)
    expect((mouse[0] - v.x) / v.scale).toBeCloseTo(before[0])
    expect((mouse[1] - v.y) / v.scale).toBeCloseTo(before[1])
  })

  it('keeps the point under the mouse while the zoomed image is still narrower than the stage', () => {
    const start = fitView(big, stage)
    const v = zoomAt(start, 0.26, 900, 350, big, stage)
    expect((900 - v.x) / v.scale).toBeCloseTo((900 - start.x) / start.scale)
  })

  it('re-centres a small image when zooming out', () => {
    const zoomed = zoomAt(fitView(small, stage), 2, 1000, 350, small, stage)
    expect(zoomAt(zoomed, 1, 1000, 350, small, stage)).toEqual({ scale: 1, x: 400, y: 200 })
  })

  it('stops at 400% and at the smallest allowed zoom', () => {
    expect(zoomAt(fitView(small, stage), 99, 600, 350, small, stage).scale).toBe(4)
    expect(zoomAt(fitView(small, stage), 0.01, 600, 350, small, stage).scale).toBe(0.25)
    // A very large image may go below 25% so it can still be fitted.
    expect(zoomAt(fitView(big, stage), 0.01, 600, 350, big, stage).scale).toBeCloseTo(700 / 3000)
  })
})

describe('pan', () => {
  it('cannot drag the image away from the stage edges', () => {
    const v = zoomAt(fitView(big, stage), 1, 0, 0, big, stage)
    expect(panBy(v, 10_000, 10_000, big, stage)).toMatchObject({ x: 0, y: 0 })
    expect(panBy(v, -10_000, -10_000, big, stage)).toMatchObject({ x: 1200 - 4000, y: 700 - 3000 })
  })

  it('keeps an image smaller than the stage centred', () => {
    expect(clampView({ scale: 1, x: -50, y: 900 }, small, stage)).toEqual({ scale: 1, x: 400, y: 200 })
  })
})
