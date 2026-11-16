import { describe, expect, it } from 'vitest'
import { renumberGroups } from '../shared/blocks'
import type { TimeBlock } from '../shared/types'

const meal = (id: string, part: string, start: number, extra: Partial<TimeBlock> = {}): TimeBlock => ({ id, title: 'Meal', emoji: '', color: 'green', weekday: 0, start, end: start + 30, group: 'g', part, ...extra })

describe('times of a day left after one was deleted', () => {
  it('are numbered again in order, and a name of their own stays', () => {
    const left = [meal('a', 'Meal 1', 510), meal('b', 'Meal 2', 720), meal('d', 'Meal 4', 1140), meal('e', 'Supper', 1350)]
    expect(renumberGroups(left, new Set(['g'])).map((b) => b.part)).toEqual(['Meal 1', 'Meal 2', 'Meal 3', 'Supper'])
  })

  it('a time split by a drag keeps one number for both parts', () => {
    const left = [meal('a', 'Meal 1', 510), meal('c', 'Meal 3', 900), meal('c2', 'Meal 3', 960, { series: 'c' })]
    expect(renumberGroups(left, new Set(['g'])).map((b) => b.part)).toEqual(['Meal 1', 'Meal 2', 'Meal 2'])
  })

  it('end the group when one time is left', () => {
    const [only] = renumberGroups([meal('a', 'Meal 2', 720)], new Set(['g']))
    expect(only.group).toBeUndefined()
    expect(only.part).toBeUndefined()
  })
})
