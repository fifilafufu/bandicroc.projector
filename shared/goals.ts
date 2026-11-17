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

/** "2h 15 min", "45 min", "3h". */
function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h === 0 ? `${m} min` : m === 0 ? `${h}h` : `${h}h ${m} min`
}

/**
 * The countdown to a goal: days left, and on its day the hours and minutes to its start when it has times
 * ("Now, 45 min to go" while it's on). `minuteNow` is the minute of the day today.
 */
export function daysLeftText(goal: Pick<Goal, 'date' | 'start' | 'end'>, today: string, minuteNow?: number): string {
  const days = daysUntil(goal.date, today)
  if (days !== 0) return days === 1 ? '1 day left' : `${days} days left`
  if (goal.start === undefined || minuteNow === undefined) return 'Today'
  if (minuteNow < goal.start) return `${hoursText(goal.start - minuteNow)} left`
  return `Now, ${hoursText(Math.max(1, (goal.end ?? goal.start) - minuteNow))} to go`
}

/** A goal is over when its day is, or on its day once its end time has come. */
export function goalOver(goal: Goal, today: string, minuteNow?: number): boolean {
  if (goal.date !== today) return goal.date < today
  const end = goal.end ?? goal.start
  return end !== undefined && minuteNow !== undefined && minuteNow >= end
}

/** Goals still to come, nearest first (on the same day, the earlier time first). */
export function upcomingGoals(goals: Goal[], today: string, minuteNow?: number): Goal[] {
  return goals
    .filter((g) => !goalOver(g, today, minuteNow))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? DAY_END) - (b.start ?? DAY_END) || a.title.localeCompare(b.title))
}
const DAY_END = 24 * 60

/** Goals that are over, latest first. */
export function passedGoals(goals: Goal[], today: string, minuteNow?: number): Goal[] {
  return goals.filter((g) => goalOver(g, today, minuteNow)).sort((a, b) => b.date.localeCompare(a.date) || (b.start ?? 0) - (a.start ?? 0))
}

/** The goals with a countdown: the nearest one, then the other high-priority ones. */
export function goalsToShow(goals: Goal[], today: string, minuteNow?: number): Goal[] {
  const [nearest, ...others] = upcomingGoals(goals, today, minuteNow)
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

/**
 * A plan's blocks, set to go with my goals instead of the plan's: a block ending at one of my goals follows it, and a
 * block ending at a goal I don't have keeps ending on that goal's date.
 */
export function blocksWithMyGoals(blocks: TimeBlock[], planGoals: Goal[], mine: Goal[]): TimeBlock[] {
  let next = blocks
  for (const goal of planGoals) {
    const my = mine.find((g) => g.id === goal.id)
    next = my ? followGoal(next, my) : releaseGoal(next, goal.id)
  }
  // Ending at a goal that is in neither: it ends on the date it has.
  const known = new Set([...planGoals, ...mine].map((g) => g.id))
  for (const b of next) if (b.schedule?.untilGoal && !known.has(b.schedule.untilGoal)) next = releaseGoal(next, b.schedule.untilGoal)
  return next
}

export type PlanGoalsMode = 'keep' | 'merge' | 'replace'

/**
 * The goals and blocks a plan brings in. Keep: my goals stay and the plan's are left out. Merge: my goals stay and the
 * plan's I don't have are added (the same name on the same date counts as one). Replace: the plan's goals only.
 * A block ending at a goal follows the goal it ends up with, or keeps that date when its goal is left out.
 */
export function planGoals(blocks: TimeBlock[], planGoals: Goal[], mine: Goal[], mode: PlanGoalsMode): { goals: Goal[]; blocks: TimeBlock[] } {
  if (mode === 'replace') return { goals: planGoals, blocks }
  if (mode === 'keep') return { goals: mine, blocks: blocksWithMyGoals(blocks, planGoals, mine) }
  // The plan's goal ids as they end up: one I have already is mine; a new one keeps its id unless I use it for another.
  const ids = new Set(mine.map((g) => g.id))
  const map = new Map<string, string>()
  const added: Goal[] = []
  for (const g of planGoals) {
    if (map.has(g.id)) continue
    const same = mine.find((m) => sameGoal(m, g)) ?? added.find((a) => sameGoal(a, g))
    if (same) map.set(g.id, same.id)
    else {
      const id = ids.has(g.id) ? crypto.randomUUID() : g.id
      ids.add(id)
      map.set(g.id, id)
      added.push({ ...g, id })
    }
  }
  const goals = [...mine, ...added]
  const renamed = blocks.map((b) => {
    const to = b.schedule?.untilGoal && map.get(b.schedule.untilGoal)
    return to ? { ...b, schedule: { ...b.schedule!, untilGoal: to } } : b
  })
  return { goals, blocks: blocksWithMyGoals(renamed, goals, goals) }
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
  const { id, title, date, highPriority, start, end, file } = g as Record<string, unknown>
  const timed = start !== undefined || end !== undefined
  return (
    typeof id === 'string' &&
    typeof title === 'string' &&
    title.trim() !== '' &&
    typeof date === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    (highPriority === undefined || typeof highPriority === 'boolean') &&
    (file === undefined || typeof file === 'string') &&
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
  return goals.map((g) => ({ id: g.id, title: g.title.trim(), date: g.date, highPriority: g.highPriority === true, ...(g.start !== undefined && { start: g.start, end: g.end }), ...(g.file && { file: g.file }) }))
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
