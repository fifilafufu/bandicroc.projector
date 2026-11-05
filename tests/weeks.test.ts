import { describe, expect, it } from 'vitest'
import { changeClass, classDates, classesInWeek, scheduleText, shiftBlock, withLongGap } from '../shared/classes'
import type { ClassRecord, TimeBlock } from '../shared/types'

const look = { title: 'Art', emoji: '', color: 'blue-mid', start: 600, end: 660 }
// Monday 2 November 2026, every 4 weeks.
const block: TimeBlock = { ...look, id: 'b', weekday: 0, schedule: { kind: 'weeks', weeks: 4, from: '2026-11-02' } }
const dates = (b: TimeBlock) => classDates(b, [5, 6], '2026-11-01', '2027-03-31')

describe('every few weeks', () => {
  it('falls every 4 weeks from its start', () => {
    expect(dates(block)).toEqual(['2026-11-02', '2026-11-30', '2026-12-28', '2027-01-25', '2027-02-22', '2027-03-22'])
  })
  it('stops at the end date', () => {
    expect(dates({ ...block, schedule: { kind: 'weeks', weeks: 4, from: '2026-11-02', until: '2026-12-28' } })).toHaveLength(3)
  })
  it('only gives the classes inside the range asked for', () => {
    expect(classDates(block, [], '2026-11-03', '2026-12-27')).toEqual(['2026-11-30'])
  })
  it('stays on its day even on a day off', () => {
    expect(classDates(block, [0], '2026-11-01', '2026-11-30')).toEqual(['2026-11-02', '2026-11-30'])
  })
  it('says what it does', () => {
    expect(scheduleText({ kind: 'weeks', weeks: 4, from: '2026-11-02', until: '2026-12-28' }, [], '2026-11-02')).toBe('Every 4 weeks from 2 November 2026 until 28 December 2026: 3 classes.')
    expect(scheduleText({ kind: 'weeks', weeks: 1, from: '2026-11-02' }, [], '2026-11-02')).toBe('Every week from 2 November 2026.')
  })
  it('moves with a drag, gaps included', () => {
    const { block: long } = withLongGap(block, [], '2026-11-30', 1)
    const moved = shiftBlock(long, 1, 600, 660)
    expect(moved.weekday).toBe(1)
    expect(dates(moved).slice(0, 3)).toEqual(['2026-11-03', '2026-12-01', '2027-01-05'])
  })
})

describe('withLongGap', () => {
  it('makes one gap 5 weeks, and the classes after it follow every 4 weeks', () => {
    const { block: long } = withLongGap(block, [], '2026-11-30', 1)
    expect(dates(long)).toEqual(['2026-11-02', '2026-11-30', '2027-01-04', '2027-02-01', '2027-03-01', '2027-03-29'])
  })
  it('takes topics and marks of later classes along, and leaves earlier ones', () => {
    let records: ClassRecord[] = changeClass([], 'b', '2026-11-30', { topic: 'Before' })
    records = changeClass(records, 'b', '2026-12-28', { topic: 'After', doneAt: 'then' })
    records = changeClass(records, 'other', '2026-12-28', { topic: 'Not this one' })
    const result = withLongGap(block, records, '2026-11-30', 1)
    expect(result.records.map((r) => r.date)).toEqual(['2026-11-30', '2027-01-04', '2026-12-28'])
    const week = ['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10']
    expect(classesInWeek([result.block], result.records, [], week)[0]).toMatchObject({ topic: 'After', doneAt: 'then' })
  })
  it('takes a later gap along', () => {
    const first = withLongGap(block, [], '2026-12-28', 2)
    const both = withLongGap(first.block, [], '2026-11-30', 1)
    expect(dates(both.block)).toEqual(['2026-11-02', '2026-11-30', '2027-01-04', '2027-02-15', '2027-03-15'])
  })
  it('goes back to the usual gap at 0, with the topics', () => {
    const records = changeClass([], 'b', '2026-12-28', { topic: 'After' })
    const long = withLongGap(block, records, '2026-11-30', 1)
    const back = withLongGap(long.block, long.records, '2026-11-30', 0)
    expect(dates(back.block)).toEqual(dates(block))
    expect(back.records[0].date).toBe('2026-12-28')
    expect(back.block.schedule).toEqual(block.schedule)
  })
  it('changes nothing when the gap stays', () => {
    const records = changeClass([], 'b', '2026-12-28', { topic: 'After' })
    expect(withLongGap(block, records, '2026-11-30', 0).records).toBe(records)
  })
})
