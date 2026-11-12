import { describe, expect, it } from 'vitest'
import { moonPhase, moonSky } from '../shared/moon'
import { skyBodies, skyBody } from '../shared/zen'

const utc = (y: number, m: number, d: number, h = 0, min = 0) => new Date(Date.UTC(y, m - 1, d, h, min))

describe('moon phase', () => {
  it('is full, new and at its quarters on the dates the almanac gives', () => {
    // Full moon 25 Jan 2024 17:54 UTC, total lunar eclipse 14 Mar 2025 06:55 UTC.
    expect(moonPhase(utc(2024, 1, 25, 17, 54)).lit).toBeGreaterThan(0.99)
    expect(moonPhase(utc(2025, 3, 14, 6, 55)).lit).toBeGreaterThan(0.99)
    // Total solar eclipse 8 Apr 2024 18:21 UTC.
    expect(moonPhase(utc(2024, 4, 8, 18, 21)).lit).toBeLessThan(0.01)
    // First quarter 16 Feb 2024 15:01 UTC, last quarter 3 Mar 2024 15:23 UTC.
    const first = moonPhase(utc(2024, 2, 16, 15, 1))
    expect(first.lit).toBeCloseTo(0.5, 1)
    expect(first.waxing).toBe(true)
    const last = moonPhase(utc(2024, 3, 3, 15, 23))
    expect(last.lit).toBeCloseTo(0.5, 1)
    expect(last.waxing).toBe(false)
  })

  it('matches November 2026: new on the 9th, first quarter on the 17th, full on the 24th', () => {
    expect(moonPhase(utc(2026, 11, 9, 7, 2)).lit).toBeLessThan(0.01)
    expect(moonPhase(utc(2026, 11, 17, 11, 48)).lit).toBeCloseTo(0.5, 1)
    expect(moonPhase(utc(2026, 11, 24, 14, 53)).lit).toBeGreaterThan(0.99)
  })
})

// Summer time is passed as 0, so the tests don't depend on the computer's time zone. Times are local clock times.
describe('moon in the sky', () => {
  // A full moon: 24 Nov 2026 around 15:00 UTC.
  it('rises around sunset and is up all night when full', () => {
    const night = new Date(2026, 10, 24)
    expect(moonSky(night, 15 * 60, 50, 0).up).toBe(false)
    for (const hour of [18, 21, 24 + 0, 3]) {
      const day = hour < 12 ? new Date(2026, 10, 25) : night
      expect(moonSky(day, (hour % 24) * 60, 50, 0).up).toBe(true)
    }
    expect(moonSky(new Date(2026, 10, 25), 11 * 60, 50, 0).up).toBe(false)
  })

  it('is high in the sky around midnight when full, and rising before setting', () => {
    const night = new Date(2026, 10, 24)
    const evening = moonSky(night, 18 * 60, 50, 0)
    const late = moonSky(night, 23 * 60 + 30, 50, 0)
    expect(evening.along).toBeLessThan(late.along)
    expect(late.along).toBeGreaterThan(0.35)
    expect(late.along).toBeLessThan(0.65)
  })

  it('stays out of the night sky around new moon', () => {
    // New moon 9 Nov 2026 around 07:00 UTC: it's up with the sun, down at night.
    const day = new Date(2026, 10, 9)
    for (const hour of [21, 23]) expect(moonSky(day, hour * 60, 50, 0).up).toBe(false)
    expect(moonSky(new Date(2026, 10, 10), 2 * 60, 50, 0).up).toBe(false)
  })

  it('shows a waning moon in the morning', () => {
    // Last quarter 1 Dec 2026: up in the morning sky, waning.
    const morning = moonSky(new Date(2026, 11, 1), 9 * 60, 50, 0)
    expect(morning.up).toBe(true)
    expect(morning.waxing).toBe(false)
  })
})

describe('sun and moon in the scene', () => {
  it('puts a rising moon where the sun is at sunrise, and a setting one where it is at sunset', () => {
    const rising = skyBodies(0, { along: 0, lit: 1, litRight: true }).moon
    const setting = skyBodies(0, { along: 1, lit: 1, litRight: true }).moon
    expect(rising?.x).toBeCloseTo(skyBody(6 * 60).x, 5)
    expect(setting?.x).toBeCloseTo(skyBody(20 * 60).x, 5)
  })

  it('hides the moon when it is down or too thin to see, and the sun at night', () => {
    expect(skyBodies(12 * 60, { along: -0.5, lit: 1, litRight: true }).moon).toBeNull()
    expect(skyBodies(12 * 60, { along: 0.5, lit: 0.01, litRight: true }).moon).toBeNull()
    expect(skyBodies(23 * 60, null).sun).toBeNull()
    const both = skyBodies(12 * 60, { along: 0.3, lit: 0.4, litRight: false })
    expect(both.sun).not.toBeNull()
    expect(both.moon?.litRight).toBe(false)
  })
})
