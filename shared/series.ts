import { firstWeekday, type WeekStart } from './clock'
import { addDays, classDates, sameSeries } from './classes'
import type { BlockSchedule, ClassRecord, TimeBlock } from './types'
import { weekdayOf } from './week'

/** How far ahead to look for the first class of a part from a date on. */
const LOOK_AHEAD_DAYS = 4000

/** The first day of the week `date` is in: its Monday, or its Sunday when weeks start on Sunday. */
export const weekStartOf = (date: string, start?: WeekStart): string => addDays(date, -((weekdayOf(date) - firstWeekday(start) + 7) % 7))

/** From where a "from now on" change starts: the start of this week, or of the week in hand when that one is earlier. */
export const changeStart = (today: string, date?: string): string => {
  const thisWeek = weekStartOf(today)
  const thatWeek = date ? weekStartOf(date) : thisWeek
  return thatWeek < thisWeek ? thatWeek : thisWeek
}

const scheduleOf = (block: TimeBlock): BlockSchedule => block.schedule ?? { kind: 'weekdays', weekdays: [block.weekday] }

/** Whether two versions of a block repeat the same way, however their schedule is written down. */
export function sameRepeats(a: Pick<TimeBlock, 'weekday' | 'schedule'>, b: Pick<TimeBlock, 'weekday' | 'schedule'>): boolean {
  const norm = (x: Pick<TimeBlock, 'weekday' | 'schedule'>) => {
    const s: Record<string, unknown> = { ...(x.schedule ?? { kind: 'weekdays', weekdays: [x.weekday] }) }
    if (Array.isArray(s.weekdays)) s.weekdays = [...(s.weekdays as number[])].sort()
    return JSON.stringify(Object.keys(s).filter((k) => s[k] !== undefined).sort().map((k) => [k, s[k]]))
  }
  return norm(a) === norm(b)
}

/** The part of a repeating block before `cut`, or null when it has no class before then. Keeps its id. */
function before(block: TimeBlock, cut: string, daysOff: number[]): TimeBlock | null {
  const schedule = scheduleOf(block)
  if (schedule.kind === 'dates') {
    const dates = schedule.dates.filter((d) => d < cut)
    return dates.length > 0 ? { ...block, weekday: weekdayOf(dates[0]), schedule: { ...schedule, dates } } : null
  }
  if (schedule.until && schedule.until < cut) return block
  const hasEarlier = !schedule.from || (schedule.from < cut && classDates(block, daysOff, schedule.from, addDays(cut, -1)).length > 0)
  if (!hasEarlier) return null
  const { untilGoal: _goal, untilStart: _start, ...rest } = schedule
  return { ...block, schedule: { ...rest, until: addDays(cut, -1) } }
}

/** The part of a repeating block from `cut` on, or null when it has no class from then. "Every few" parts keep their rhythm. */
function after(block: TimeBlock, cut: string, daysOff: number[]): TimeBlock | null {
  const schedule = scheduleOf(block)
  if (schedule.until && schedule.until < cut) return null
  if (schedule.kind === 'dates') {
    const dates = schedule.dates.filter((d) => d >= cut)
    return dates.length > 0 ? { ...block, weekday: weekdayOf(dates[0]), schedule: { ...schedule, dates } } : null
  }
  if (schedule.kind === 'weekdays') return { ...block, schedule: { ...schedule, from: schedule.from && schedule.from > cut ? schedule.from : cut } }
  const first = classDates(block, daysOff, cut, addDays(cut, LOOK_AHEAD_DAYS))[0]
  return first ? { ...block, schedule: { ...schedule, from: first } } : null
}

/** A part without the classes on `weekday`, or null when none are left. "Every few days" parts can't lose a weekday. */
function withoutWeekday(block: TimeBlock, weekday: number): TimeBlock | null {
  const schedule = scheduleOf(block)
  if (schedule.kind === 'weekdays') {
    const weekdays = schedule.weekdays.filter((d) => d !== weekday)
    return weekdays.length > 0 ? { ...block, weekday: weekdays[0], schedule: { ...schedule, weekdays } } : null
  }
  if (schedule.kind === 'dates') {
    const dates = schedule.dates.filter((d) => weekdayOf(d) !== weekday)
    return dates.length > 0 ? { ...block, weekday: weekdayOf(dates[0]), schedule: { ...schedule, dates } } : null
  }
  if (schedule.kind === 'weeks') return weekdayOf(schedule.from) === weekday ? null : block
  return block
}

/** Whether "this weekday from here on" can be offered: every part repeats on weekdays, picked dates or every few weeks. */
export const canDropWeekday = (blocks: TimeBlock[], block: TimeBlock): boolean => blocks.filter((b) => !b.date && sameSeries(b, block)).every((b) => scheduleOf(b).kind !== 'every')

/**
 * Deletes a repeating block from `date` on: every day, or only that date's weekday. Earlier classes and what's set on
 * them stay. The parts a block is split into share its series.
 */
export function deleteFrom(blocks: TimeBlock[], records: ClassRecord[], block: TimeBlock, date: string, weekdayOnly: boolean, daysOff: number[], newId: () => string): { blocks: TimeBlock[]; records: ClassRecord[] } {
  const weekday = weekdayOf(date)
  const root = block.series ?? block.id
  const parts = blocks.filter((b) => !b.date && sameSeries(b, block))
  const ids = new Set(parts.map((p) => p.id))
  const next: TimeBlock[] = []
  // Classes from the cut on that stay (other weekdays) go with the part that now holds them.
  const owner = new Map<string, string>()
  for (const part of parts) {
    const early = before(part, date, daysOff)
    const late = weekdayOnly ? (() => {
      const rest = after(part, date, daysOff)
      return rest && withoutWeekday(rest, weekday)
    })() : null
    if (early) next.push({ ...early, series: root })
    if (late) {
      const id = early ? newId() : part.id
      next.push({ ...late, id, series: root })
      owner.set(part.id, id)
    }
  }
  const kept = blocks.filter((b) => !ids.has(b.id))
  const gone = (r: ClassRecord) => ids.has(r.blockId) && r.date >= date && (!weekdayOnly || weekdayOf(r.date) === weekday || !owner.has(r.blockId))
  const moved = records.filter((r) => !gone(r)).map((r) => (ids.has(r.blockId) && r.date >= date && owner.has(r.blockId) ? { ...r, blockId: owner.get(r.blockId)! } : r))
  return { blocks: [...kept, ...next], records: moved }
}

/**
 * A new Repeats for a whole block from `cut` on: every part of it ends before `cut` (earlier classes stay as they
 * were) and the block goes on from there with the new schedule, under the edited block's id. Classes from `cut` on
 * keep what's set on them when the new schedule still has their date.
 */
export function rescheduleFrom(blocks: TimeBlock[], records: ClassRecord[], edited: TimeBlock, cut: string, daysOff: number[], newId: () => string, ownFrom = false): { blocks: TimeBlock[]; records: ClassRecord[] } {
  const old = blocks.find((b) => b.id === edited.id)
  if (!old || old.date || edited.date) return { blocks: blocks.map((b) => (b.id === edited.id ? edited : b)), records }
  const root = old.series ?? old.id
  const parts = blocks.filter((b) => !b.date && sameSeries(b, old))
  const ids = new Set(parts.map((p) => p.id))
  const earlier: TimeBlock[] = []
  let editedEarlier: string | undefined
  for (const part of parts) {
    const early = before(part, cut, daysOff)
    if (!early) continue
    const id = part.id === edited.id ? newId() : part.id
    if (part.id === edited.id) editedEarlier = id
    earlier.push({ ...early, id, series: root })
  }

  // The new schedule starts at the cut, or later when the whole block only starts later (or its start was just set).
  const starts = parts.map((p) => scheduleOf(p).from)
  const blockStart = earlier.length === 0 && starts.every(Boolean) ? (starts as string[]).sort()[0] : undefined
  const from = blockStart && blockStart > cut ? blockStart : cut
  // Weekdays start at `from`; "every few" schedules keep the date their rhythm counts from (and its weekday).
  // The dialog shows only this part's days: the days of the other parts stay, unless this part had them and they were unticked.
  const typed = scheduleOf(edited)
  const others = otherTimes(parts, old, from, daysOff)
  const ownBefore = scheduleOf(old).kind === 'weekdays' ? (scheduleOf(old) as { weekdays: number[] }).weekdays : []
  const schedule: BlockSchedule =
    typed.kind === 'weekdays' ? { ...typed, weekdays: [...new Set([...typed.weekdays, ...[...others.keys()].filter((d) => !ownBefore.includes(d) || typed.weekdays.includes(d))])].sort((a, b) => a - b) } : typed
  const startHere: TimeBlock = schedule.kind === 'weekdays' && !(ownFrom && schedule.from) ? { ...edited, schedule: { ...schedule, from } } : { ...edited, schedule }
  const going = after(startHere, from, daysOff)
  const fresh: TimeBlock[] = []
  if (going) {
    const { series: _series, ...alone } = going
    const groups = going.schedule?.kind === 'weekdays' ? timeGroups(ownBefore, others, edited, going.schedule.weekdays) : [{ start: edited.start, end: edited.end, days: [] }]
    // The days at the time set in the dialog keep the edited block's id; with none, the first group does.
    const mainAt = Math.max(0, groups.findIndex((g) => g.start === edited.start && g.end === edited.end))
    const shared = earlier.length > 0 || groups.length > 1
    groups.forEach((g, i) => {
      const part: TimeBlock = { ...alone, id: i === mainAt ? edited.id : newId(), start: g.start, end: g.end }
      if (g.days.length > 0 && part.schedule?.kind === 'weekdays') Object.assign(part, { weekday: g.days[0], schedule: { ...part.schedule, weekdays: g.days } })
      fresh.push(shared ? { ...part, series: root } : part)
    })
  }

  const ownerOf = (date: string) => fresh.find((p) => classDates(p, daysOff, date, date).length > 0)?.id
  const next = records.flatMap((r) => {
    if (!ids.has(r.blockId)) return [r]
    if (r.date < cut) return [r.blockId === edited.id && editedEarlier ? { ...r, blockId: editedEarlier } : r]
    const owner = ownerOf(r.date)
    return owner ? [{ ...r, blockId: owner }] : []
  })
  return { blocks: [...blocks.filter((b) => !ids.has(b.id)), ...earlier, ...fresh], records: dedupe(next) }
}

/** The weekdays the other parts of a block have from `from` on, each with its time there. */
function otherTimes(parts: TimeBlock[], old: TimeBlock, from: string, daysOff: number[]): Map<number, { start: number; end: number }> {
  const timeOf = new Map<number, { start: number; end: number }>()
  for (const part of parts) {
    if (part.id === old.id) continue
    const later = after(part, from, daysOff)
    if (later?.schedule?.kind !== 'weekdays') continue
    for (const day of later.schedule.weekdays) if (!timeOf.has(day)) timeOf.set(day, { start: part.start, end: part.end })
  }
  return timeOf
}

/**
 * The new weekdays grouped by time: a day the other parts have keeps its time there; the edited block's own days
 * and days new to the block take the time set in the dialog. In weekday order.
 */
function timeGroups(ownDays: number[], timeOf: Map<number, { start: number; end: number }>, edited: TimeBlock, weekdays: number[]): { start: number; end: number; days: number[] }[] {
  const groups: { start: number; end: number; days: number[] }[] = []
  for (const day of [...weekdays].sort((a, b) => a - b)) {
    const time = ownDays.includes(day) ? edited : (timeOf.get(day) ?? edited)
    const group = groups.find((g) => g.start === time.start && g.end === time.end)
    if (group) group.days.push(day)
    else groups.push({ start: time.start, end: time.end, days: [day] })
  }
  return groups
}

/** One record per class: two parts that had the same date leave the first one's. */
function dedupe(records: ClassRecord[]): ClassRecord[] {
  const seen = new Set<string>()
  return records.filter((r) => {
    const key = `${r.blockId}:${r.date}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
