import { describe, expect, it } from 'vitest'
import { dayKey, dayLabel, lessonsByDay, newLesson } from '../shared/lessons'

describe('dayKey', () => {
  it('uses the local date, also just before midnight', () => {
    expect(dayKey(new Date(2026, 10, 4, 23, 59))).toBe('2026-11-04')
    expect(dayKey(new Date(2026, 0, 9, 0, 1))).toBe('2026-01-09')
  })
})

describe('newLesson', () => {
  it('starts not done, with the title trimmed', () => {
    expect(newLesson('a', '  Maths ', '2026-11-04')).toEqual({ id: 'a', title: 'Maths', date: '2026-11-04', startedAt: null, done: false, doneAt: null })
  })
})

describe('lessonsByDay', () => {
  it('sorts days and keeps several lessons of one day together, in the order added', () => {
    const days = lessonsByDay([newLesson('c', 'C', '2026-11-05'), newLesson('a', 'A', '2026-11-04'), newLesson('b', 'B', '2026-11-04')])
    expect(days.map((d) => d.date)).toEqual(['2026-11-04', '2026-11-05'])
    expect(days[0].lessons.map((l) => l.id)).toEqual(['a', 'b'])
  })
  it('is empty with no lessons', () => {
    expect(lessonsByDay([])).toEqual([])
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
