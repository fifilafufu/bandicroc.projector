import { describe, expect, it } from 'vitest'
import { BLOCK_PALETTES, BUILT_IN_PRESETS, clamp, firstCharacter, layoutDay, parseTime, snapMinutes, timeLabel } from '../shared/blocks'

describe('presets', () => {
  it('has the 13 presets, each with its own id', () => {
    expect(BUILT_IN_PRESETS).toHaveLength(13)
    expect(new Set(BUILT_IN_PRESETS.map((p) => p.id)).size).toBe(13)
  })
})

describe('palettes', () => {
  it('each has at least 6 different colours', () => {
    for (const { colors } of BLOCK_PALETTES) {
      expect(colors.length).toBeGreaterThanOrEqual(6)
      expect(new Set(colors).size).toBe(colors.length)
    }
  })
  it('still has the colour of every built-in preset', () => {
    const all = BLOCK_PALETTES.flatMap((p) => p.colors)
    for (const { color } of BUILT_IN_PRESETS) expect(all).toContain(color)
  })
})

describe('snapMinutes', () => {
  it('goes to the nearest quarter of an hour', () => {
    expect(snapMinutes(607)).toBe(600)
    expect(snapMinutes(608)).toBe(615)
  })
})

describe('clamp', () => {
  it('keeps a value inside its limits', () => {
    expect(clamp(5, 10, 20)).toBe(10)
    expect(clamp(25, 10, 20)).toBe(20)
  })
  it('uses the lower limit when the limits cross', () => {
    expect(clamp(15, 10, 5)).toBe(10)
  })
})

describe('times', () => {
  it('writes minutes as a time', () => {
    expect(timeLabel(545)).toBe('09:05')
    expect(timeLabel(1440)).toBe('24:00')
  })
  it('reads a time', () => {
    expect(parseTime('09:05')).toBe(545)
    expect(parseTime('')).toBeNull()
  })
})

describe('firstCharacter', () => {
  it('keeps an emoji whole', () => {
    expect(firstCharacter('🏛️ and more')).toBe('🏛️')
  })
  it('is empty for nothing', () => {
    expect(firstCharacter('  ')).toBe('')
  })
})

describe('layoutDay', () => {
  const block = (id: string, start: number, end: number) => ({ id, start, end })
  it('gives a lone block the whole width', () => {
    expect(layoutDay([block('a', 600, 660)]).get('a')).toEqual({ lane: 0, lanes: 1 })
  })
  it('puts overlapping blocks side by side', () => {
    const lanes = layoutDay([block('a', 600, 720), block('b', 660, 780)])
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 2 })
    expect(lanes.get('b')).toEqual({ lane: 1, lanes: 2 })
  })
  it('does not count blocks that only touch as overlapping', () => {
    const lanes = layoutDay([block('a', 600, 660), block('b', 660, 720)])
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 1 })
    expect(lanes.get('b')).toEqual({ lane: 0, lanes: 1 })
  })
  it('reuses a lane once it is free', () => {
    const lanes = layoutDay([block('a', 600, 780), block('b', 600, 660), block('c', 660, 720)])
    expect(lanes.get('c')?.lanes).toBe(2)
    expect(lanes.get('b')?.lane).toBe(lanes.get('c')?.lane)
  })
})
