import { describe, expect, it } from 'vitest'
import { LEGACY_PRESETS } from '../shared/blocks'
import { BLOCK_PALETTES, blockColor, blockInk, blockShades, blockVars, colorTag, contrast, HUES, paletteAccent, SHADES, tagOf } from '../shared/colors'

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

describe('blockShades', () => {
  const lightness = (hex: string) => contrast(hex, '#000000')
  it('gives every colour a lighter value for its breaks and a deeper one for its edge', () => {
    for (const { name } of BLOCK_PALETTES) {
      for (const tag of tags) {
        const { color, lighter, darker } = blockShades(tag, name)
        expect(color, `${name} ${tag}`).toBe(blockColor(tag, name))
        expect(lightness(lighter), `${name} ${tag} lighter`).toBeGreaterThan(lightness(color))
        expect(lightness(darker), `${name} ${tag} darker`).toBeLessThan(lightness(color))
        expect(contrast(lighter, blockInk(lighter)), `${name} ${tag} break text`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('steps along one ladder: the break of a mid block is the light value, its edge the dark one', () => {
    const mid = blockShades('purple-mid', 'Classic')
    expect(mid.lighter).toBe(blockColor('purple-light', 'Classic'))
    expect(mid.darker).toBe(blockColor('purple-dark', 'Classic'))
    expect(blockShades('purple-dark', 'Classic').lighter).toBe(mid.color)
  })
  it('never greys a deeper value: it keeps the colour strength of the mid, or is as pure as its lightness allows', () => {
    const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const chroma = (hex: string) => Math.max(...rgb(hex)) - Math.min(...rgb(hex))
    for (const { name } of BLOCK_PALETTES) {
      for (const hue of HUES) {
        const mid = blockColor(colorTag(hue, 'mid'), name)
        const dark = blockShades(colorTag(hue, 'dark'), name)
        for (const deep of [dark.color, dark.darker]) expect(chroma(deep) >= chroma(mid) || Math.min(...rgb(deep)) <= 2, `${name} ${hue} ${deep}`).toBe(true)
      }
    }
  })
  it('puts the edge and the breaks in the block’s CSS variables', () => {
    const shades = blockShades('purple-mid', 'Classic')
    const vars = blockVars(shades)
    expect(vars['--block-edge']).toBe(shades.darker)
    expect(vars['--break-color']).toBe(shades.lighter)
  })
})
