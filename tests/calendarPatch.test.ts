import { describe, expect, it } from 'vitest'
import { applyCalendar, applyList, classKey, diffCalendar, diffList, idKey, isCalendarPatch, wholeCalendar, type CalendarState } from '../shared/calendarPatch'
import type { ClassRecord, TimeBlock } from '../shared/types'

const rec = (blockId: string, date: string, extra: Partial<ClassRecord> = {}): ClassRecord => ({ blockId, date, ...extra })
const block = (id: string, title = id) => ({ id, title }) as unknown as TimeBlock
const state = (classes: ClassRecord[], blocks: TimeBlock[] = []): CalendarState => ({ calendar: { blocks, presets: [], presetsReady: true }, classes, goals: [] })

describe('diffList and applyList', () => {
  it('sends only the record that changed', () => {
    const before = [rec('a', '2026-12-01'), rec('b', '2026-12-01'), rec('c', '2026-12-02')]
    const after = [before[0], { ...before[1], doneAt: 'x' }, before[2]]
    expect(diffList(before, after, classKey)).toEqual({ put: [after[1]] })
  })

  it('is null when nothing changed, even with new objects of the same content', () => {
    const before = [rec('a', 'd')]
    expect(diffList(before, [rec('a', 'd')], classKey)).toBeNull()
  })

  it('drops, adds and keeps order', () => {
    const before = [block('1'), block('2'), block('3')]
    const after = [block('3'), block('1'), block('4')]
    const patch = diffList(before, after, idKey)!
    expect(patch.drop).toEqual(['2'])
    expect(applyList(before, patch, idKey)).toEqual(after)
  })

  it('falls back to the whole list when keys repeat', () => {
    const after = [rec('a', 'd'), rec('a', 'd', { topic: 't' })]
    expect(diffList([], after, classKey)).toEqual({ replace: after })
  })

  it('round-trips random changes', () => {
    let list = Array.from({ length: 30 }, (_, i) => block(String(i)))
    for (let step = 0; step < 50; step++) {
      const next = list
        .filter((_, i) => (i * 7 + step) % 11 !== 0)
        .map((b, i) => (i % 5 === step % 5 ? block(b.id, `${b.id}-${step}`) : b))
        .concat(step % 3 === 0 ? [block(`n${step}`)] : [])
      if (step % 4 === 0) next.reverse()
      const patch = diffList(list, next, idKey)
      expect(applyList(list, patch ?? undefined, idKey)).toEqual(next)
      list = next
    }
  })
})

describe('two windows changing the calendar', () => {
  it('keeps both ticks when each window sends its own change', () => {
    // Both windows start from the same calendar.
    const start = state([rec('maths', '2026-12-01'), rec('art', '2026-12-01')])
    // The Calendar ticks Maths; a pop-out ticks Art at the end of a file, each from its own copy.
    const calendarWindow = diffCalendar(start, { ...start, classes: [{ ...start.classes[0], doneAt: 't1' }, start.classes[1]] })!
    const popout = diffCalendar(start, { ...start, classes: [start.classes[0], { ...start.classes[1], doneAt: 't2' }] })!
    // The main process applies them one after another.
    const kept = applyCalendar(applyCalendar(start, calendarWindow), popout)
    expect(kept.classes.map((r) => r.doneAt)).toEqual(['t1', 't2'])
  })

  it('keeps a record another window added meanwhile, even with a new order', () => {
    const start = state([], [block('1'), block('2')])
    const reorder = diffCalendar(start, { ...start, calendar: { ...start.calendar, blocks: [block('2'), block('1')] } })!
    const added = diffCalendar(start, { ...start, calendar: { ...start.calendar, blocks: [block('1'), block('2'), block('3')] } })!
    const kept = applyCalendar(applyCalendar(start, added), reorder)
    expect(kept.calendar.blocks.map((b) => b.id)).toEqual(['2', '1', '3'])
  })

  it('leaves untouched parts as the same objects', () => {
    const start = state([rec('a', 'd')])
    const next = applyCalendar(start, { goals: { put: [{ id: 'g' } as never] } })
    expect(next.calendar).toBe(start.calendar)
    expect(next.classes).toBe(start.classes)
  })

  it('replaces everything for a plan import', () => {
    const start = state([rec('a', 'd')], [block('1')])
    const plan = state([rec('b', 'e')], [block('2')])
    expect(applyCalendar(start, wholeCalendar(plan))).toEqual(plan)
  })
})

describe('isCalendarPatch', () => {
  it('lets good patches through and stops bad ones', () => {
    expect(isCalendarPatch({ classes: { put: [rec('a', 'd')], drop: ['x|y'] } })).toBe(true)
    expect(isCalendarPatch({ presetsReady: true })).toBe(true)
    expect(isCalendarPatch({ classes: { put: ['nope'] } })).toBe(false)
    expect(isCalendarPatch({ classes: { drop: [1] } })).toBe(false)
    expect(isCalendarPatch({ settings: {} })).toBe(false)
    expect(isCalendarPatch([])).toBe(false)
  })
})
