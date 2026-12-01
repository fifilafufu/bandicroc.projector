import { describe, expect, it } from 'vitest'
import { showsAsBreak } from '../shared/blocks'
import { breakBlocks, classesInWeek, insideKeys } from '../shared/classes'
import { timeSpent } from '../shared/timeSpent'
import type { BlockPreset, TimeBlock } from '../shared/types'

const DAY = '2026-11-05'
const block = (id: string, title: string, start: number, end: number, patch: Partial<TimeBlock> = {}): TimeBlock => ({ id, title, emoji: '', color: '#000', weekday: 3, start, end, ...patch })
const work = block('w', 'Work', 9 * 60, 17 * 60)
const lunch = block('m1', 'Meal', 12 * 60, 12 * 60 + 30)
const dinner = block('m2', 'Meal', 19 * 60, 19 * 60 + 30)
const meal: BlockPreset = { id: 'p', title: 'Meal', emoji: '🍎', color: '#000', minutes: 30, countsAsLesson: false, asBreak: true }
const classes = (blocks: TimeBlock[]) => classesInWeek(blocks, [], [], [DAY])

describe('showsAsBreak', () => {
  it('follows the preset unless the block sets its own', () => {
    expect(showsAsBreak(lunch, [meal])).toBe(true)
    expect(showsAsBreak({ ...lunch, asBreak: false }, [meal])).toBe(false)
    expect(showsAsBreak(work, [meal])).toBe(false)
  })
})

describe('breakBlocks', () => {
  const asBreak = (presets: BlockPreset[]) => (c: { block: TimeBlock }) => showsAsBreak(c.block, presets)
  it('puts a meal inside work into work, and leaves one outside as a block', () => {
    const hosts = breakBlocks(classes([work, lunch, dinner]), asBreak([meal]))
    expect([...hosts.keys()]).toEqual([`w:${DAY}`])
    expect([...insideKeys(hosts)]).toEqual([`m1:${DAY}`])
  })
  it('picks the shortest block around it, never one shorter than it', () => {
    const lessons = block('l', 'Lessons', 11 * 60, 13 * 60)
    expect([...breakBlocks(classes([work, lessons, lunch]), asBreak([meal])).keys()]).toEqual([`l:${DAY}`])
    const short = block('s', 'Call', 12 * 60, 12 * 60 + 30)
    expect(breakBlocks(classes([short, lunch]), asBreak([meal])).size).toBe(0)
  })
  it('keeps two meals as bands in a cancelled Work, and a cancelled meal out of it', () => {
    const snack = block('m3', 'Meal', 14 * 60, 14 * 60 + 30)
    const cancelled = classesInWeek([work, lunch, snack], [{ blockId: 'w', date: DAY, cancelled: true }], [], [DAY])
    expect([...insideKeys(breakBlocks(cancelled, asBreak([meal])))].sort()).toEqual([`m1:${DAY}`, `m3:${DAY}`])
    const mealOff = classesInWeek([work, lunch], [{ blockId: 'm1', date: DAY, cancelled: true }], [], [DAY])
    expect(breakBlocks(mealOff, asBreak([meal])).size).toBe(0)
  })
  it('does nothing when the meal does not show as a break', () => {
    expect(breakBlocks(classes([work, lunch]), asBreak([{ ...meal, asBreak: false }])).size).toBe(0)
  })
})

describe('Time per block with a block shown as a break', () => {
  it('takes the meal out of work, and counts the meal itself', () => {
    const rows = timeSpent([work, lunch, dinner], [], [], [meal], [DAY])
    expect(rows.find((r) => r.title === 'Work')?.planned).toBe(7 * 60 + 30)
    expect(rows.find((r) => r.title === 'Meal')?.planned).toBe(60)
  })
  it('works the same when the meal came first and only the block (no preset) is set to show as a break', () => {
    const own = { ...lunch, asBreak: true, order: 0 }
    const later = { ...work, order: 1 }
    const rows = timeSpent([own, later], [], [], [], [DAY])
    expect(rows.find((r) => r.title === 'Work')?.planned).toBe(7 * 60 + 30)
    expect([...insideKeys(breakBlocks(classes([own, later]), (c) => showsAsBreak(c.block, [])))]).toEqual([`m1:${DAY}`])
  })
})

describe('a block inside another that is just a guide', () => {
  // Art 10:00–12:30 with Chores 10:00–10:30 and Exam prep 11:30–12:30 drawn inside it.
  const art = block('a', 'Art', 600, 750)
  const chores = block('c', 'Chores', 600, 630, { asBreak: true, guide: true, countsAsLesson: false })
  const prep = block('e', 'Exam prep', 690, 750, { asBreak: true, guide: true, countsAsLesson: true })

  it('keeps its time in the longer block and counts none of its own', () => {
    const rows = timeSpent([art, chores, prep], [], [], [], [DAY])
    expect(rows.find((r) => r.title === 'Art')?.planned).toBe(150)
    expect(rows.map((r) => r.title)).toEqual(['Art'])
  })

  it('still shows as a band in it', () => {
    expect([...insideKeys(breakBlocks(classes([art, chores, prep]), (c) => showsAsBreak(c.block, [])))].sort()).toEqual([`c:${DAY}`, `e:${DAY}`])
  })

  it('leaves a real break beside it as it was', () => {
    const rows = timeSpent([art, { ...chores, guide: false }, prep], [], [], [], [DAY])
    expect(rows.find((r) => r.title === 'Art')?.planned).toBe(120)
    expect(rows.find((r) => r.title === 'Chores')?.planned).toBe(30)
    expect(rows.find((r) => r.title === 'Exam prep')).toBeUndefined()
  })

  it('counts its own time when it stands alone, inside no longer block', () => {
    expect(timeSpent([prep], [], [], [], [DAY]).find((r) => r.title === 'Exam prep')?.planned).toBe(60)
  })
})
