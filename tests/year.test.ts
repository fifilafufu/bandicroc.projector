import { describe, expect, it } from 'vitest'
import { periodDates, timeSpent } from '../shared/timeSpent'
import type { BlockPreset, ClassRecord, Goal, TimeBlock } from '../shared/types'
import { monthDates, stepMonth, yearDashes, yearMonths, yearOverview } from '../shared/year'

const local = (date: string, h: number, m = 0) => {
  const [y, mo, d] = date.split('-').map(Number)
  return new Date(y, mo - 1, d, h, m).toISOString()
}
const maths: TimeBlock = { id: 'm', title: 'Maths', emoji: '📐', color: 'blue-mid', weekday: 0, start: 600, end: 690, countsAsLesson: true, schedule: { kind: 'weekdays', weekdays: [0, 2] } }
const work: TimeBlock = { id: 'w', title: 'Work', emoji: '', color: 'green-mid', weekday: 0, start: 480, end: 960, countsAsLesson: false, schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4] } }
const meal: TimeBlock = { id: 'e', title: 'Meal', emoji: '🍎', color: 'red-mid', weekday: 0, start: 720, end: 750, asBreak: true, schedule: { kind: 'weekdays', weekdays: [0] } }
const presets: BlockPreset[] = []

describe('months', () => {
  it('steps across years and lists every date of a month', () => {
    expect(stepMonth('2026-11', 2)).toBe('2027-01')
    expect(stepMonth('2026-01', -1)).toBe('2025-12')
    expect(yearMonths('2026-11')).toHaveLength(12)
    expect(yearMonths('2026-11').at(-1)).toBe('2027-10')
    const feb = monthDates('2028-02')
    expect([feb[0], feb.at(-1), feb.length]).toEqual(['2028-02-01', '2028-02-29', 29])
  })
})

describe('year dashes', () => {
  const dates = monthDates('2026-11')
  it('gives each day its blocks in time order, done ones marked, breaks inside a block left out', () => {
    const records: ClassRecord[] = [{ blockId: 'm', date: '2026-11-16', startedAt: local('2026-11-16', 10), doneAt: local('2026-11-16', 11) }]
    const days = yearDashes([maths, work, meal], records, [], presets, dates, null)
    expect(days.get('2026-11-16')!.map((d) => [d.title, d.done, d.tickable])).toEqual([
      ['Work', false, false],
      ['Maths', true, true]
    ])
    expect(days.get('2026-11-17')!.map((d) => d.title)).toEqual(['Work'])
    expect(days.get('2026-11-21')).toBeUndefined()
  })
  it('leaves out cancelled blocks and days before the calendar starts', () => {
    const records: ClassRecord[] = [{ blockId: 'w', date: '2026-11-17', cancelled: true }]
    const days = yearDashes([work], records, [], presets, dates, '2026-11-10')
    expect(days.get('2026-11-09')).toBeUndefined()
    expect(days.get('2026-11-17')).toBeUndefined()
    expect(days.get('2026-11-18')).toHaveLength(1)
  })
})

describe('year overview', () => {
  const dates = yearMonths('2026-11').flatMap(monthDates)
  const goals: Goal[] = [
    { id: 'a', title: 'Exam', date: '2026-12-10', highPriority: true },
    { id: 'b', title: 'Old', date: '2026-11-02', highPriority: false },
    { id: 'c', title: 'Too far', date: '2027-12-01', highPriority: false }
  ]
  it('matches Time per block month by month', () => {
    const records: ClassRecord[] = [{ blockId: 'm', date: '2026-11-16', startedAt: local('2026-11-16', 10, 5), doneAt: local('2026-11-16', 11) }]
    const view = yearOverview([maths, work], records, [], presets, goals, dates, null, '2026-11-24')
    const months = yearMonths('2026-11').map((m) => timeSpent([maths, work], records, [], presets, monthDates(m)).reduce((s, r) => s + r.planned, 0))
    expect(view.planned).toBe(months.reduce((a, b) => a + b, 0))
    expect(view.busiestMonth!.minutes).toBe(Math.max(...months))
    expect(view.done).toBe(timeSpent([maths], records, [], presets, periodDates('month', '2026-11-01'))[0].actual)
    expect(view.mostDone).toEqual({ title: 'Maths', emoji: '📐', done: 1 })
    expect(view.busiestWeekday!.weekday).toBe(0)
    expect(view.keyDates).toBe(2)
    expect(view.nextKeyDate!.title).toBe('Exam')
  })
  it('has nothing to say about an empty year', () => {
    const view = yearOverview([], [], [], presets, [], dates, null, '2026-11-24')
    expect(view).toMatchObject({ busiestMonth: null, busiestWeekday: null, mostDone: null, planned: 0, done: 0, keyDates: 0, nextKeyDate: null })
  })
})
