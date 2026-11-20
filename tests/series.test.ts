import { describe, expect, it } from 'vitest'
import { addDays, classDates, classesInWeek } from '../shared/classes'
import { canDropWeekday, changeStart, deleteFrom, rescheduleFrom, sameRepeats, weekStartOf } from '../shared/series'
import type { ClassRecord, TimeBlock } from '../shared/types'

let n = 0
const newId = () => `new${++n}`
const polish = (id: string, weekdays: number[], from?: string, until?: string): TimeBlock => ({ id, title: 'Polish', emoji: '', color: 'blue-mid', weekday: weekdays[0], start: 1110, end: 1200, series: 'p', schedule: { kind: 'weekdays', weekdays, ...(from && { from }), ...(until && { until }) } })
/** Each date in a week that has a class of these blocks, as many times as it has one. */
const shown = (blocks: TimeBlock[], records: ClassRecord[], monday: string) => {
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  return classesInWeek(blocks, records, [], week).map((c) => c.date).sort()
}

describe('the week a change starts', () => {
  it('is the Monday of this week, or of an earlier week in hand', () => {
    expect(weekStartOf('2026-11-20')).toBe('2026-11-16')
    expect(changeStart('2026-11-20', '2026-11-27')).toBe('2026-11-16')
    expect(changeStart('2026-11-20', '2026-11-04')).toBe('2026-11-02')
  })
})

describe('a new Repeats for a split block', () => {
  // A drag of the Thursday from 26 Nov split Polish into Mon+Fri and Thursday parts.
  const split = [polish('old', [0, 3, 4], '2026-11-09', '2026-11-25'), polish('mf', [0, 4], '2026-11-26'), polish('th', [3], '2026-11-26')]

  it('changes every part from this week on, so no day has it twice', () => {
    const edited = { ...split[2], weekday: 0, schedule: { kind: 'weekdays' as const, weekdays: [0, 1, 2, 3, 4], from: '2026-11-26' } }
    const { blocks } = rescheduleFrom(split, [], edited, '2026-11-16', [], newId)
    for (const monday of ['2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07']) {
      expect(shown(blocks, [], monday)).toEqual(classDates({ ...blocks[0], schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4] } }, [], monday, addSix(monday)))
    }
    // The week before keeps what it had: Mon, Thu, Fri.
    expect(shown(blocks, [], '2026-11-09')).toEqual(['2026-11-09', '2026-11-12', '2026-11-13'])
  })

  it('keeps what is set on classes that still happen, and moves earlier records to the part that stays', () => {
    const block = polish('x', [0, 3])
    const records: ClassRecord[] = [
      { blockId: 'x', date: '2026-11-09', doneAt: '2026-11-09T19:00' },
      { blockId: 'x', date: '2026-11-19', topic: 'Thursday topic' },
      { blockId: 'x', date: '2026-11-23', topic: 'Monday topic' }
    ]
    const edited = { ...block, schedule: { kind: 'weekdays' as const, weekdays: [0, 1] } }
    const result = rescheduleFrom([block], records, edited, '2026-11-16', [], newId)
    const early = result.blocks.find((b) => b.id !== 'x')!
    expect(early.schedule).toMatchObject({ until: '2026-11-15' })
    expect(result.blocks.find((b) => b.id === 'x')!.schedule).toMatchObject({ weekdays: [0, 1], from: '2026-11-16' })
    expect(result.records).toEqual([
      { blockId: early.id, date: '2026-11-09', doneAt: '2026-11-09T19:00' },
      { blockId: 'x', date: '2026-11-23', topic: 'Monday topic' }
    ])
  })

  it('a block that only starts later keeps its start', () => {
    const block = { ...polish('x', [0], '2026-12-07'), series: undefined }
    const edited = { ...block, schedule: { kind: 'weekdays' as const, weekdays: [0, 2], from: '2026-12-07' } }
    const { blocks } = rescheduleFrom([block], [], edited, '2026-11-16', [], newId)
    expect(blocks).toHaveLength(1)
    expect(blocks[0].schedule).toMatchObject({ weekdays: [0, 2], from: '2026-12-07' })
  })
})

describe('deleting from here on', () => {
  const block = { ...polish('x', [0, 4]), series: undefined }
  const records: ClassRecord[] = [
    { blockId: 'x', date: '2026-11-16', doneAt: 'd' },
    { blockId: 'x', date: '2026-11-23', topic: 'Mon' },
    { blockId: 'x', date: '2026-11-27', topic: 'Fri' }
  ]

  it('all days: earlier blocks stay, later ones go with their records', () => {
    const result = deleteFrom([block], records, block, '2026-11-23', false, [], newId)
    expect(result.blocks).toHaveLength(1)
    expect(result.blocks[0].schedule).toMatchObject({ until: '2026-11-22' })
    expect(result.records).toEqual([records[0]])
  })

  it('this weekday: only that weekday goes; the other days go on and keep their records', () => {
    const result = deleteFrom([block], records, block, '2026-11-27', true, [], newId)
    expect(shown(result.blocks, result.records, '2026-11-30')).toEqual(['2026-11-30'])
    expect(shown(result.blocks, result.records, '2026-11-16')).toEqual(['2026-11-16', '2026-11-20'])
    expect(result.records.map((r) => r.topic ?? r.doneAt)).toEqual(['d', 'Mon'])
    expect(result.records[1].blockId).toBe('x')
  })

  it('is offered by weekday unless a part repeats every few days', () => {
    expect(canDropWeekday([block], block)).toBe(true)
    const every: TimeBlock = { ...block, schedule: { kind: 'every', days: 2, from: '2026-11-01' } }
    expect(canDropWeekday([every], every)).toBe(false)
  })
})

function addSix(monday: string): string {
  const [y, m, d] = monday.split('-').map(Number)
  const date = new Date(y, m - 1, d + 6)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

describe('sameRepeats', () => {
  it('sees a plain weekly block and its written-out schedule as the same', () => {
    const plain = { weekday: 2 }
    expect(sameRepeats(plain, { weekday: 2, schedule: { kind: 'weekdays', weekdays: [2] } })).toBe(true)
    expect(sameRepeats({ weekday: 0, schedule: { kind: 'weekdays', weekdays: [4, 0], until: '2026-12-01' } }, { weekday: 0, schedule: { until: '2026-12-01', kind: 'weekdays', weekdays: [0, 4] } })).toBe(true)
    expect(sameRepeats(plain, { weekday: 2, schedule: { kind: 'weekdays', weekdays: [2, 3] } })).toBe(false)
  })
})

describe('a block removed on its own', () => {
  it('no longer shows in its week, while the others do', () => {
    const block = { ...polish('x', [0, 4]), series: undefined }
    const records: ClassRecord[] = [{ blockId: 'x', date: '2026-11-20', cancelled: true, removed: true }]
    expect(shown([block], records, '2026-11-16')).toEqual(['2026-11-16'])
  })
})

describe('a new Repeats keeps each day its own time', () => {
  // Art history Mon/Wed/Fri, with Wednesday moved to 19:00 by a "this day from now on" drag.
  const parts: TimeBlock[] = [
    { ...polish('mf', [0, 4]), title: 'Art history', start: 1020, end: 1080 },
    { ...polish('we', [2], '2026-11-09'), title: 'Art history', start: 1140, end: 1200 }
  ]

  it('adds a fourth day at the dialog time and leaves the other days where they are', () => {
    // Opened on the Monday block (17:00): Tuesday is new and takes 17:00, Wednesday keeps 19:00.
    const edited = { ...parts[0], schedule: { kind: 'weekdays' as const, weekdays: [0, 1, 2, 4] } }
    const { blocks } = rescheduleFrom(parts, [], edited, '2026-11-16', [], newId)
    const week = classesInWeek(blocks, [], [], ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'])
    expect(week.map((c) => [c.date, c.start]).sort()).toEqual([
      ['2026-11-23', 1020],
      ['2026-11-24', 1020],
      ['2026-11-25', 1140],
      ['2026-11-27', 1020]
    ])
  })

  it('a new day takes the time typed in the dialog, the others keep theirs', () => {
    const tuesday = { ...parts[1], start: 1200, end: 1260, schedule: { kind: 'weekdays' as const, weekdays: [1, 2], from: '2026-11-09' } }
    const { blocks } = rescheduleFrom(parts, [], tuesday, '2026-11-16', [], newId)
    const week = classesInWeek(blocks, [], [], ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'])
    // Mon and Fri belong to the other part: they stay at 17:00. Tue is new and Wed is this part's: 20:00.
    expect(week.map((c) => [c.date, c.start]).sort()).toEqual([
      ['2026-11-23', 1020],
      ['2026-11-24', 1200],
      ['2026-11-25', 1200],
      ['2026-11-27', 1020]
    ])
  })

  it('unticking one of its own days takes only that day away', () => {
    const noWednesday = { ...parts[1], schedule: { kind: 'weekdays' as const, weekdays: [1], from: '2026-11-09' } }
    const { blocks } = rescheduleFrom(parts, [], noWednesday, '2026-11-16', [], newId)
    const week = classesInWeek(blocks, [], [], ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'])
    expect(week.map((c) => c.date).sort()).toEqual(['2026-11-23', '2026-11-24', '2026-11-27'])
  })

  it('adding Friday on the Monday part keeps Tuesday, moved earlier and longer', () => {
    // Mon+Tue at 17:00, then Tuesday dragged to 15:00 and made longer from this week on.
    const split: TimeBlock[] = [
      { ...polish('mon', [0], '2026-11-16'), title: 'Art history', start: 1020, end: 1080 },
      { ...polish('tue', [1], '2026-11-16'), title: 'Art history', start: 900, end: 1020 }
    ]
    const edited = { ...split[0], schedule: { kind: 'weekdays' as const, weekdays: [0, 4], from: '2026-11-16' } }
    const { blocks } = rescheduleFrom(split, [], edited, '2026-11-16', [], newId)
    const week = classesInWeek(blocks, [], [], ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27'])
    expect(week.map((c) => [c.date, c.start, c.end]).sort()).toEqual([
      ['2026-11-23', 1020, 1080],
      ['2026-11-24', 900, 1020],
      ['2026-11-27', 1020, 1080]
    ])
  })
})
