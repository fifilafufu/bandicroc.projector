import { describe, expect, it } from 'vitest'
import { dayKey } from '../shared/lessons'
import { addWeeks, hourLabel, hourMarks, weekdayOf, weekDays, weekLabel, weekTitle } from '../shared/week'

describe('weekDays', () => {
  it('starts on the Monday of the week', () => {
    const days = weekDays(new Date(2026, 10, 4)).map(dayKey)
    expect(days[0]).toBe('2026-11-02')
    expect(days[6]).toBe('2026-11-08')
  })
  it('keeps a Sunday in the week that ended with it', () => {
    expect(dayKey(weekDays(new Date(2026, 10, 8))[0])).toBe('2026-11-02')
  })
  it('keeps a Monday as the first day', () => {
    expect(dayKey(weekDays(new Date(2026, 10, 2))[0])).toBe('2026-11-02')
  })
  it('gives seven different days across the clock change', () => {
    expect(new Set(weekDays(new Date(2026, 9, 25)).map(dayKey)).size).toBe(7)
  })
})

describe('addWeeks', () => {
  it('goes forwards and back, across a month', () => {
    expect(dayKey(addWeeks(new Date(2026, 10, 30), 1))).toBe('2026-12-07')
    expect(dayKey(addWeeks(new Date(2026, 10, 4), -1))).toBe('2026-10-28')
  })
})

describe('weekdayOf', () => {
  it('counts from Monday', () => {
    expect(weekdayOf('2026-11-02')).toBe(0)
    expect(weekdayOf('2026-11-08')).toBe(6)
  })
})

describe('weekTitle', () => {
  it('names the nearest weeks', () => {
    expect(weekTitle(0)).toBe('This week')
    expect(weekTitle(1)).toBe('Next week')
    expect(weekTitle(-1)).toBe('Last week')
  })
  it('counts the others', () => {
    expect(weekTitle(3)).toBe('In 3 weeks')
    expect(weekTitle(-2)).toBe('2 weeks ago')
  })
})

describe('weekLabel', () => {
  it('names the month once inside a month', () => {
    expect(weekLabel(weekDays(new Date(2026, 10, 4)))).toBe('2 – 8 November 2026')
  })
  it('names both months across a month', () => {
    expect(weekLabel(weekDays(new Date(2026, 10, 30)))).toBe('30 November – 6 December 2026')
  })
  it('names both years across a year', () => {
    expect(weekLabel(weekDays(new Date(2026, 11, 30)))).toBe('28 December 2026 – 3 January 2027')
  })
})

describe('hourMarks', () => {
  it('includes both ends of the range', () => {
    expect(hourMarks(10, 13)).toEqual([10, 11, 12, 13])
  })
})

describe('hourLabel', () => {
  it('pads single digits', () => {
    expect(hourLabel(8)).toBe('08:00')
    expect(hourLabel(22)).toBe('22:00')
  })
})
