import { breaksIn, countsAsLesson, cutsTime, showsAsBreak } from './blocks'
import { addDays, breakBlocks, classesInWeek, insideKeys, type CalendarClass } from './classes'
import type { BlockPreset, ClassRecord, TimeBlock } from './types'
import { weekStartOf } from './series'
import { instantAt } from './clock'

export type TimePeriod = 'day' | 'week' | 'month'

/** The dates of the day, week (from the day weeks start on) or month that `anchor` is in. */
export function periodDates(period: TimePeriod, anchor: string): string[] {
  if (period === 'day') return [anchor]
  if (period === 'week') {
    const first = weekStartOf(anchor)
    return Array.from({ length: 7 }, (_, i) => addDays(first, i))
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
  /** Tickable blocks in the period, how many of them are ticked done, and how many are started but not yet done. */
  count: number
  done: number
  started: number
}

/** The instant of a minute of a date, on the app's clock (its time zone). */
const at = instantAt
const MINUTE = 60_000

/**
 * Minutes of a class ticked done: from started to done, without its breaks. When both ticks came within a minute it
 * counts from the planned start, and never past the planned end, so a block ticked done the next day (Done in the
 * viewer, say) counts as planned rather than all night.
 */
export function actualMinutes(c: Pick<CalendarClass, 'block' | 'shownOn' | 'start' | 'end' | 'startedAt' | 'doneAt'>): number {
  if (!c.doneAt) return 0
  const ticked = Date.parse(c.doneAt)
  const started = c.startedAt ? Date.parse(c.startedAt) : NaN
  const timed = Number.isFinite(started) && ticked - started >= MINUTE
  const from = timed ? started : at(c.shownOn, c.start)
  const done = timed ? ticked : Math.min(ticked, at(c.shownOn, c.end))
  if (!(done > from)) return 0
  const paused = breaksIn(c.block.breaks, c.start, c.end).reduce((sum, b) => sum + Math.max(0, Math.min(done, at(c.shownOn, b.end)) - Math.max(from, at(c.shownOn, b.start))), 0)
  return Math.round((done - from - paused) / MINUTE)
}

/**
 * The blocks on these dates that aren't cancelled (or removed), as Time per block counts them: a block shown as a
 * break inside a longer one has its time added to that one's breaks; one that is only a guide there (`guide`) keeps
 * its time in that one and isn't counted itself. `inside` holds the keys of all the blocks inside another.
 */
export function countedClasses(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], presets: BlockPreset[], dates: string[]): { classes: CalendarClass[]; inside: Set<string> } {
  if (dates.length === 0) return { classes: [], inside: new Set() }
  const inPeriod = new Set(dates)
  const sorted = [...dates].sort()
  const found = classesInWeek(blocks, records, daysOff, sorted).filter((c) => inPeriod.has(c.shownOn) && !c.cancelled)
  // A block shown as a break inside a longer one counts as a break of it: the longer one leaves its time out.
  const hosts = breakBlocks(found, (c) => showsAsBreak(c.block, presets))
  const guides = new Set([...hosts.values()].flat().filter((c) => !cutsTime(c)).map((c) => c.key))
  const classes = found.filter((c) => !guides.has(c.key)).map((c) => {
    const inside = hosts.get(c.key)?.filter(cutsTime)
    if (!inside?.length) return c
    const breaks = [...(c.block.breaks ?? []), ...inside.map((i) => ({ title: i.block.title, start: i.start - c.start, minutes: i.end - i.start }))]
    return { ...c, block: { ...c.block, breaks } }
  })
  return { classes, inside: insideKeys(hosts) }
}

/** Planned minutes of a counted class: its length without its breaks. */
export function plannedMinutes(c: Pick<CalendarClass, 'block' | 'start' | 'end'>): number {
  const breaks = breaksIn(c.block.breaks, c.start, c.end).reduce((sum, b) => sum + b.end - b.start, 0)
  return Math.max(0, c.end - c.start - breaks)
}

/** Planned and actual time per name of block on these dates, most planned first. */
export function timeSpent(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], presets: BlockPreset[], dates: string[]): TimeRow[] {
  return timeRows(countedClasses(blocks, records, daysOff, presets, dates).classes, presets)
}

/** Time per name of block for classes already counted (`countedClasses`), most planned first. */
export function timeRows(classes: CalendarClass[], presets: BlockPreset[]): TimeRow[] {
  const rows = new Map<string, TimeRow>()
  for (const c of classes) {
    const preset = presets.find((p) => p.title === c.block.title)
    const row = rows.get(c.block.title) ?? { title: c.block.title, emoji: preset?.emoji ?? c.block.emoji, color: preset?.color ?? c.block.color, planned: 0, tickable: false, actual: 0, count: 0, done: 0, started: 0 }
    row.planned += plannedMinutes(c)
    if (countsAsLesson(c.block, presets)) {
      row.tickable = true
      row.count++
      if (c.doneAt) {
        row.done++
        row.actual += actualMinutes(c)
      } else if (c.startedAt) row.started++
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
