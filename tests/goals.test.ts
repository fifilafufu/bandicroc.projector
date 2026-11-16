import { describe, expect, it } from 'vitest'
import { classDates } from '../shared/classes'
import { daysLeftText, daysUntil, followGoal, goalsToShow, passedGoals, releaseGoal, upcomingGoals, withGoal } from '../shared/goals'
import type { Goal, TimeBlock } from '../shared/types'

const TODAY = '2026-11-05'
const goal = (id: string, date: string, highPriority = false): Goal => ({ id, title: id, date, highPriority })

const near = goal('near', '2026-11-15')
const far = goal('far', '2027-05-24')
const farHigh = { ...far, highPriority: true }
const passed = goal('passed', '2026-11-04', true)

const ending: TimeBlock = {
  id: 'b',
  title: 'History',
  emoji: '',
  color: 'blue-mid',
  weekday: 0,
  start: 600,
  end: 660,
  schedule: { kind: 'weekdays', weekdays: [0], until: '2026-11-16', untilGoal: 'near' }
}
const other: TimeBlock = { ...ending, id: 'o', schedule: { kind: 'weekdays', weekdays: [0], until: '2026-11-16' } }

describe('daysLeftText', () => {
  it('counts whole days', () => {
    expect(daysLeftText(near, TODAY)).toBe('10 days left')
    expect(daysLeftText({ date: '2026-11-06' }, TODAY)).toBe('1 day left')
    expect(daysLeftText({ date: TODAY }, TODAY, 600)).toBe('Today')
  })
  it('counts hours and minutes on the day of a goal with times', () => {
    const exam = { date: TODAY, start: 14 * 60, end: 14 * 60 + 30 }
    expect(daysLeftText(exam, TODAY, 11 * 60 + 45)).toBe('2h 15 min left')
    expect(daysLeftText(exam, TODAY, 12 * 60)).toBe('2h left')
    expect(daysLeftText(exam, TODAY, 13 * 60 + 50)).toBe('10 min left')
    expect(daysLeftText(exam, TODAY, 14 * 60 + 10)).toBe('Now, 20 min to go')
  })
})

describe('a goal with times, on its day', () => {
  const exam: Goal = { ...goal('exam', TODAY), start: 14 * 60, end: 14 * 60 + 30 }
  it('counts until its end time, then the next goal takes over', () => {
    expect(goalsToShow([near, exam], TODAY, 14 * 60 + 29)).toEqual([exam])
    expect(goalsToShow([near, exam], TODAY, 14 * 60 + 30)).toEqual([near])
    expect(passedGoals([exam], TODAY, 14 * 60 + 30)).toEqual([exam])
  })
  it('the earlier of two goals that day comes first', () => {
    const later: Goal = { ...goal('later', TODAY), start: 18 * 60, end: 19 * 60 }
    expect(upcomingGoals([later, exam], TODAY, 9 * 60)).toEqual([exam, later])
    expect(upcomingGoals([later, exam], TODAY, 15 * 60)).toEqual([later])
  })
  it('stays whole over the clock change', () => {
    expect(daysUntil('2027-03-29', '2027-03-27')).toBe(2)
    expect(daysUntil('2026-10-26', '2026-10-24')).toBe(2)
  })
})

describe('goalsToShow', () => {
  it('shows the nearest only when nothing else is high priority', () => {
    expect(goalsToShow([far, near], TODAY)).toEqual([near])
  })
  it('gives a high-priority goal its own count when it is not the nearest', () => {
    expect(goalsToShow([farHigh, near], TODAY)).toEqual([near, farHigh])
  })
  it('shows a goal that is both nearest and high priority once', () => {
    const both = { ...near, highPriority: true }
    expect(goalsToShow([both, far], TODAY)).toEqual([both])
  })
  it('leaves out a passed goal, even a high-priority one', () => {
    expect(goalsToShow([passed, near], TODAY)).toEqual([near])
    expect(goalsToShow([passed], TODAY)).toEqual([])
  })
  it('still counts a goal on its own day', () => {
    const today = goal('today', TODAY)
    expect(goalsToShow([today, near], TODAY)).toEqual([today])
  })
  it('is empty with no goals', () => {
    expect(goalsToShow([], TODAY)).toEqual([])
  })
})

describe('upcoming and passed', () => {
  it('splits the goals, nearest and latest first', () => {
    const older = goal('older', '2026-01-01')
    expect(upcomingGoals([far, passed, near, older], TODAY)).toEqual([near, far])
    expect(passedGoals([older, far, passed], TODAY)).toEqual([passed, older])
  })
})

describe('withGoal', () => {
  it('adds a new goal and changes one in its place', () => {
    expect(withGoal([near], far)).toEqual([near, far])
    expect(withGoal([near, far], { ...near, title: 'Finals' }).map((g) => g.title)).toEqual(['Finals', 'far'])
  })
})

describe('a block ending at a goal', () => {
  it('follows the goal when its date changes, and other blocks stay', () => {
    const [moved, stayed] = followGoal([ending, other], { ...near, date: '2026-11-30' })
    expect(moved.schedule?.until).toBe('2026-11-30')
    expect(stayed.schedule?.until).toBe('2026-11-16')
  })
  it('gets its classes up to the new date', () => {
    const count = (block: TimeBlock) => classDates(block, [], '2026-11-02', '2026-12-31').length
    expect(count(ending)).toBe(3)
    expect(count(followGoal([ending], { ...near, date: '2026-11-30' })[0])).toBe(5)
    expect(count(followGoal([ending], { ...near, date: '2026-11-09' })[0])).toBe(2)
  })
  it('keeps its end date when the goal is deleted', () => {
    const [released] = releaseGoal([ending], 'near')
    expect(released.schedule).toEqual({ kind: 'weekdays', weekdays: [0], until: '2026-11-16' })
  })
  it('leaves blocks of another goal alone', () => {
    expect(releaseGoal([ending], 'far')[0]).toBe(ending)
  })
})
