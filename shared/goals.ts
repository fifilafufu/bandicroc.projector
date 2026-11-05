import { timeLabel } from './blocks'
import { addDays } from './classes'
import type { Goal, TimeBlock } from './types'
import { weekdayOf } from './week'

const utcDay = (date: string): number => {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

/** Whole days from `today` to `date`. */
export const daysUntil = (date: string, today: string): number => Math.round((utcDay(date) - utcDay(today)) / 86400000)

export function daysLeftText(date: string, today: string): string {
  const days = daysUntil(date, today)
  return days === 0 ? 'Today' : days === 1 ? '1 day left' : `${days} days left`
}

/** Goals still to come, nearest first. A goal counts until its day is over. */
export function upcomingGoals(goals: Goal[], today: string): Goal[] {
  return goals.filter((g) => g.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}

/** Goals that are over, latest first. */
export function passedGoals(goals: Goal[], today: string): Goal[] {
  return goals.filter((g) => g.date < today).sort((a, b) => b.date.localeCompare(a.date))
}

/** The goals with a countdown: the nearest one, then the other high-priority ones. */
export function goalsToShow(goals: Goal[], today: string): Goal[] {
  const [nearest, ...others] = upcomingGoals(goals, today)
  return nearest ? [nearest, ...others.filter((g) => g.highPriority)] : []
}

/** 09:00–12:00, or nothing for a goal without times. */
export function goalTimeText({ start, end }: Goal): string {
  return start === undefined || end === undefined ? '' : `${timeLabel(start)}–${timeLabel(end)}`
}

/** The goals with times in a week, as the calendar shows them. */
export function goalsInWeek(goals: Goal[], weekDates: string[]): { goal: Goal; weekday: number; start: number; end: number }[] {
  return goals.flatMap((goal) => {
    const { start, end } = goal
    return weekDates.includes(goal.date) && start !== undefined && end !== undefined ? [{ goal, weekday: weekdayOf(goal.date), start, end }] : []
  })
}

/** The goals with this one added, or changed where it was. */
export function withGoal(goals: Goal[], goal: Goal): Goal[] {
  return goals.some((g) => g.id === goal.id) ? goals.map((g) => (g.id === goal.id ? goal : g)) : [...goals, goal]
}

/** Blocks ending at this goal take its date and its start. */
export function followGoal(blocks: TimeBlock[], goal: Goal): TimeBlock[] {
  return blocks.map((b) => {
    if (b.schedule?.untilGoal !== goal.id) return b
    const { untilStart: _start, ...schedule } = b.schedule
    return { ...b, schedule: { ...schedule, until: goal.date, ...(goal.start !== undefined && { untilStart: goal.start }) } }
  })
}

/** Blocks ending at a deleted goal keep the classes they had, so they keep ending on its date or the day before. */
export function releaseGoal(blocks: TimeBlock[], goalId: string): TimeBlock[] {
  return blocks.map((b) => {
    if (b.schedule?.untilGoal !== goalId) return b
    const { untilGoal: _goal, untilStart, ...schedule } = b.schedule
    const lastDayGone = untilStart !== undefined && b.end > untilStart && schedule.until !== undefined
    return { ...b, schedule: { ...schedule, ...(lastDayGone && { until: addDays(schedule.until!, -1) }) } }
  })
}
