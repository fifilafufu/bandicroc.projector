import { describe, expect, it } from 'vitest'
import { AERO_KEYS, aeroZenColors } from '../shared/aeroZen'
import { contrast } from '../shared/colors'
import { ZEN_SCENES } from '../shared/types'

describe('Aero zen colours', () => {
  it('every colour is there at every minute', () => {
    for (let m = 0; m < 1440; m += 15) {
      const { scene } = aeroZenColors('forest', m)
      for (const key of AERO_KEYS) expect(scene[key]).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('the text on its plate stays at 7:1 or more, for every scene, all day, crisp and balmy', () => {
    for (const nights of ['crisp', 'balmy'] as const) {
      for (const scene of ZEN_SCENES) {
        for (let m = 0; m < 1440; m += 10) {
          const { plate, ink, orb } = aeroZenColors(scene, m, nights)
          expect(contrast(ink, plate)).toBeGreaterThanOrEqual(7)
          expect(contrast(ink, orb)).toBeGreaterThanOrEqual(7)
        }
      }
    }
  })

  it('balmy nights only change the evening and night', () => {
    expect(aeroZenColors('forest', 750, 'balmy')).toEqual(aeroZenColors('forest', 750, 'crisp'))
    expect(aeroZenColors('forest', 0, 'balmy').scene.skyTop).not.toBe(aeroZenColors('forest', 0, 'crisp').scene.skyTop)
  })
})
