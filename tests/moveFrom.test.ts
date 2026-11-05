import { describe, expect, it } from 'vitest'
import { changeClass, classDates, classesInWeek, moveFrom, sameSeries } from '../shared/classes'
import type { ClassRecord, TimeBlock } from '../shared/types'

// Monday 2 November 2026, and the weeks around it.
const LAST_WEEK = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01']
const THIS_WEEK = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
const NEXT_WEEK = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']
const WEEKEND = [5, 6]

const look = { title: 'Meal', emoji: '', color: 'blue-mid', start: 600, end: 660 }
const threeDays: TimeBlock = { ...look, id: 'b', weekday: 0, schedule: { kind: 'weekdays', weekdays: [0, 1, 2] } }
const plain: TimeBlock = { ...look, id: 'p', weekday: 0 }

let ids = 0
const newId = () => `new${++ids}`
const shown = (blocks: TimeBlock[], records: ClassRecord[], week: string[]) =>
  classesInWeek(blocks, records, [], week)
    .map((c) => `${c.shownOn} ${c.start}`)
    .sort()

describe('moveFrom, one weekday', () => {
  const later = { days: 1, start: 600, end: 660 }
  const { blocks, records } = moveFrom(threeDays, [], [], '2026-11-04', later, [2], newId)

  it('leaves earlier weeks as they were', () => {
    expect(shown(blocks, records, LAST_WEEK)).toEqual(['2026-10-26 600', '2026-10-27 600', '2026-10-28 600'])
  })
  it('moves that weekday this week, and the classes before it stay', () => {
    expect(shown(blocks, records, THIS_WEEK)).toEqual(['2026-11-02 600', '2026-11-03 600', '2026-11-05 600'])
  })
  it('moves only that weekday in the next weeks', () => {
    expect(shown(blocks, records, NEXT_WEEK)).toEqual(['2026-11-09 600', '2026-11-10 600', '2026-11-12 600'])
  })
  it('can go to an earlier day', () => {
    const earlier = moveFrom(threeDays, [], [], '2026-11-04', { days: -2, start: 600, end: 660 }, [2], newId)
    expect(shown(earlier.blocks, [], THIS_WEEK)).toEqual(['2026-11-02 600', '2026-11-02 600', '2026-11-03 600'])
  })
  it('changes the time of that weekday only', () => {
    const moved = moveFrom(threeDays, [], [], '2026-11-04', { days: 0, start: 720, end: 780 }, [2], newId)
    expect(shown(moved.blocks, [], NEXT_WEEK)).toEqual(['2026-11-09 600', '2026-11-10 600', '2026-11-11 720'])
  })
  it('works on a plain weekly block', () => {
    const moved = moveFrom(plain, [], [], '2026-11-02', later, [0], newId)
    expect(shown(moved.blocks, [], LAST_WEEK)).toEqual(['2026-10-26 600'])
    expect(shown(moved.blocks, [], NEXT_WEEK)).toEqual(['2026-11-10 600'])
  })
})

describe('moveFrom, all days', () => {
  const later = { days: 1, start: 660, end: 720 }
  // Today is Wednesday: Monday and Tuesday already happened.
  const { blocks, records } = moveFrom(threeDays, [], [], '2026-11-04', later, undefined, newId)

  it('leaves what already happened', () => {
    expect(shown(blocks, records, LAST_WEEK)).toEqual(['2026-10-26 600', '2026-10-27 600', '2026-10-28 600'])
    expect(shown(blocks, records, THIS_WEEK)).toContain('2026-11-02 600')
    expect(shown(blocks, records, THIS_WEEK)).toContain('2026-11-03 600')
  })
  it('moves every day from then on', () => {
    expect(shown(blocks, records, THIS_WEEK)).toContain('2026-11-05 660')
    expect(shown(blocks, records, NEXT_WEEK)).toEqual(['2026-11-10 660', '2026-11-11 660', '2026-11-12 660'])
  })
  it('doesn’t split a block that has nothing before the cut', () => {
    const start: TimeBlock = { ...threeDays, schedule: { kind: 'weekdays', weekdays: [0, 1, 2], from: '2026-11-02' } }
    const result = moveFrom(start, [], [], '2026-11-02', later, undefined, newId)
    expect(result.blocks).toHaveLength(1)
    expect(result.moved.id).toBe('b')
  })
  it('keeps the rhythm of an "every few weeks" block', () => {
    const weeks: TimeBlock = { ...look, id: 'w', weekday: 0, schedule: { kind: 'weeks', weeks: 4, from: '2026-11-02' } }
    const result = moveFrom(weeks, [], [], '2026-11-05', { days: 1, start: 600, end: 660 }, undefined, newId)
    const dates = result.blocks.flatMap((b) => classDates(b, [], '2026-11-01', '2027-01-31')).sort()
    expect(dates).toEqual(['2026-11-02', '2026-12-01', '2026-12-29', '2027-01-26'])
  })
  it('keeps the rhythm of an "every few days" block', () => {
    const every: TimeBlock = { ...look, id: 'e', weekday: 0, schedule: { kind: 'every', days: 3, from: '2026-11-02' } }
    const result = moveFrom(every, [], WEEKEND, '2026-11-05', { days: 0, start: 720, end: 780 }, undefined, newId)
    const dates = result.blocks.flatMap((b) => classDates(b, WEEKEND, '2026-11-01', '2026-11-20')).sort()
    expect(dates).toEqual(classDates(every, WEEKEND, '2026-11-01', '2026-11-20'))
  })
})

describe('moveFrom and what is set on classes', () => {
  const records = changeClass(changeClass(changeClass([], 'b', '2026-11-02', { doneAt: 'then' }), 'b', '2026-11-11', { topic: 'Wed' }), 'b', '2026-11-10', { topic: 'Tue' })
  const { blocks, records: next } = moveFrom(threeDays, records, [], '2026-11-04', { days: 1, start: 600, end: 660 }, [2], newId)
  const week = (dates: string[]) => classesInWeek(blocks, next, [], dates)

  it('keeps marks of earlier classes on them', () => {
    expect(week(THIS_WEEK).find((c) => c.date === '2026-11-02')?.doneAt).toBe('then')
  })
  it('takes the topic of a moved class along', () => {
    expect(week(NEXT_WEEK).find((c) => c.date === '2026-11-12')?.topic).toBe('Wed')
  })
  it('keeps the topic of a class that stays', () => {
    expect(week(NEXT_WEEK).find((c) => c.date === '2026-11-10')?.topic).toBe('Tue')
  })
})

describe('the end of a split block', () => {
  const goalEnd: TimeBlock = { ...threeDays, schedule: { kind: 'weekdays', weekdays: [0, 1, 2], until: '2026-12-31', untilGoal: 'g' } }
  const { blocks, moved } = moveFrom(goalEnd, [], [], '2026-11-04', { days: 1, start: 600, end: 660 }, undefined, newId)

  it('ends the earlier part before the cut, without the goal', () => {
    expect(blocks[0].schedule).toMatchObject({ until: '2026-11-03' })
    expect(blocks[0].schedule?.untilGoal).toBeUndefined()
  })
  it('keeps the goal on the later part', () => {
    expect(moved.schedule).toMatchObject({ until: '2026-12-31', untilGoal: 'g' })
  })
  it('keeps the parts one series, so they can be deleted together', () => {
    expect(sameSeries(blocks[0], moved)).toBe(true)
    expect(sameSeries(blocks[0], plain)).toBe(false)
  })
})

describe('moveFrom, one-time block', () => {
  it('just goes to its new date', () => {
    const once: TimeBlock = { ...look, id: 'o', weekday: 2, date: '2026-11-04' }
    const result = moveFrom(once, [], [], '2026-11-04', { days: 1, start: 600, end: 660 }, undefined, newId)
    expect(result.blocks).toEqual([{ ...once, weekday: 3, date: '2026-11-05' }])
  })
})
