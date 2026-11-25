import { describe, expect, it } from 'vitest'
import { applyThemePalette, BLOCK_PALETTES, blockColor, THEME_PALETTE, themeMids } from '../shared/colors'

const hsl = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min)
  return { s, l }
}

describe('My theme palette', () => {
  it('gives eight different strong colours, whatever the accent', () => {
    for (const accent of ['#f4bccc', '#7fa7ff', '#3d7651', '#ff0000', '#1a0f40']) {
      const mids = themeMids(accent)
      expect(new Set(mids).size, accent).toBe(8)
      for (const mid of mids) {
        const { s, l } = hsl(mid)
        expect(s, `${accent} ${mid}`).toBeGreaterThan(0.45)
        expect(l, `${accent} ${mid}`).toBeGreaterThan(0.48)
        expect(l, `${accent} ${mid}`).toBeLessThan(0.68)
      }
    }
  })
  it("puts the theme's own hue in the place of its nearest hue", () => {
    // Sage's accent is a green: the green of the set is that green, made strong.
    expect(themeMids('#3d7651')[3]).toBe('#47c272')
  })
  it("is Classic's set for a grey accent", () => {
    expect(themeMids('#c9cad0')).toEqual(BLOCK_PALETTES[0].mids)
  })
  it('follows the theme it is given', () => {
    applyThemePalette('#7fa7ff')
    const blue = blockColor('blue-mid', THEME_PALETTE)
    applyThemePalette('#f4bccc')
    expect(blockColor('blue-mid', THEME_PALETTE)).not.toBe(blue)
  })
})
