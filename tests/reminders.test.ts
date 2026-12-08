import { describe, expect, it } from 'vitest'
import { LEGACY_PRESETS } from '../shared/blocks'
import { changeClass } from '../shared/classes'
import { dueBreakReminders, dueReminders, previewReminder } from '../shared/reminders'
import type { ClassRecord, TimeBlock } from '../shared/types'

// Thursday 5 November 2026.
const at = (hour: number, minute: number, second = 0) => new Date(2026, 10, 5, hour, minute, second)
const history: TimeBlock = { id: 'h', title: 'History', emoji: '🏛️', color: 'blue-mid', weekday: 3, start: 720, end: 780 }
const due = (blocks: TimeBlock[], now: Date, records: ClassRecord[] = []) => dueReminders(blocks, LEGACY_PRESETS, records, [], now)

describe('dueReminders', () => {
  it('sends nothing 6 minutes before', () => {
    expect(due([history], at(11, 54))).toEqual([])
  })
  it('sends 5 minutes before, and until it starts', () => {
    expect(due([history], at(11, 55))).toHaveLength(1)
    expect(due([history], at(11, 59, 50))).toHaveLength(1)
  })
  it('sends nothing for a class under way or over', () => {
    expect(due([history], at(12, 0))).toEqual([])
    expect(due([history], at(12, 30))).toEqual([])
  })
  it('says what to get ready for', () => {
    expect(due([history], at(11, 57))[0]).toMatchObject({ title: 'Get ready for History', body: 'Starts at 12:00' })
  })
  it('names the topic', () => {
    const records = changeClass([], 'h', '2026-11-05', { topic: 'Mini test 1' })
    expect(due([history], at(11, 57), records)[0].title).toBe('Get ready for History: Mini test 1')
  })
  it('keeps the same key for one class, so it goes out once', () => {
    expect(due([history], at(11, 56))[0].key).toBe(due([history], at(11, 58))[0].key)
  })
  it('sends nothing for a cancelled class', () => {
    expect(due([history], at(11, 57), changeClass([], 'h', '2026-11-05', { cancelled: true }))).toEqual([])
  })
  it('sends nothing for a class on another weekday', () => {
    expect(due([{ ...history, weekday: 2 }], at(11, 57))).toEqual([])
  })
  it('sends nothing for a one-time block on another date', () => {
    expect(due([{ ...history, date: '2026-11-12' }], at(11, 57))).toEqual([])
  })
  it('sends for a one-time block today', () => {
    expect(due([{ ...history, date: '2026-11-05', countsAsLesson: true }], at(11, 57))).toHaveLength(1)
  })
  it('goes by where a moved class is now', () => {
    const records = changeClass([], 'h', '2026-11-05', { movedTo: { date: '2026-11-05', start: 900, end: 960 } })
    expect(due([history], at(11, 57), records)).toEqual([])
    expect(due([history], at(14, 57), records)[0].body).toBe('Starts at 15:00')
  })
  it('sends nothing for what doesn’t count as a lesson', () => {
    expect(due([{ ...history, title: 'Shower' }], at(11, 57))).toEqual([])
    expect(due([{ ...history, countsAsLesson: false }], at(11, 57))).toEqual([])
  })
  it('sends nothing before the calendar starts', () => {
    expect(dueReminders([history], LEGACY_PRESETS, [], [], at(11, 57), '2026-11-06')).toEqual([])
    expect(dueReminders([history], LEGACY_PRESETS, [], [], at(11, 57), '2026-11-05')).toHaveLength(1)
  })
  it('sends for a class just after midnight', () => {
    expect(due([{ ...history, weekday: 4, start: 1, end: 60 }], at(23, 58))).toHaveLength(1)
  })
})

describe('dueBreakReminders', () => {
  // Art 13:00–15:30 with a break 14:00–14:30, and one that runs to the end.
  const art: TimeBlock = { ...history, id: 'a', title: 'Art', start: 780, end: 930, breaks: [{ title: 'Lunch', start: 60, minutes: 30 }] }
  const due = (blocks: TimeBlock[], now: Date, records: ClassRecord[] = []) => dueBreakReminders(blocks, records, [], now)

  it('sends one when the break starts, with its hours', () => {
    expect(due([art], at(13, 59))).toEqual([])
    expect(due([art], at(14, 0))).toEqual([expect.objectContaining({ title: 'Lunch, 14:00–14:30', body: 'A break in Art' })])
    expect(due([art], at(14, 1, 50))).toHaveLength(1)
    expect(due([art], at(14, 5))).toEqual([])
  })
  it('sends one when the break ends', () => {
    expect(due([art], at(14, 30))).toEqual([expect.objectContaining({ title: 'Lunch is over', body: 'Back to Art, until 15:30' })])
  })
  it('names a break with no name Break', () => {
    expect(due([{ ...art, breaks: [{ title: '', start: 60, minutes: 30 }] }], at(14, 0))[0].title).toBe('Break, 14:00–14:30')
  })
  it('sends no end for a break that runs to the end of the block', () => {
    expect(due([{ ...art, breaks: [{ title: 'Lunch', start: 120, minutes: 30 }] }], at(15, 30))).toEqual([])
  })
  it('sends nothing for a cancelled or finished block', () => {
    expect(due([art], at(14, 0), changeClass([], 'a', '2026-11-05', { cancelled: true }))).toEqual([])
    expect(due([art], at(14, 0), changeClass([], 'a', '2026-11-05', { doneAt: '2026-11-05T13:50:00' }))).toEqual([])
  })
  it('keeps the same key, so it goes out once', () => {
    expect(due([art], at(14, 0))[0].key).toBe(due([art], at(14, 1))[0].key)
  })
})

describe('previewReminder', () => {
  it('words a sample block notification like a real one, 5 minutes ahead', () => {
    expect(previewReminder('block', at(9, 0))).toEqual({ title: 'Get ready for Example block', body: 'Starts at 09:05' })
  })
  it('words a sample break notification like a real one, wrapping past midnight', () => {
    expect(previewReminder('break', at(23, 55))).toEqual({ title: 'Break, 23:55–00:05', body: 'A break in Example block' })
  })
})
