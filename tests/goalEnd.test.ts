import { describe, expect, it } from 'vitest'
import { classDates, moveFrom, scheduleText } from '../shared/classes'
import { followGoal, releaseGoal } from '../shared/goals'
import type { Goal, TimeBlock } from '../shared/types'

// Fridays. The goal is on the last one, from 8:00 to 10:00.
const GOAL_DAY = '2026-11-20'
const goal: Goal = { id: 'g', title: 'Matura', date: GOAL_DAY, highPriority: false, start: 480, end: 600 }
const block = (start: number, end: number): TimeBlock => ({
  id: 'b',
  title: 'History',
  emoji: '',
  color: 'blue-mid',
  weekday: 4,
  start,
  end,
  schedule: { kind: 'weekdays', weekdays: [4], until: GOAL_DAY, untilGoal: 'g' }
})
const synced = (start: number, end: number, to = goal) => followGoal([block(start, end)], to)[0]
const dates = (b: TimeBlock) => classDates(b, [], '2026-11-01', '2026-12-31')

describe('a block ending at a goal with times', () => {
  it('has no class during the goal', () => {
    expect(dates(synced(540, 600))).toEqual(['2026-11-06', '2026-11-13'])
  })
  it('has no class that only starts before the goal and runs into it', () => {
    expect(dates(synced(450, 510))).toEqual(['2026-11-06', '2026-11-13'])
  })
  it('has no class after the goal', () => {
    expect(dates(synced(660, 720))).toEqual(['2026-11-06', '2026-11-13'])
  })
  it('keeps a class that is over when the goal starts', () => {
    expect(dates(synced(420, 480))).toEqual(['2026-11-06', '2026-11-13', GOAL_DAY])
  })
  it('keeps every class on a goal without times', () => {
    expect(dates(synced(540, 600, { ...goal, start: undefined, end: undefined }))).toEqual(['2026-11-06', '2026-11-13', GOAL_DAY])
  })
  it('follows a change of the goal’s time', () => {
    const later = followGoal([synced(540, 600)], { ...goal, start: 720, end: 780 })[0]
    expect(dates(later)).toContain(GOAL_DAY)
  })
  it('follows a change of the block’s time', () => {
    expect(dates({ ...synced(540, 600), start: 420, end: 480 })).toContain(GOAL_DAY)
  })
  it('works on the other schedules', () => {
    const everyDay: TimeBlock = { ...block(540, 600), schedule: { kind: 'every', days: 1, from: '2026-11-19', until: GOAL_DAY, untilGoal: 'g' } }
    expect(classDates(followGoal([everyDay], goal)[0], [], '2026-11-19', '2026-11-30')).toEqual(['2026-11-19'])
    const weeks: TimeBlock = { ...block(540, 600), schedule: { kind: 'weeks', weeks: 1, from: '2026-11-13', until: GOAL_DAY, untilGoal: 'g' } }
    expect(classDates(followGoal([weeks], goal)[0], [], '2026-11-01', '2026-11-30')).toEqual(['2026-11-13'])
  })
  it('counts the classes that are left', () => {
    const { schedule, end } = synced(540, 600)
    expect(scheduleText(schedule!, [], '2026-11-06', end)).toContain('2 classes')
  })
})

describe('a deleted goal', () => {
  it('leaves the block with the classes it had', () => {
    const released = releaseGoal([synced(540, 600)], 'g')[0]
    expect(released.schedule).toEqual({ kind: 'weekdays', weekdays: [4], until: '2026-11-19' })
    expect(dates(released)).toEqual(['2026-11-06', '2026-11-13'])
  })
  it('keeps a class that was over before the goal', () => {
    expect(dates(releaseGoal([synced(420, 480)], 'g')[0])).toContain(GOAL_DAY)
  })
})

describe('a split block', () => {
  it('only keeps the goal on the later part', () => {
    const { blocks, moved } = moveFrom(synced(540, 600), [], [], '2026-11-13', { days: 0, start: 540, end: 600 }, undefined, () => 'new')
    expect(blocks[0].schedule?.untilStart).toBeUndefined()
    expect(moved.schedule?.untilStart).toBe(480)
  })
})
