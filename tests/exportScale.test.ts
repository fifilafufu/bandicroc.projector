import { describe, expect, it } from 'vitest'
import { exportScale } from '../src/annotate/exportScale'

describe('exportScale', () => {
  it('exports a small image bigger, so its long side is at least 2000 px', () => {
    expect(exportScale(128, 128)).toBe(16)
    expect(exportScale(800, 600)).toBe(3)
    expect(exportScale(600, 1000)).toBe(2)
  })
  it('keeps a big image at its own size', () => {
    expect(exportScale(2000, 1500)).toBe(1)
    expect(exportScale(4000, 3000)).toBe(1)
  })
  it('never goes past 16 times', () => {
    expect(exportScale(10, 10)).toBe(16)
  })
})
