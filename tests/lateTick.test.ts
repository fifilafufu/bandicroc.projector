import { describe, expect, it } from 'vitest'
import { asPlanned, classesInWeek, didTimes, isoAt, lateClass, lateText, lateTimes, type CalendarClass } from '../shared/classes'
import { actualMinutes } from '../shared/timeSpent'
import type { ClassRecord, TimeBlock } from '../shared/types'

// The gym on Thursdays, 19:00–21:00.
const gym: TimeBlock = { id: 'g', title: 'Gym', emoji: '', color: '#000', weekday: 3, start: 19 * 60, end: 21 * 60 }
const DAY = '2026-11-05'
const classOf = (records: ClassRecord[], block = gym): CalendarClass => classesInWeek([block], records, [], [DAY])[0]

describe('a tick after the block is over', () => {
  it('done as planned counts the planned times', () => {
    const records = lateClass([], classOf([]), { kind: 'planned' })
    const c = classOf(records)
    expect(c.startedAt).toBe(isoAt(DAY, 19 * 60))
    expect(c.doneAt).toBe(isoAt(DAY, 21 * 60))
    expect(actualMinutes(c)).toBe(120)
  })
  it('done as planned keeps a real start ticked within the block', () => {
    const started = lateClass([], classOf([]), { kind: 'times', from: 19 * 60 + 20, to: 20 * 60 })
    const late = { ...classOf(started), doneAt: undefined }
    expect(asPlanned(late)).toEqual({ startedAt: isoAt(DAY, 19 * 60 + 20), doneAt: isoAt(DAY, 21 * 60) })
  })
  it('a start ticked after the block ended falls back to the planned start', () => {
    expect(asPlanned({ shownOn: DAY, start: 19 * 60, end: 21 * 60, startedAt: isoAt(DAY, 22 * 60) }).startedAt).toBe(isoAt(DAY, 19 * 60))
  })
  it('done at other times keeps those times', () => {
    const c = classOf(lateClass([], classOf([]), { kind: 'times', from: 19 * 60 + 20, to: 20 * 60 + 50 }))
    expect(didTimes(c)).toEqual({ from: 19 * 60 + 20, to: 20 * 60 + 50 })
    expect(actualMinutes(c)).toBe(90)
  })
  it("didn't happen cancels a repeating block and clears its ticks", () => {
    const started = lateClass([], classOf([]), { kind: 'times', from: 19 * 60, to: 19 * 60 + 30 })
    const c = classOf(lateClass(started, { ...classOf(started) }, { kind: 'skipped' }))
    expect(c.cancelled).toBe(true)
    expect(c.doneAt).toBeUndefined()
  })
  it("a one-time block can't be cancelled from the circle", () => {
    const once = { ...gym, date: DAY }
    expect(lateTimes(classOf([], once)).skippable).toBe(false)
    expect(lateClass([], classOf([], once), { kind: 'skipped' })).toEqual([])
  })
  it('a one-time block keeps its times', () => {
    const once = { ...gym, date: DAY }
    expect(didTimes(classOf(lateClass([], classOf([], once), { kind: 'planned' }), once))).toEqual({ from: 19 * 60, to: 21 * 60 })
  })
})

describe('didTimes', () => {
  it('is nothing for a block not done', () => {
    expect(didTimes(classOf([]))).toBeNull()
  })
  it('starts at the planned start when both ticks came at once, as Time per block counts', () => {
    const now = isoAt(DAY, 22 * 60 + 30)
    expect(didTimes({ ...classOf([]), startedAt: now, doneAt: now })).toEqual({ from: 19 * 60, to: 22 * 60 + 30 })
  })
})

describe('lateText', () => {
  it('says what the choice did, for the message with Undo', () => {
    expect(lateText({ kind: 'planned' })).toBe('done as planned')
    expect(lateText({ kind: 'times', from: 19 * 60 + 20, to: 20 * 60 + 50 })).toBe('done 19:20–20:50')
    expect(lateText({ kind: 'skipped' })).toBe('didn’t happen')
  })
})
