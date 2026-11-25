import { afterEach, describe, expect, it } from 'vitest'
import { applyInkPanel, blockInk, blockVars, contrast } from '../shared/colors'

afterEach(() => applyInkPanel(null))

describe('block text', () => {
  it('is a dark tint wherever dark reads, so blocks look alike', () => {
    for (const color of ['#f3b5c6', '#c95e4a', '#e76e7f', '#6fbf73']) {
      const ink = blockInk(color)
      expect(contrast(ink, '#000000'), color).toBeLessThan(contrast(ink, '#ffffff'))
      expect(contrast(color, ink), color).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('is light only where dark text cannot be read', () => {
    expect(contrast(blockInk('#3a1030'), '#ffffff')).toBeLessThan(contrast(blockInk('#3a1030'), '#000000'))
  })
  it('is the panel colour on every block with the setting on', () => {
    applyInkPanel('#ffffff')
    expect(blockVars('#f3b5c6')['--block-ink']).toBe('#ffffff')
    expect(blockVars('#f3b5c6')['--break-ink']).toBe('#ffffff')
    applyInkPanel(null)
    expect(blockVars('#f3b5c6')['--block-ink']).toBe(blockInk('#f3b5c6'))
  })
})
