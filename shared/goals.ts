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

const GOALS_KIND = 'bandicroc-goals'
const GOALS_VERSION = 1

export interface GoalsFile {
  kind: typeof GOALS_KIND
  version: typeof GOALS_VERSION
  goals: Goal[]
}

export const makeGoalsFile = (goals: Goal[]): GoalsFile => ({ kind: GOALS_KIND, version: GOALS_VERSION, goals })

const isMinute = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 24 * 60

function isGoal(g: unknown): g is Goal {
  if (typeof g !== 'object' || g === null) return false
  const { id, title, date, highPriority, start, end } = g as Record<string, unknown>
  const timed = start !== undefined || end !== undefined
  return (
    typeof id === 'string' &&
    typeof title === 'string' &&
    title.trim() !== '' &&
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    (highPriority === undefined || typeof highPriority === 'boolean') &&
    (!timed || (isMinute(start) && isMinute(end) && start < end))
  )
}

/** The goals in a file's text. Null if it isn't a goals file, so a wrong file never touches them. */
export function readGoalsFile(text: string): Goal[] | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof file !== 'object' || file === null) return null
  const { kind, version, goals } = file as Record<string, unknown>
  if (kind !== GOALS_KIND || version !== GOALS_VERSION || !Array.isArray(goals) || !goals.every(isGoal)) return null
  return goals.map((g) => ({ id: g.id, title: g.title.trim(), date: g.date, highPriority: g.highPriority === true, ...(g.start !== undefined && { start: g.start, end: g.end }) }))
}

const sameGoal = (a: Goal, b: Goal): boolean => a.date === b.date && a.title.trim().toLowerCase() === b.title.trim().toLowerCase()

/**
 * Goals from a file in place of mine, or added after them. Add skips one I already have (same name and date) and gives
 * a new id to one whose id is taken, so it never attaches to my blocks. Replace keeps the file's ids: a goal of mine
 * that comes back with its id stays the goal its blocks end at, and they follow its date; blocks ending at a goal that
 * goes keep their end date, as when it's deleted.
 */
export function mergeGoals(mine: Goal[], incoming: Goal[], blocks: TimeBlock[], mode: 'replace' | 'add'): { goals: Goal[]; blocks: TimeBlock[] } {
  const unique = incoming.filter((g, i) => incoming.findIndex((o) => o.id === g.id || sameGoal(o, g)) === i)
  if (mode === 'add') {
    const ids = new Set(mine.map((g) => g.id))
    const added = unique.filter((g) => !mine.some((m) => sameGoal(m, g))).map((g) => (ids.has(g.id) ? { ...g, id: crypto.randomUUID() } : g))
    return { goals: [...mine, ...added], blocks }
  }
  let next = blocks
  for (const gone of mine.filter((m) => !unique.some((g) => g.id === m.id))) next = releaseGoal(next, gone.id)
  for (const kept of unique.filter((g) => mine.some((m) => m.id === g.id))) next = followGoal(next, kept)
  return { goals: unique, blocks: next }
}
