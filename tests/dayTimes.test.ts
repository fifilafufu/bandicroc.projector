import { describe, expect, it } from 'vitest'
import { breaksIn, evenTimes, followPreset, spreadFrom, parseLength, shownTitle, timesOfDay, withDayTimes } from '../shared/blocks'
import type { TimeBlock } from '../shared/types'
import { rescheduleFrom } from '../shared/series'
import { classesInWeek } from '../shared/classes'

describe('a length typed by hand', () => {
  it('reads minutes, hours and both', () => {
    expect(parseLength('40')).toBe(40)
    expect(parseLength('40 min')).toBe(40)
    expect(parseLength('45 minutes')).toBe(45)
    expect(parseLength('1h')).toBe(60)
    expect(parseLength('1,5h')).toBe(90)
    expect(parseLength('2h 40m')).toBe(160)
    expect(parseLength('2h 40')).toBe(160)
    expect(parseLength('2:40')).toBe(160)
    expect(parseLength('1 hour 30 minutes')).toBe(90)
    expect(parseLength('3h 15 minutes')).toBe(195)
    expect(parseLength('2 hours')).toBe(120)
  })
  it('says no to what it can’t read', () => {
    expect(parseLength('')).toBeNull()
    expect(parseLength('soon')).toBeNull()
    expect(parseLength('0')).toBeNull()
    expect(parseLength('25h')).toBeNull()
    expect(parseLength('40 20')).toBeNull()
  })
})

describe('evenly spread times', () => {
  it('gives every time the same length and gap, only as many as fit in the day', () => {
    expect(evenTimes(480, 4, 220, 20)).toEqual([
      { start: 480, end: 500 },
      { start: 720, end: 740 },
      { start: 960, end: 980 },
      { start: 1200, end: 1220 }
    ])
    expect(evenTimes(1200, 3, 90, 30)).toHaveLength(2)
  })
  it('counts the gap from the end of one time to the start of the next', () => {
    expect(evenTimes(510, 2, 210, 30)).toEqual([
      { start: 510, end: 540 },
      { start: 750, end: 780 }
    ])
  })
})

describe('several times a day', () => {
  const meal: TimeBlock = { id: 'm', title: 'Meal', emoji: '🍎', color: 'red-mid', weekday: 0, start: 480, end: 500, schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4, 5, 6] }, folder: 'C:\\x', countsAsLesson: true }
  let n = 0
  const newId = () => `n${++n}`

  const { blocks } = withDayTimes([meal], meal, [
    { id: 'm', part: '', start: 480, end: 495 },
    { part: '', start: 720, end: 740 },
    { part: 'Snack', start: 900, end: 905 }
  ], newId)

  it('makes one block per time, numbered, each with its own time and length', () => {
    expect(blocks.map((b) => [shownTitle(b), b.start, b.end])).toEqual([
      ['Meal 1', 480, 495],
      ['Meal 2', 720, 740],
      ['Snack', 900, 905]
    ])
  })
  it('shares the group, schedule and look, but not the pinned folder', () => {
    const group = blocks[0].group
    expect(group).toBeDefined()
    expect(blocks.every((b) => b.group === group && b.title === 'Meal' && b.countsAsLesson && b.schedule?.kind === 'weekdays')).toBe(true)
    expect(blocks.filter((b) => b.folder)).toHaveLength(1)
  })
  it('opened again, changes the others and removes the times taken off', () => {
    const [first, second, third] = blocks
    const later = { ...first, color: 'blue-mid' }
    const result = withDayTimes(blocks, later, [
      { id: first.id, part: '', start: 480, end: 495 },
      { id: third.id, part: 'Snack', start: 930, end: 940 }
    ], newId)
    expect(result.removed).toEqual([second.id])
    expect(result.blocks.map((b) => [shownTitle(b), b.start, b.color])).toEqual([
      ['Meal 1', 480, 'blue-mid'],
      ['Snack', 930, 'blue-mid']
    ])
  })
  it('back to one time, the group ends', () => {
    const result = withDayTimes(blocks, blocks[0], [{ id: blocks[0].id, part: '', start: 480, end: 495 }], newId)
    expect(result.blocks).toHaveLength(1)
    expect(result.blocks[0].group).toBeUndefined()
    expect(result.blocks[0].part).toBeUndefined()
  })
  it('numbered names follow the preset’s new name', () => {
    const renamed = followPreset(blocks, 'Meal', { title: 'Food', emoji: '🍎' })
    expect(renamed.map(shownTitle)).toEqual(['Food 1', 'Food 2', 'Snack'])
  })
})

describe('breaks inside a block', () => {
  const breaks = [
    { title: 'Lunch', start: 240, minutes: 30 },
    { title: 'Meal break', start: 120, minutes: 15 }
  ]
  it('sit at their time of day, in order, wherever the block is', () => {
    expect(breaksIn(breaks, 480, 960)).toEqual([
      { title: 'Meal break', start: 600, end: 615 },
      { title: 'Lunch', start: 720, end: 750 }
    ])
    // Dragged two hours later: the breaks come along.
    expect(breaksIn(breaks, 600, 1080).map((b) => b.start)).toEqual([720, 840])
  })
  it('are cut to a shorter block, and left out past its end', () => {
    expect(breaksIn(breaks, 480, 730)).toEqual([
      { title: 'Meal break', start: 600, end: 615 },
      { title: 'Lunch', start: 720, end: 730 }
    ])
    expect(breaksIn(breaks, 480, 590)).toEqual([])
    expect(breaksIn(undefined, 480, 960)).toEqual([])
  })
})

describe('spreadFrom', () => {
  const t = (start: number, id: string) => ({ id, start, end: start + 30 })
  it('puts the others after this one', () => {
    const own = t(510, 'own')
    expect(spreadFrom([t(900, 'b'), own, t(700, 'a')], own, 210, 30, 'after').map((x) => [x.id, x.start])).toEqual([
      ['own', 510],
      ['a', 750],
      ['b', 990]
    ])
  })
  it('puts the others before this one, so it is the last: meals 4 hours apart up to 21:30', () => {
    const own = t(21 * 60 + 30, 'own')
    const list = [own, t(22 * 60, 'b'), t(22 * 60 + 30, 'c'), t(23 * 60, 'd'), t(23 * 60 + 30, 'e')]
    expect(spreadFrom(list, own, 210, 30, 'before').map((x) => x.start / 60)).toEqual([5.5, 9.5, 13.5, 17.5, 21.5])
  })
  it('leaves out times before midnight, and keeps this one', () => {
    const own = t(120, 'own')
    expect(spreadFrom([t(0, 'a'), own], own, 210, 30, 'before').map((x) => x.id)).toEqual(['own'])
  })
})

describe('several times a day, some moved "from now on"', () => {
  // Meal 1 and Meal 2 were dragged earlier from the week of 23 Nov on: their earlier weeks are split off, sharing a series.
  const look = { title: 'Meal', emoji: '🍎', color: 'red-mid', weekday: 1, group: 'g' }
  const blocks: TimeBlock[] = [
    { ...look, id: 'm1old', part: 'Meal 1', start: 570, end: 600, series: 'm1old', schedule: { kind: 'weekdays', weekdays: [1], until: '2026-11-21' } },
    { ...look, id: 'm1', part: 'Meal 1', start: 540, end: 570, series: 'm1old', schedule: { kind: 'weekdays', weekdays: [1], from: '2026-11-22' } },
    { ...look, id: 'm2old', part: 'Meal 2', start: 810, end: 840, series: 'm2old', schedule: { kind: 'weekdays', weekdays: [1], until: '2026-11-21' } },
    { ...look, id: 'm2', part: 'Meal 2', start: 780, end: 840, series: 'm2old', schedule: { kind: 'weekdays', weekdays: [1], from: '2026-11-22' } },
    { ...look, id: 'm3', part: 'Meal 3', start: 1050, end: 1080 },
    { ...look, id: 'm4', part: 'Meal 4', start: 1290, end: 1320 }
  ]

  it('the dialog lists each time once, as it is on the clicked date', () => {
    expect(timesOfDay(blocks, blocks[1], '2026-11-24').map((b) => b.id)).toEqual(['m1', 'm2', 'm3', 'm4'])
    expect(timesOfDay(blocks, blocks[0], '2026-11-17').map((b) => b.id)).toEqual(['m1old', 'm2old', 'm3', 'm4'])
  })

  it('saving the four times keeps their earlier weeks and their names', () => {
    const times = timesOfDay(blocks, blocks[1], '2026-11-24').map((b) => ({ id: b.id, part: '', start: b.start, end: b.end }))
    const { blocks: out, removed } = withDayTimes(blocks, blocks[1], times, () => 'new')
    expect(removed).toEqual([])
    expect(out.map((b) => [b.id, shownTitle(b), b.start])).toEqual([
      ['m1old', 'Meal 1', 570],
      ['m1', 'Meal 1', 540],
      ['m2old', 'Meal 2', 810],
      ['m2', 'Meal 2', 780],
      ['m3', 'Meal 3', 1050],
      ['m4', 'Meal 4', 1290]
    ])
  })

  it('taking a time off removes its earlier weeks too', () => {
    const times = timesOfDay(blocks, blocks[1], '2026-11-24').filter((b) => b.id !== 'm2').map((b) => ({ id: b.id, part: '', start: b.start, end: b.end }))
    expect(withDayTimes(blocks, blocks[1], times, () => 'new').removed).toEqual(['m2old', 'm2'])
  })

  it('Mon–Fri on Meal 1 puts every meal on Mon–Fri at its own time, under its own name', () => {
    // As the block dialog saves it: the opened time, then the others, then the times themselves.
    const workDays = { kind: 'weekdays' as const, weekdays: [0, 1, 2, 3, 4] }
    const cut = '2026-11-23'
    let n = 0
    const newId = () => `x${++n}`
    const edited = { ...blocks[1], schedule: workDays }
    let base = rescheduleFrom(blocks, [], edited, cut, [], newId).blocks
    const times = timesOfDay(blocks, blocks[1], '2026-11-24').map((b) => ({ id: b.id, part: '', start: b.start, end: b.end }))
    for (const t of times.filter((t) => t.id !== edited.id)) {
      const other = base.find((b) => b.id === t.id)!
      base = rescheduleFrom(base, [], { ...other, weekday: 0, schedule: workDays }, cut, [], newId).blocks.map((b) => (b.id === other.id && !b.series ? { ...b, series: b.id } : b))
    }
    const own = base.find((b) => b.id === edited.id)!
    const out = withDayTimes(base, own, times, newId).blocks
    const shown = (date: string) => classesInWeek(out, [], [], [date]).map((c) => `${shownTitle(c.block)} ${c.start}`).sort()
    expect(shown('2026-11-25')).toEqual(['Meal 1 540', 'Meal 2 780', 'Meal 3 1050', 'Meal 4 1290'])
    expect(shown('2026-11-27')).toEqual(['Meal 1 540', 'Meal 2 780', 'Meal 3 1050', 'Meal 4 1290'])
    expect(shown('2026-11-17')).toEqual(['Meal 1 570', 'Meal 2 810', 'Meal 3 1050', 'Meal 4 1290'])
  })
})
