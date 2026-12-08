import { describe, expect, it } from 'vitest'
import { actualMinutes, minutesText, periodDates, stepPeriod, timeSpent } from '../shared/timeSpent'
import type { BlockPreset, ClassRecord, TimeBlock } from '../shared/types'

const local = (date: string, h: number, m = 0) => {
  const [y, mo, d] = date.split('-').map(Number)
  return new Date(y, mo - 1, d, h, m).toISOString()
}
const maths: TimeBlock = { id: 'm', title: 'Maths', emoji: '📐', color: 'blue-mid', weekday: 0, start: 600, end: 690, countsAsLesson: true, schedule: { kind: 'weekdays', weekdays: [0, 2] } }
const work: TimeBlock = { id: 'w', title: 'Work', emoji: '', color: 'green-mid', weekday: 0, start: 480, end: 960, countsAsLesson: false, breaks: [{ title: 'Lunch', start: 240, minutes: 30 }], schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4] } }
const presets: BlockPreset[] = []

describe('periods', () => {
  it('gives the day, the week from Monday and the whole month', () => {
    expect(periodDates('day', '2026-11-20')).toEqual(['2026-11-20'])
    expect(periodDates('week', '2026-11-20')).toEqual(['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22'])
    const month = periodDates('month', '2026-02-14')
    expect([month[0], month.at(-1), month.length]).toEqual(['2026-02-01', '2026-02-28', 28])
  })
  it('steps by a day, a week or a month', () => {
    expect(stepPeriod('day', '2026-11-30', 1)).toBe('2026-12-01')
    expect(stepPeriod('week', '2026-11-20', -1)).toBe('2026-11-13')
    expect(stepPeriod('month', '2026-12-20', 1)).toBe('2027-01-01')
  })
})

describe('time spent', () => {
  it('plans every block without its breaks and leaves cancelled ones out', () => {
    const records: ClassRecord[] = [{ blockId: 'w', date: '2026-11-17', cancelled: true }]
    const rows = timeSpent([maths, work], records, [], presets, periodDates('week', '2026-11-16'))
    expect(rows.map((r) => [r.title, r.planned])).toEqual([
      ['Work', 4 * 450],
      ['Maths', 2 * 90]
    ])
  })

  it('counts actual time only for blocks ticked done, from started to done', () => {
    const records: ClassRecord[] = [
      { blockId: 'm', date: '2026-11-16', startedAt: local('2026-11-16', 10, 5), doneAt: local('2026-11-16', 11, 0) },
      { blockId: 'm', date: '2026-11-18', startedAt: local('2026-11-18', 10, 0) }
    ]
    const [row] = timeSpent([maths], records, [], presets, periodDates('week', '2026-11-16'))
    expect(row).toMatchObject({ tickable: true, count: 2, done: 1, started: 1, actual: 55 })
  })

  it('uses the planned start when started and done were ticked together', () => {
    const tick = local('2026-11-16', 11, 20)
    expect(actualMinutes({ block: maths, shownOn: '2026-11-16', start: 600, end: 690, startedAt: tick, doneAt: tick })).toBe(80)
  })

  it('never counts a quick tick past the planned end, even ticked the next day', () => {
    const tick = local('2026-11-17', 8, 42)
    expect(actualMinutes({ block: maths, shownOn: '2026-11-16', start: 600, end: 690, startedAt: tick, doneAt: tick })).toBe(90)
  })

  it('leaves breaks out of actual time', () => {
    expect(actualMinutes({ block: work, shownOn: '2026-11-16', start: 480, end: 960, startedAt: local('2026-11-16', 8), doneAt: local('2026-11-16', 16) })).toBe(450)
  })

  it('writes minutes as hours and minutes', () => {
    expect([minutesText(45), minutesText(125), minutesText(0)]).toEqual(['45 min', '2 h 05 min', '0 min'])
  })
})
