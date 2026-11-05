import { describe, expect, it } from 'vitest'
import { BUILT_IN_PRESETS } from '../shared/blocks'
import { BLOCK_PALETTES, blockColor, blockInk, colorTag, contrast, HUES, SHADES, tagOf } from '../shared/colors'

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
    for (const { color } of BUILT_IN_PRESETS) expect(tagOf(color)).toBe(color)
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
