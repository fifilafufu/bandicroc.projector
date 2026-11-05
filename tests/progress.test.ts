import { describe, expect, it } from 'vitest'
import { allPresets, BUILT_IN_PRESETS } from '../shared/blocks'
import { advanceClass, changeClass, classesInWeek, countsAsLesson, type CalendarClass } from '../shared/classes'
import { advanceLesson, newLesson, nextProgress, progressState } from '../shared/lessons'
import type { ClassRecord, TimeBlock } from '../shared/types'

const ONE = '2026-11-05T10:00:00.000Z'
const TWO = '2026-11-05T11:00:00.000Z'
// Monday to Sunday.
const WEEK = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
const NEXT_MONDAY = '2026-11-09'

const weekly: TimeBlock = {
  id: 'b',
  title: 'History',
  emoji: '',
  color: 'blue-mid',
  weekday: 0,
  start: 600,
  end: 660,
  countsAsLesson: true,
  schedule: { kind: 'weekdays', weekdays: [0], until: '2026-12-31' }
}
const once: TimeBlock = { ...weekly, id: 'o', schedule: undefined, date: '2026-11-04', weekday: 2 }

const classOf = (block: TimeBlock, records: ClassRecord[], dates = WEEK): CalendarClass => classesInWeek([block], records, [], dates)[0]

describe('nextProgress', () => {
  it('goes from not started to started to done, and back with the times cleared', () => {
    const started = nextProgress({}, ONE)
    expect(started).toEqual({ startedAt: ONE, doneAt: null })
    expect(progressState(started)).toBe('started')
    const done = nextProgress(started, TWO)
    expect(done).toEqual({ startedAt: ONE, doneAt: TWO })
    expect(progressState(done)).toBe('done')
    const back = nextProgress(done, TWO)
    expect(back).toEqual({ startedAt: null, doneAt: null })
    expect(progressState(back)).toBe('not-started')
  })
})

describe('advanceLesson', () => {
  it('keeps done in step with the circle', () => {
    const started = advanceLesson(newLesson('a', 'Maths', WEEK[0]), ONE)
    expect(started).toMatchObject({ startedAt: ONE, done: false, doneAt: null })
    const done = advanceLesson(started, TWO)
    expect(done).toMatchObject({ startedAt: ONE, done: true, doneAt: TWO })
    expect(advanceLesson(done, TWO)).toMatchObject({ startedAt: null, done: false, doneAt: null })
  })
  it('works on a lesson saved before it had a start time', () => {
    const { startedAt: _gone, ...old } = newLesson('a', 'Maths', WEEK[0])
    expect(advanceLesson(old as ReturnType<typeof newLesson>, ONE).startedAt).toBe(ONE)
  })
})

describe('advanceClass', () => {
  it('records the times on that class only', () => {
    const records = advanceClass([], classOf(weekly, []), ONE)
    expect(records).toEqual([{ blockId: 'b', date: WEEK[0], startedAt: ONE, doneAt: undefined }])
    expect(classOf(weekly, records).startedAt).toBe(ONE)
    expect(classOf(weekly, records, [NEXT_MONDAY]).startedAt).toBeUndefined()
  })
  it('leaves no record behind when it goes back to not started', () => {
    let records = advanceClass([], classOf(weekly, []), ONE)
    records = advanceClass(records, classOf(weekly, records), TWO)
    expect(classOf(weekly, records)).toMatchObject({ startedAt: ONE, doneAt: TWO })
    expect(advanceClass(records, classOf(weekly, records), TWO)).toEqual([])
  })
  it('keeps the topic when going back', () => {
    const topic = changeClass([], 'b', WEEK[0], { topic: 'Mini test 1' })
    const started = advanceClass(topic, classOf(weekly, topic), ONE)
    const done = advanceClass(started, classOf(weekly, started), TWO)
    expect(advanceClass(done, classOf(weekly, done), TWO)).toEqual([expect.objectContaining({ topic: 'Mini test 1', startedAt: undefined, doneAt: undefined })])
  })
  it('stays on a moved class', () => {
    const moved = changeClass([], 'b', WEEK[0], { movedTo: { date: WEEK[3], start: 600, end: 660 } })
    const records = advanceClass(moved, classOf(weekly, moved), ONE)
    expect(classOf(weekly, records)).toMatchObject({ shownOn: WEEK[3], startedAt: ONE })
  })
  it('stays on a one-time block dragged to another day', () => {
    const records = advanceClass([], classOf(once, []), ONE)
    expect(classOf(once, records).startedAt).toBe(ONE)
    expect(classOf({ ...once, date: WEEK[4], weekday: 4 }, records).startedAt).toBe(ONE)
  })
})

describe('countsAsLesson', () => {
  it('needs the switch on', () => {
    expect(countsAsLesson(weekly)).toBe(true)
    expect(countsAsLesson({ ...weekly, countsAsLesson: false })).toBe(false)
    expect(countsAsLesson({ ...weekly, countsAsLesson: undefined })).toBe(false)
  })
  it('needs an end date on a repeating block, not on a one-time one', () => {
    expect(countsAsLesson({ ...weekly, schedule: undefined })).toBe(false)
    expect(countsAsLesson({ ...weekly, schedule: { kind: 'every', days: 2, from: WEEK[0] } })).toBe(false)
    expect(countsAsLesson(once)).toBe(true)
  })
})

describe('presets', () => {
  const counting = (title: string, saved = allPresets([])) => saved.find((p) => p.title === title)!.countsAsLesson !== false
  const meal = BUILT_IN_PRESETS.find((p) => p.title === 'Meal')!

  it('count by default, except Meal and Shower', () => {
    expect(BUILT_IN_PRESETS.filter((p) => p.countsAsLesson === false).map((p) => p.title)).toEqual(['Meal', 'Shower'])
    expect(counting('Maths')).toBe(true)
  })
  it('Meal stays out when it was edited before the switch existed', () => {
    const { countsAsLesson: _gone, ...edited } = { ...meal, emoji: '🍕' }
    expect(counting('Meal', allPresets([edited]))).toBe(false)
  })
  it('an edit can change it', () => {
    expect(counting('Meal', allPresets([{ ...meal, countsAsLesson: true }]))).toBe(true)
  })
})
