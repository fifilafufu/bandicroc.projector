import { describe, expect, it } from 'vitest'
import { changeClass, classDates, classesInWeek, shiftBlock, shiftRecords } from '../shared/classes'
import type { ClassRecord, TimeBlock } from '../shared/types'

// Monday 2 November 2026.
const WEEK_1 = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
const WEEK_2 = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']
const WEEKEND = [5, 6]

const look = { title: 'History', emoji: '', color: 'blue-mid', start: 600, end: 660 }
const plain: TimeBlock = { ...look, id: 'p', weekday: 0 }
const twice: TimeBlock = { ...look, id: 't', weekday: 0, schedule: { kind: 'weekdays', weekdays: [0, 3], until: '2026-12-31' } }
const every: TimeBlock = { ...look, id: 'e', weekday: 0, schedule: { kind: 'every', days: 3, from: '2026-11-02' } }
const once: TimeBlock = { ...look, id: 'o', weekday: 2, date: '2026-11-04' }

const shownIn = (block: TimeBlock, records: ClassRecord[], week: string[]) => classesInWeek([block], records, WEEKEND, week).map((c) => [c.shownOn, c.start, c.end, c.topic])

describe('shiftBlock', () => {
  it('moves a plain weekly block in every week', () => {
    const moved = shiftBlock(plain, 1, 660, 720)
    expect(shownIn(moved, [], WEEK_1)).toEqual([['2026-11-03', 660, 720, undefined]])
    expect(shownIn(moved, [], WEEK_2)).toEqual([['2026-11-10', 660, 720, undefined]])
  })
  it('moves every weekday of a schedule by the same amount', () => {
    const moved = shiftBlock(twice, 1, 660, 720)
    expect(moved.schedule).toMatchObject({ weekdays: [1, 4] })
    expect(shownIn(moved, [], WEEK_2).map(([date]) => date)).toEqual(['2026-11-10', '2026-11-13'])
  })
  it('wraps around the week', () => {
    expect(shiftBlock(twice, -1, 600, 660).schedule).toMatchObject({ weekdays: [6, 2] })
    expect(shiftBlock({ ...plain, weekday: 6 }, 1, 600, 660).weekday).toBe(0)
  })
  it('keeps the period of a schedule', () => {
    expect(shiftBlock(twice, 1, 600, 660).schedule).toMatchObject({ until: '2026-12-31' })
  })
  it('starts an "every few days" schedule later', () => {
    const moved = shiftBlock(every, 1, 600, 660)
    expect(moved.schedule).toMatchObject({ from: '2026-11-03' })
    expect(moved.weekday).toBe(1)
    expect(classDates(moved, WEEKEND, '2026-11-02', '2026-11-06')).toEqual(['2026-11-03', '2026-11-06'])
  })
  it('changes the time of every class without moving days', () => {
    const moved = shiftBlock(twice, 0, 720, 780)
    expect(moved.schedule).toEqual(twice.schedule)
    expect(shownIn(moved, [], WEEK_2).map(([, start]) => start)).toEqual([720, 720])
  })
  it('moves a one-time block to its new date only', () => {
    const moved = shiftBlock(once, 2, 600, 660)
    expect(moved).toMatchObject({ date: '2026-11-06', weekday: 4 })
    expect(shownIn(moved, [], WEEK_2)).toEqual([])
  })
})

describe('shiftRecords', () => {
  const topic = changeClass(changeClass([], 't', '2026-11-05', { topic: 'Mini test' }), 'other', '2026-11-05', { topic: 'Not this one' })

  it('keeps a topic on its class when the series moves', () => {
    const moved = shiftBlock(twice, 1, 600, 660)
    const records = shiftRecords(topic, twice, moved, WEEKEND, 1)
    expect(shownIn(moved, records, WEEK_1)).toContainEqual(['2026-11-06', 600, 660, 'Mini test'])
    expect(records.find((r) => r.blockId === 'other')?.date).toBe('2026-11-05')
  })
  it('keeps marks and cancels on their classes', () => {
    const marked = changeClass(changeClass([], 'p', '2026-11-02', { doneAt: 'then' }), 'p', '2026-11-09', { cancelled: true })
    const moved = shiftBlock(plain, 2, 600, 660)
    const shifted = classesInWeek([moved], shiftRecords(marked, plain, moved, WEEKEND, 2), WEEKEND, [...WEEK_1, ...WEEK_2])
    expect(shifted.find((c) => c.date === '2026-11-04')?.doneAt).toBe('then')
    expect(shifted.find((c) => c.date === '2026-11-11')?.cancelled).toBe(true)
  })
  it('follows the class, not the calendar, on an "every few days" schedule', () => {
    // Every 3 working days from Monday: 2, 5, 10, 13 November. From Tuesday: 3, 6, 11, 16.
    const records = changeClass([], 'e', '2026-11-13', { topic: 'Fourth' })
    const moved = shiftBlock(every, 1, 600, 660)
    expect(shiftRecords(records, every, moved, WEEKEND, 1)[0].date).toBe('2026-11-16')
  })
  it('changes nothing when the days stay', () => {
    expect(shiftRecords(topic, twice, shiftBlock(twice, 0, 720, 780), WEEKEND, 0)).toBe(topic)
  })
  it('leaves a class moved on its own where it went', () => {
    const records = changeClass([], 't', '2026-11-05', { movedTo: { date: '2026-11-20', start: 900, end: 960 } })
    const [record] = shiftRecords(records, twice, shiftBlock(twice, 1, 600, 660), WEEKEND, 1)
    expect(record).toMatchObject({ date: '2026-11-06', movedTo: { date: '2026-11-20', start: 900, end: 960 } })
  })
  it('leaves a one-time block alone: its record has no date', () => {
    const records = changeClass([], 'o', 'once', { doneAt: 'then' })
    expect(shiftRecords(records, once, shiftBlock(once, 1, 600, 660), WEEKEND, 1)).toBe(records)
  })
})
