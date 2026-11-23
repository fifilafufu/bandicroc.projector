import { breaksIn, countsAsLesson, showsAsBreak } from './blocks'
import { addDays, breakBlocks, classesInWeek, type CalendarClass } from './classes'
import type { BlockPreset, ClassRecord, TimeBlock } from './types'
import { weekdayOf } from './week'

export type TimePeriod = 'day' | 'week' | 'month'

/** The dates of the day, week (Monday first) or month that `anchor` is in. */
export function periodDates(period: TimePeriod, anchor: string): string[] {
  if (period === 'day') return [anchor]
  if (period === 'week') {
    const monday = addDays(anchor, -weekdayOf(anchor))
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  }
  const first = `${anchor.slice(0, 8)}01`
  const dates: string[] = []
  for (let d = first; d.slice(0, 7) === anchor.slice(0, 7); d = addDays(d, 1)) dates.push(d)
  return dates
}

/** The same kind of period, `steps` earlier or later. */
export function stepPeriod(period: TimePeriod, anchor: string, steps: number): string {
  if (period === 'day') return addDays(anchor, steps)
  if (period === 'week') return addDays(anchor, steps * 7)
  const [y, m] = anchor.split('-').map(Number)
  const month = new Date(y, m - 1 + steps, 1)
  return `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-01`
}

/** Time on one name of block in a period, in minutes. */
export interface TimeRow {
  title: string
  emoji: string
  color: string
  /** Planned: every block that isn't cancelled, without its breaks. */
  planned: number
  /** Its blocks have a circle to tick. */
  tickable: boolean
  /** Actual: from ticked started to ticked done, without the breaks in between; only blocks ticked done count. */
  actual: number
  /** Tickable blocks in the period, and how many of them are ticked done. */
  count: number
  done: number
}

const at = (date: string, minute: number): number => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, 0, minute).getTime()
}
const MINUTE = 60_000

/** Minutes of a class ticked done: from started (or the planned start when both ticks came within a minute) to done, without its breaks. */
export function actualMinutes(c: Pick<CalendarClass, 'block' | 'shownOn' | 'start' | 'end' | 'startedAt' | 'doneAt'>): number {
  if (!c.doneAt) return 0
  const done = Date.parse(c.doneAt)
  const started = c.startedAt ? Date.parse(c.startedAt) : NaN
  const from = Number.isFinite(started) && done - started >= MINUTE ? started : at(c.shownOn, c.start)
  if (!(done > from)) return 0
  const paused = breaksIn(c.block.breaks, c.start, c.end).reduce((sum, b) => sum + Math.max(0, Math.min(done, at(c.shownOn, b.end)) - Math.max(from, at(c.shownOn, b.start))), 0)
  return Math.round((done - from - paused) / MINUTE)
}

/** Planned and actual time per name of block on these dates, most planned first. */
export function timeSpent(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], presets: BlockPreset[], dates: string[]): TimeRow[] {
  if (dates.length === 0) return []
  const inPeriod = new Set(dates)
  const found = classesInWeek(blocks, records, daysOff, dates).filter((c) => inPeriod.has(c.shownOn) && !c.cancelled)
  // A block shown as a break inside a longer one counts as a break of it: the longer one leaves its time out.
  const hosts = breakBlocks(found, (c) => showsAsBreak(c.block, presets))
  const classes = found.map((c) => {
    const inside = hosts.get(c.key)
    if (!inside) return c
    const breaks = [...(c.block.breaks ?? []), ...inside.map((i) => ({ title: i.block.title, start: i.start - c.start, minutes: i.end - i.start }))]
    return { ...c, block: { ...c.block, breaks } }
  })
  const rows = new Map<string, TimeRow>()
  for (const c of classes) {
    const preset = presets.find((p) => p.title === c.block.title)
    const row = rows.get(c.block.title) ?? { title: c.block.title, emoji: preset?.emoji ?? c.block.emoji, color: preset?.color ?? c.block.color, planned: 0, tickable: false, actual: 0, count: 0, done: 0 }
    const breaks = breaksIn(c.block.breaks, c.start, c.end).reduce((sum, b) => sum + b.end - b.start, 0)
    row.planned += Math.max(0, c.end - c.start - breaks)
    if (countsAsLesson(c.block, presets)) {
      row.tickable = true
      row.count++
      if (c.doneAt) {
        row.done++
        row.actual += actualMinutes(c)
      }
    }
    rows.set(c.block.title, row)
  }
  return [...rows.values()].sort((a, b) => b.planned - a.planned || a.title.localeCompare(b.title))
}

/** "2 h 05 min", "45 min", "0 min". */
export function minutesText(minutes: number): string {
  const m = Math.round(minutes)
  const hours = Math.floor(m / 60)
  return hours === 0 ? `${m} min` : `${hours} h ${String(m % 60).padStart(2, '0')} min`
}
