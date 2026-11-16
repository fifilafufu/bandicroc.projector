import { describe, expect, it } from 'vitest'
import { LEGACY_PRESETS } from '../shared/blocks'
import { BLOCK_PALETTES, blockColor, blockInk, blockVars, breakShades, colorTag, contrast, HUES, paletteAccent, SHADES, tagOf } from '../shared/colors'

const tags = HUES.flatMap((hue) => SHADES.map((shade) => colorTag(hue, shade)))

describe('palettes', () => {
  it('each has its own version of every colour', () => {
    for (const { mids } of BLOCK_PALETTES) {
      expect(mids).toHaveLength(HUES.length)
      expect(new Set(mids).size).toBe(HUES.length)
    }
    for (const tag of tags) expect(new Set(BLOCK_PALETTES.map((p) => blockColor(tag, p.name))).size).toBe(BLOCK_PALETTES.length)
  })
  it('makes light lighter and dark darker than mid', () => {
    expect(contrast(blockColor('purple-light', 'Classic'), '#000000')).toBeGreaterThan(contrast(blockColor('purple-mid', 'Classic'), '#000000'))
    expect(contrast(blockColor('purple-dark', 'Classic'), '#000000')).toBeLessThan(contrast(blockColor('purple-mid', 'Classic'), '#000000'))
  })
  it('falls back to the first palette for an unknown name', () => {
    expect(blockColor('blue-mid', 'Gone')).toBe(blockColor('blue-mid', 'Classic'))
  })
  it('tags every built-in preset', () => {
    for (const { color } of LEGACY_PRESETS) expect(tagOf(color)).toBe(color)
  })
})

describe('paletteAccent', () => {
  const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const spread = (hex: string) => Math.max(...channels(hex)) - Math.min(...channels(hex))

  it('is neutral with every palette of all colours', () => {
    for (const { name, family } of BLOCK_PALETTES) {
      if (family) continue
      expect(spread(paletteAccent(name).dark.accent), name).toBeLessThan(10)
      expect(spread(paletteAccent(name).light.accent), name).toBeLessThan(10)
    }
  })
  it('stands out from every palette of one family', () => {
    const hue = (hex: string) => {
      const [r, g, b] = channels(hex)
      return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI
    }
    for (const { name, family, mids } of BLOCK_PALETTES) {
      if (!family) continue
      const accent = hue(paletteAccent(name).dark.accent)
      const apart = (mid: string) => Math.abs(((hue(mid) - accent + 540) % 360) - 180)
      expect(Math.min(...mids.map(apart)), name).toBeGreaterThan(60)
    }
  })
  it('reads well on the dark and the light theme', () => {
    for (const { name } of BLOCK_PALETTES) {
      const { dark, light } = paletteAccent(name)
      expect(contrast(dark.accent, '#222327'), name).toBeGreaterThanOrEqual(3)
      expect(contrast(light.accent, '#ffffff'), name).toBeGreaterThanOrEqual(3)
      expect(contrast(dark.accent, dark.ink), name).toBeGreaterThanOrEqual(4.5)
      expect(contrast(light.accent, light.ink), name).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('is neutral for an unknown palette', () => {
    expect(paletteAccent('Gone')).toEqual(paletteAccent('Classic'))
  })
})

describe('tagOf', () => {
  it('keeps a tag', () => {
    expect(tagOf('pink-dark')).toBe('pink-dark')
  })
  it('gives a colour saved before tags the closest tag', () => {
    expect(tagOf('#a97be8')).toBe('purple-mid')
    expect(tagOf('#e3c84f')).toBe('yellow-mid')
    expect(tagOf('#3d7651')).toBe('green-dark')
  })
  it('makes something of a colour it can’t read', () => {
    expect(tagOf('nonsense')).toBe('blue-mid')
  })
})

describe('blockInk', () => {
  it('reads well on every colour, without being pure black or white', () => {
    for (const { name } of BLOCK_PALETTES) {
      for (const tag of tags) {
        const color = blockColor(tag, name)
        const ink = blockInk(color)
        expect(contrast(color, ink), `${name} ${tag}`).toBeGreaterThanOrEqual(4.5)
        expect(['#000000', '#ffffff']).not.toContain(ink)
      }
    }
  })
})

describe('breakShades', () => {
  it('is darker than its block on a light theme and lighter on a dark one, with readable text on every colour', () => {
    for (const { name } of BLOCK_PALETTES) {
      for (const tag of tags) {
        const color = blockColor(tag, name)
        const { light, lightInk, dark, darkInk } = breakShades(color)
        expect(contrast(light, '#000000'), `${name} ${tag}`).toBeLessThan(contrast(color, '#000000'))
        expect(contrast(dark, '#ffffff'), `${name} ${tag}`).toBeLessThan(contrast(color, '#ffffff'))
        expect(contrast(light, lightInk), `${name} ${tag} light`).toBeGreaterThanOrEqual(4.5)
        expect(contrast(dark, darkInk), `${name} ${tag} dark`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('follows the theme through light-dark()', () => {
    const vars = blockVars('#b39ddb')
    const { light, dark } = breakShades('#b39ddb')
    expect(vars['--break-color']).toBe(`light-dark(${light}, ${dark})`)
  })
})
