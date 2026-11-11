import { describe, expect, it } from 'vitest'
import { cleanLatitude, REF_SUNRISE, REF_SUNSET, sceneMinute, sunTimes } from '../shared/sun'

// Summer time is passed as 0, so the tests don't depend on the computer's time zone.
const day = (month: number, date: number) => new Date(2026, month - 1, date, 12)
const length = ({ sunrise, sunset }: { sunrise: number; sunset: number }) => sunset - sunrise

describe('sun times', () => {
  it('gives about 8 hours of daylight in December and 16 in June at 50°N', () => {
    expect(length(sunTimes(day(12, 21), 50, 0))).toBeGreaterThan(475)
    expect(length(sunTimes(day(12, 21), 50, 0))).toBeLessThan(500)
    expect(length(sunTimes(day(6, 21), 50, 0))).toBeGreaterThan(970)
    expect(length(sunTimes(day(6, 21), 50, 0))).toBeLessThan(1000)
  })

  it('sets around 16:00 in December at 50°N (standard time)', () => {
    const { sunset } = sunTimes(day(12, 21), 50, 0)
    expect(sunset).toBeGreaterThan(15 * 60 + 45)
    expect(sunset).toBeLessThan(16 * 60 + 15)
  })

  it('has shorter winter days further north, and about 12 hours at the equator', () => {
    expect(length(sunTimes(day(12, 21), 60, 0))).toBeLessThan(length(sunTimes(day(12, 21), 41, 0)))
    expect(Math.abs(length(sunTimes(day(3, 20), 0, 0)) - 727)).toBeLessThan(15)
  })

  it('keeps a latitude it can use', () => {
    expect(cleanLatitude(50)).toBe(50)
    expect(cleanLatitude(80)).toBe(66)
    expect(cleanLatitude('x')).toBe(50)
  })
})

describe('sun clock', () => {
  const sun = sunTimes(day(12, 21), 50, 0)

  it('puts the real sunrise and sunset on the reference ones', () => {
    expect(sceneMinute(sun.sunrise, sun)).toBeCloseTo(REF_SUNRISE)
    expect(sceneMinute(sun.sunset, sun)).toBeCloseTo(REF_SUNSET)
  })

  it('moves on without jumps all day, also past midnight', () => {
    for (let m = 0; m < 1440; m++) {
      const step = (sceneMinute((m + 1) % 1440, sun) - sceneMinute(m, sun) + 1440) % 1440
      expect(step, `at ${m}`).toBeGreaterThan(0)
      expect(step, `at ${m}`).toBeLessThan(2)
    }
  })

  it('makes a winter evening last longer than a summer one', () => {
    const summer = sunTimes(day(6, 21), 50, 0)
    const blueHour = (s: typeof sun) => (45 * (1440 - length(s))) / (1440 - (REF_SUNSET - REF_SUNRISE))
    expect(blueHour(sun)).toBeGreaterThan(blueHour(summer))
  })
})
