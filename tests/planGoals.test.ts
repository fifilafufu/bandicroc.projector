import { describe, expect, it } from 'vitest'
import { blocksWithMyGoals, planGoals } from '../shared/goals'
import type { Goal, TimeBlock } from '../shared/types'

const goal = (id: string, date: string, start?: number): Goal => ({ id, title: id, date, highPriority: false, ...(start !== undefined && { start }) })
const block = (id: string, untilGoal?: string, until?: string, untilStart?: number): TimeBlock => ({
  id,
  title: id,
  emoji: '',
  color: 'blue-mid',
  weekday: 0,
  start: 600,
  end: 660,
  schedule: { kind: 'weekdays', weekdays: [0], ...(until && { until }), ...(untilGoal && { untilGoal }), ...(untilStart !== undefined && { untilStart }) }
})

describe('a plan imported with my goals kept', () => {
  it('a block ending at a goal I also have follows my goal', () => {
    const [b] = blocksWithMyGoals([block('a', 'g1', '2026-12-01')], [goal('g1', '2026-12-01')], [goal('g1', '2026-12-20', 540)])
    expect(b.schedule).toMatchObject({ untilGoal: 'g1', until: '2026-12-20', untilStart: 540 })
  })

  it('a block ending at a goal I don’t have keeps its end date, without the goal', () => {
    const [b] = blocksWithMyGoals([block('a', 'g2', '2026-12-01')], [goal('g2', '2026-12-01')], [goal('g1', '2026-12-20')])
    expect(b.schedule?.untilGoal).toBeUndefined()
    expect(b.schedule?.until).toBe('2026-12-01')
  })

  it('a goal at a time takes its last day off, as deleting that goal would', () => {
    const [b] = blocksWithMyGoals([block('a', 'g2', '2026-12-01', 600)], [goal('g2', '2026-12-01', 600)], [])
    expect(b.schedule?.until).toBe('2026-11-30')
  })

  it('Replace takes the plan’s goals and blocks as they are', () => {
    const blocks = [block('a', 'g2', '2026-12-01')]
    const out = planGoals(blocks, [goal('g2', '2026-12-01')], [goal('g1', '2026-12-20')], 'replace')
    expect(out.goals.map((g) => g.id)).toEqual(['g2'])
    expect(out.blocks).toEqual(blocks)
  })

  it('Merge adds the plan’s new goals, counts the same name and date once, and keeps blocks on their goal', () => {
    const mine = [{ ...goal('m1', '2026-12-20'), title: 'Finals' }]
    const plan = [{ ...goal('p1', '2026-12-20'), title: 'finals ' }, goal('p2', '2027-01-10')]
    const out = planGoals([block('a', 'p1', '2026-12-20'), block('b', 'p2', '2027-01-10')], plan, mine, 'merge')
    expect(out.goals.map((g) => g.id)).toEqual(['m1', 'p2'])
    expect(out.blocks[0].schedule?.untilGoal).toBe('m1')
    expect(out.blocks[1].schedule?.untilGoal).toBe('p2')
  })

  it('Merge gives a new goal a new id when mine already uses it, and its blocks follow', () => {
    const out = planGoals([block('a', 'g1', '2027-02-01')], [goal('g1', '2027-02-01')], [goal('g1', '2026-12-20')], 'merge')
    expect(out.goals).toHaveLength(2)
    const added = out.goals[1]
    expect(added.id).not.toBe('g1')
    expect(out.blocks[0].schedule).toMatchObject({ untilGoal: added.id, until: '2027-02-01' })
  })

  it('blocks without a goal stay as they are', () => {
    const plain = block('a', undefined, '2026-12-01')
    expect(blocksWithMyGoals([plain], [goal('g1', '2026-12-01')], [])).toEqual([plain])
  })
})
