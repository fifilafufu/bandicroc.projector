import { countsAsLesson } from './blocks'
import { addDays } from './classes'
import { actualMinutes, countedClasses, plannedMinutes } from './timeSpent'
import type { BlockPreset, ClassRecord, Goal, TimeBlock } from './types'
import { weekdayOf } from './week'

/** "2026-11" for the month a date like 2026-11-24 is in. */
export const monthOf = (date: string): string => date.slice(0, 7)

/** The month `steps` months after (or before) a month like 2026-11. */
export function stepMonth(month: string, steps: number): string {
  const [y, m] = month.split('-').map(Number)
  const at = new Date(y, m - 1 + steps, 1)
  return `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}`
}

/** Every date of a month like 2026-11, in order. */
export function monthDates(month: string): string[] {
  const dates: string[] = []
  for (let d = `${month}-01`; monthOf(d) === month; d = addDays(d, 1)) dates.push(d)
  return dates
}

/** The twelve months of the year view, from `first` on. */
export const yearMonths = (first: string): string[] => Array.from({ length: 12 }, (_, i) => stepMonth(first, i))

/** One block on a day of the year view: a short dash in its colour. */
export interface YearDash {
  key: string
  title: string
  emoji: string
  color: string
  start: number
  end: number
  /** It has a tick circle. */
  tickable: boolean
  done: boolean
}

/**
 * The blocks of each date as dashes, in time order: cancelled and removed blocks are left out, and so are blocks
 * shown as a break inside a longer block (they are part of that one). Dates before `beginsOn` get none.
 */
export function yearDashes(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], presets: BlockPreset[], dates: string[], beginsOn: string | null): Map<string, YearDash[]> {
  const counted = dates.filter((d) => !beginsOn || d >= beginsOn)
  const { classes, inside } = countedClasses(blocks, records, daysOff, presets, counted)
  const out = new Map<string, YearDash[]>()
  for (const c of classes) {
    if (inside.has(c.key)) continue
    const dash: YearDash = { key: c.key, title: c.block.title, emoji: c.block.emoji, color: c.block.color, start: c.start, end: c.end, tickable: countsAsLesson(c.block, presets), done: c.doneAt !== undefined }
    out.set(c.shownOn, [...(out.get(c.shownOn) ?? []), dash])
  }
  for (const dashes of out.values()) dashes.sort((a, b) => a.start - b.start || a.end - b.end)
  return out
}

export const WEEKDAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The plain facts under the year view. Every number counts as Time per block does. */
export interface YearOverview {
  /** The month with the most planned time, like 2026-11; null with nothing planned. */
  busiestMonth: { month: string; minutes: number } | null
  /** The weekday (0 for Monday) with the most planned time. */
  busiestWeekday: { weekday: number; minutes: number } | null
  /** The name of block ticked done most often. */
  mostDone: { title: string; emoji: string; done: number } | null
  /** Planned minutes of every block. */
  planned: number
  /** Actual minutes of the tickable blocks ticked done. */
  done: number
  /** Key dates in these months, and the next one from today on. */
  keyDates: number
  nextKeyDate: Goal | null
}

export function yearOverview(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], presets: BlockPreset[], goals: Goal[], dates: string[], beginsOn: string | null, today: string): YearOverview {
  const counted = dates.filter((d) => !beginsOn || d >= beginsOn)
  const { classes } = countedClasses(blocks, records, daysOff, presets, counted)
  const byMonth = new Map<string, number>()
  const byWeekday = new Map<number, number>()
  const doneBy = new Map<string, { title: string; emoji: string; done: number }>()
  let planned = 0
  let done = 0
  for (const c of classes) {
    const minutes = plannedMinutes(c)
    planned += minutes
    byMonth.set(monthOf(c.shownOn), (byMonth.get(monthOf(c.shownOn)) ?? 0) + minutes)
    byWeekday.set(weekdayOf(c.shownOn), (byWeekday.get(weekdayOf(c.shownOn)) ?? 0) + minutes)
    if (countsAsLesson(c.block, presets) && c.doneAt) {
      done += actualMinutes(c)
      const preset = presets.find((p) => p.title === c.block.title)
      const row = doneBy.get(c.block.title) ?? { title: c.block.title, emoji: preset?.emoji ?? c.block.emoji, done: 0 }
      row.done++
      doneBy.set(c.block.title, row)
    }
  }
  /** The entry with the largest value; ties go to the earliest (smallest) key. */
  const top = <K extends string | number>(map: Map<K, number>): [K, number] | null =>
    [...map.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] ?? null
  const month = top(byMonth)
  const weekday = top(byWeekday)
  const first = dates[0]
  const last = dates[dates.length - 1]
  const inYear = goals.filter((g) => g.date >= first && g.date <= last).sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0))
  return {
    busiestMonth: month && { month: month[0], minutes: month[1] },
    busiestWeekday: weekday && { weekday: weekday[0], minutes: weekday[1] },
    mostDone: [...doneBy.values()].sort((a, b) => b.done - a.done || a.title.localeCompare(b.title))[0] ?? null,
    planned,
    done,
    keyDates: inYear.length,
    nextKeyDate: inYear.find((g) => g.date >= today) ?? null
  }
}
