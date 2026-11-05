import { describe, expect, it } from 'vitest'
import { dayKey, dayLabel } from '../shared/lessons'

describe('dayKey', () => {
  it('uses the local date, also just before midnight', () => {
    expect(dayKey(new Date(2026, 10, 4, 23, 59))).toBe('2026-11-04')
    expect(dayKey(new Date(2026, 0, 9, 0, 1))).toBe('2026-01-09')
  })
})

describe('dayLabel', () => {
  const today = new Date(2026, 10, 4, 12)
  it('names today and tomorrow', () => {
    expect(dayLabel('2026-11-04', today)).toBe('Today, Wednesday, 4 November 2026')
    expect(dayLabel('2026-11-05', today)).toBe('Tomorrow, Thursday, 5 November 2026')
  })
  it('crosses the end of a month', () => {
    expect(dayLabel('2026-12-01', new Date(2026, 10, 30))).toBe('Tomorrow, Tuesday, 1 December 2026')
  })
  it('shows other days by date only', () => {
    expect(dayLabel('2026-11-03', today)).toBe('Tuesday, 3 November 2026')
  })
})
