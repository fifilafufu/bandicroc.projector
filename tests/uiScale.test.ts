import { describe, expect, it } from 'vitest'
import { clampUiScale, DEFAULT_SETTINGS, UI_SCALES } from '../shared/types'

describe('interface size', () => {
  it('starts at 100%, which is one of the choices', () => {
    expect(DEFAULT_SETTINGS.uiScale).toBe(1)
    expect(UI_SCALES).toContain(1)
  })

  it('offers 80% to 150%, including 125%', () => {
    expect(UI_SCALES[0]).toBe(0.8)
    expect(UI_SCALES[UI_SCALES.length - 1]).toBe(1.5)
    expect(UI_SCALES).toContain(1.25)
  })

  it('keeps a size inside the range as it is', () => {
    for (const scale of UI_SCALES) expect(clampUiScale(scale)).toBe(scale)
  })

  it('pulls a size outside the range back to its nearest end', () => {
    expect(clampUiScale(0.1)).toBe(0.8)
    expect(clampUiScale(9)).toBe(1.5)
  })

  it('uses 100% when the settings file holds something else', () => {
    for (const bad of [undefined, null, 'big', NaN, Infinity]) expect(clampUiScale(bad)).toBe(1)
  })
})
