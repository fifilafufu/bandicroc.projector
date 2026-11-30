import { describe, expect, it } from 'vitest'
import { applyThemePalette, BLOCK_PALETTES, blockColor, blockInk, contrast, goalColor, HUES, SHADES, paletteAccent, THEME_FAMILY, THEME_PALETTE, themeFamilyMids, themeMids } from '../shared/colors'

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
  it('makes a blue family from a grey accent', () => {
    expect(themeMids('#c9cad0')).toEqual(themeMids('#5f9fe8'))
  })
  it('gives the colourful one a goal colour of its own, leaving the app accent alone', () => {
    applyThemePalette({ accent: '#f4bccc', text: '#2e2329', bg: '#fdf5f8' })
    expect(BLOCK_PALETTES.find((p) => p.name === THEME_PALETTE)?.family).toBeFalsy()
    expect(goalColor(THEME_PALETTE)).not.toBe(blockColor('red-mid', THEME_PALETTE))
    expect(paletteAccent(THEME_PALETTE)).toEqual(paletteAccent('Classic'))
  })
  it('makes a family that stays near the accent hue and leans toward the theme', () => {
    applyThemePalette({ accent: '#b97d1e', text: '#262816', bg: '#f4f1e2' })
    expect(BLOCK_PALETTES.find((p) => p.name === THEME_FAMILY)?.family).toBe(true)
    expect(goalColor(THEME_FAMILY)).toBe(paletteAccent(THEME_FAMILY).dark.accent)
    const mids = themeFamilyMids('#b97d1e', '#262816', '#f4f1e2')
    expect(new Set(mids).size).toBe(8)
    expect(mids).toContain('#b97d1e')
    // No red and no lime: every hue stays within about 20 degrees of the amber.
    const hue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
      return ((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI + 360) % 360
    }
    for (const mid of mids) expect(Math.abs(hue(mid) - hue('#b97d1e')), mid).toBeLessThan(22)
  })
  it('makes a family of greys from a grey theme, told apart by lightness, every shade readable', () => {
    const mids = themeFamilyMids('#454545', '#221310', '#ffffff')
    expect(new Set(mids).size).toBe(8)
    const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    // Grey: the three channels stay within a few steps of each other (no blue).
    for (const mid of mids) {
      const [r, g, b] = channels(mid)
      expect(Math.max(r, g, b) - Math.min(r, g, b), mid).toBeLessThan(10)
    }
    // Far enough apart to tell blocks apart.
    const lightness = mids.map((m) => channels(m)[0]).sort((x, y) => x - y)
    for (let i = 1; i < lightness.length; i++) expect(lightness[i] - lightness[i - 1]).toBeGreaterThanOrEqual(8)
    applyThemePalette({ accent: '#454545', text: '#221310', bg: '#ffffff' })
    for (const hue of HUES) for (const shade of SHADES) {
      const color = blockColor(`${hue}-${shade}`, THEME_FAMILY)
      expect(contrast(color, blockInk(color)), `${hue}-${shade}`).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('follows the theme it is given', () => {
    applyThemePalette({ accent: '#7fa7ff', text: '#e7eaf3', bg: '#0e1320' })
    const blue = blockColor('blue-mid', THEME_FAMILY)
    applyThemePalette({ accent: '#f4bccc', text: '#2e2329', bg: '#fdf5f8' })
    expect(blockColor('blue-mid', THEME_FAMILY)).not.toBe(blue)
  })
})
