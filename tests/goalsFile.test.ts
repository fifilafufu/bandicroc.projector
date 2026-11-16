import { describe, expect, it } from 'vitest'
import { makeGoalsFile, mergeGoals, readGoalsFile } from '../shared/goals'
import { makePresetsFile } from '../shared/presets'
import type { Goal, TimeBlock } from '../shared/types'

const finals: Goal = { id: 'g1', title: 'Finals', date: '2026-12-14', highPriority: true }
const matura: Goal = { id: 'g2', title: 'Matura', date: '2027-05-03', highPriority: false, start: 480, end: 720 }
const trip: Goal = { id: 'g3', title: 'Ski trip', date: '2027-02-01', highPriority: false }

/** A weekly block that ends at a goal. */
const endingAt = (goal: Goal): TimeBlock => ({
  id: `b-${goal.id}`,
  title: 'History',
  emoji: '',
  color: 'blue-mid',
  weekday: 0,
  start: 600,
  end: 690,
  schedule: { kind: 'weekdays', weekdays: [0], until: goal.date, untilGoal: goal.id }
})

const text = (value: unknown) => JSON.stringify(value)

describe('goals file', () => {
  it('reads back what was exported', () => {
    expect(readGoalsFile(text(makeGoalsFile([finals, matura])))).toEqual([finals, matura])
  })

  it('keeps the file that goes with a goal', () => {
    const homework: Goal = { id: 'g4', title: 'Homework', date: '2026-11-20', highPriority: false, file: 'D:\School\English\Worksheet 3.docx' }
    expect(readGoalsFile(JSON.stringify(makeGoalsFile([homework, trip])))).toEqual([homework, trip])
    expect(readGoalsFile(JSON.stringify(makeGoalsFile([{ ...homework, file: 5 as never }])))).toBeNull()
  })

  it('refuses a file that is not a goals file', () => {
    expect(readGoalsFile('not json')).toBeNull()
    expect(readGoalsFile(text(makePresetsFile([])))).toBeNull()
    expect(readGoalsFile(text({ kind: 'bandicroc-goals', version: 2, goals: [] }))).toBeNull()
  })

  it('refuses a file with a broken goal, so nothing half-imports', () => {
    const file = (goal: Record<string, unknown>) => text({ kind: 'bandicroc-goals', version: 1, goals: [finals, goal] })
    expect(readGoalsFile(file({ ...trip, title: '  ' }))).toBeNull()
    expect(readGoalsFile(file({ ...trip, date: '1 Feb 2027' }))).toBeNull()
    expect(readGoalsFile(file({ ...trip, start: 600 }))).toBeNull()
    expect(readGoalsFile(file({ ...trip, start: 700, end: 600 }))).toBeNull()
  })

  it('tidies what it reads: trimmed names, high priority off when missing', () => {
    const [goal] = readGoalsFile(text({ kind: 'bandicroc-goals', version: 1, goals: [{ id: 'x', title: ' Trip ', date: '2027-02-01' }] }))!
    expect(goal).toEqual({ id: 'x', title: 'Trip', date: '2027-02-01', highPriority: false })
  })
})

describe('importing goals', () => {
  it('adds only the goals I don’t have (same name and date), leaving blocks alone', () => {
    const blocks = [endingAt(finals)]
    const result = mergeGoals([finals], [{ ...finals, title: 'FINALS', id: 'other' }, trip], blocks, 'add')
    expect(result.goals).toEqual([finals, trip])
    expect(result.blocks).toBe(blocks)
  })

  it('gives an added goal a new id when its id is taken, so it never joins my blocks', () => {
    const result = mergeGoals([finals], [{ ...trip, id: 'g1' }], [], 'add')
    expect(result.goals[1].title).toBe('Ski trip')
    expect(result.goals[1].id).not.toBe('g1')
  })

  it('replaces my goals; a block ending at one that goes keeps its end date and lets go of it', () => {
    const result = mergeGoals([finals], [trip], [endingAt(finals)], 'replace')
    expect(result.goals).toEqual([trip])
    expect(result.blocks[0].schedule).toEqual({ kind: 'weekdays', weekdays: [0], until: finals.date })
  })

  it('keeps a goal that comes back with its id attached, and its blocks follow the new date', () => {
    const moved = { ...finals, date: '2026-12-21' }
    const result = mergeGoals([finals], [moved], [endingAt(finals)], 'replace')
    expect(result.blocks[0].schedule).toMatchObject({ untilGoal: 'g1', until: '2026-12-21' })
  })

  it('takes a doubled goal in the file only once', () => {
    expect(mergeGoals([], [trip, { ...trip }], [], 'replace').goals).toEqual([trip])
  })
})
