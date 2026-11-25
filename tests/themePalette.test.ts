import { describe, expect, it } from 'vitest'
import { applyThemePalette, BLOCK_PALETTES, blockColor, goalColor, paletteAccent, THEME_PALETTE, themeMids } from '../shared/colors'

const hsl = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const s = max === min ? 0 : l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min)
  return { s, l }
}

describe('My theme palette', () => {
  it('gives eight different colours close to the accent, never washed out', () => {
    for (const accent of ['#f4bccc', '#7fa7ff', '#3d7651', '#ff0000', '#1a0f40', '#b97d1e']) {
      const mids = themeMids(accent)
      expect(new Set(mids).size, accent).toBe(8)
      for (const mid of mids) {
        const { s, l } = hsl(mid)
        expect(s, `${accent} ${mid}`).toBeGreaterThan(0.35)
        expect(l, `${accent} ${mid}`).toBeGreaterThan(0.3)
        expect(l, `${accent} ${mid}`).toBeLessThan(0.82)
      }
    }
  })
  it("has the theme's own colour in it", () => {
    expect(themeMids('#ec8da8')).toContain('#ec8da8')
  })
  it('gives goals the opposite of the accent, and leaves the app accent alone', () => {
    applyThemePalette('#f4bccc')
    expect(goalColor(THEME_PALETTE)).not.toBe(blockColor('red-mid', THEME_PALETTE))
    expect(paletteAccent(THEME_PALETTE)).toEqual(paletteAccent('Classic'))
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
