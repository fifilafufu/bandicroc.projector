import { describe, expect, it } from 'vitest'
import { BLOCK_PALETTES, blockColor, blockInk, contrast, goalColor, paletteAccent } from '../shared/colors'
import { goalsInWeek, goalTimeText } from '../shared/goals'
import type { Goal } from '../shared/types'

const WEEK = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
const timed: Goal = { id: 'a', title: 'Matura', date: '2026-11-05', highPriority: true, start: 540, end: 720 }
const allDay: Goal = { id: 'b', title: 'Holidays', date: '2026-11-05', highPriority: false }
const nextWeek: Goal = { ...timed, id: 'c', date: '2026-11-12' }

describe('goalsInWeek', () => {
  it('gives a goal with times its place in the week', () => {
    expect(goalsInWeek([timed], WEEK)).toEqual([{ goal: timed, weekday: 3, start: 540, end: 720 }])
  })
  it('leaves out a goal without times', () => {
    expect(goalsInWeek([allDay], WEEK)).toEqual([])
  })
  it('leaves out a goal of another week', () => {
    expect(goalsInWeek([nextWeek], WEEK)).toEqual([])
  })
})

describe('goalTimeText', () => {
  it('shows the times, or nothing without them', () => {
    expect(goalTimeText(timed)).toBe('09:00–12:00')
    expect(goalTimeText(allDay)).toBe('')
  })
})

describe('goalColor', () => {
  it('is the red of a palette of all colours', () => {
    for (const { name, family, fromTheme } of BLOCK_PALETTES) if (!family && !fromTheme) expect(goalColor(name)).toBe(blockColor('red-mid', name))
  })
  it('is the complement in a palette of one family, so it stands out', () => {
    for (const { name, family } of BLOCK_PALETTES) if (family) expect(goalColor(name)).toBe(paletteAccent(name).dark.accent)
  })
  it('has readable text', () => {
    for (const { name } of BLOCK_PALETTES) expect(contrast(goalColor(name), blockInk(goalColor(name))), name).toBeGreaterThanOrEqual(4.5)
  })
})
