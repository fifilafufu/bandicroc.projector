import { dayKey, nextProgress } from './lessons'
import type { BlockSchedule, ClassRecord, MovedClass, TimeBlock } from './types'
import { weekdayOf } from './week'

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** One class of a block as the calendar shows it. */
export interface CalendarClass {
  /** Stays the same while the class is moved around. */
  key: string
  block: TimeBlock
  /** The date the schedule gave it, which is what its record is kept under. */
  date: string
  /** Where it is now. */
  shownOn: string
  weekday: number
  start: number
  end: number
  cancelled: boolean
  moved: boolean
  topic?: string
  startedAt?: string
  doneAt?: string
}

/** A topic typed on one class. */
export interface TopicEdit {
  text: string
  /** How many of the classes after it get it too. */
  following: number
  /** Counts the classes: Mini test 1, Mini test 2. */
  numbered: boolean
}

/** What a one-time block's record is kept under: its date changes when it's dragged to another day. */
const ONE_TIME_RECORD = 'once'

/** How far ahead to look for classes: a block without an end has no last one. */
const MAX_LOOK_AHEAD_DAYS = 4000

export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return dayKey(new Date(year, month - 1, day + days))
}

const later = (a: string, b?: string): string => (b && b > a ? b : a)
const earlier = (a: string, b?: string): string => (b && b < a ? b : a)

/** The dates from `from` to `to` that have a class of this block. */
export function classDates(block: TimeBlock, daysOff: number[], from: string, to: string): string[] {
  const dates = scheduledDates(block, daysOff, from, to)
  const { until, untilStart } = block.schedule ?? {}
  return untilStart !== undefined && block.end > untilStart ? dates.filter((date) => date !== until) : dates
}

function scheduledDates(block: TimeBlock, daysOff: number[], from: string, to: string): string[] {
  if (block.date) return block.date >= from && block.date <= to ? [block.date] : []
  const schedule = block.schedule
  const dates: string[] = []

  if (schedule?.kind === 'every') {
    // Counted from the start of the schedule, so a change of days off moves every class after it.
    if (daysOff.length >= 7) return []
    const end = earlier(to, schedule.until)
    let workingDays = 0
    for (let date = schedule.from; date <= end; date = addDays(date, 1)) {
      if (daysOff.includes(weekdayOf(date))) continue
      if (workingDays % schedule.days === 0 && date >= from) dates.push(date)
      workingDays++
    }
    return dates
  }

  if (schedule?.kind === 'weeks') {
    const end = earlier(to, schedule.until)
    for (let date = schedule.from; date <= end; date = addDays(date, 7 * (schedule.weeks + extraWeeks(schedule, date)))) {
      if (date >= from) dates.push(date)
    }
    return dates
  }

  const weekdays = schedule?.weekdays ?? [block.weekday]
  const end = earlier(to, schedule?.until)
  for (let date = later(from, schedule?.from); date <= end; date = addDays(date, 1)) {
    if (weekdays.includes(weekdayOf(date))) dates.push(date)
  }
  return dates
}

/** The weeks on top of the usual gap after the class on `date`. */
export function extraWeeks(schedule: BlockSchedule, date: string): number {
  return (schedule.kind === 'weeks' && schedule.gaps?.find((g) => g.after === date)?.weeks) || 0
}

const sameClass = (record: ClassRecord, blockId: string, date: string) => record.blockId === blockId && record.date === date

/** Whether something on `date` that ends at minute `end` is over. */
export function hasPassed(date: string, end: number, today: string, minuteNow: number): boolean {
  return date < today || (date === today && end <= minuteNow)
}

/** The minutes left of something under way right now, or null if it isn't. */
export function minutesLeft(date: string, start: number, end: number, today: string, minuteNow: number): number | null {
  return date === today && minuteNow >= start && minuteNow < end ? end - minuteNow : null
}

/** Every class to show in a week, with cancelled and moved ones as they were set. */
export function classesInWeek(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], weekDates: string[]): CalendarClass[] {
  const first = weekDates[0]
  const last = weekDates[weekDates.length - 1]

  const show = (block: TimeBlock, date: string, record?: ClassRecord): CalendarClass => {
    const at = record?.movedTo ?? { date, start: block.start, end: block.end }
    const progress = block.date ? records.find((r) => sameClass(r, block.id, ONE_TIME_RECORD)) : record
    return {
      key: block.date ? block.id : `${block.id}:${date}`,
      block,
      date,
      shownOn: at.date,
      weekday: weekdayOf(at.date),
      start: at.start,
      end: at.end,
      cancelled: record?.cancelled === true,
      moved: record?.movedTo !== undefined,
      topic: record?.topic,
      startedAt: progress?.startedAt,
      doneAt: progress?.doneAt
    }
  }

  const classes = blocks.flatMap((block) =>
    classDates(block, daysOff, first, last)
      .map((date) => ({ date, record: block.date ? undefined : records.find((r) => sameClass(r, block.id, date)) }))
      .filter(({ record }) => !record?.movedTo)
      .map(({ date, record }) => show(block, date, record))
  )

  // A class can arrive from another week. One whose date is no longer in the schedule is gone.
  for (const record of records) {
    if (!record.movedTo || record.movedTo.date < first || record.movedTo.date > last) continue
    const block = blocks.find((b) => b.id === record.blockId)
    if (block && !block.date && classDates(block, daysOff, record.date, record.date).length > 0) classes.push(show(block, record.date, record))
  }
  return classes
}

/** Records with this change to one class. A class with nothing set on it has no record. */
export function changeClass(records: ClassRecord[], blockId: string, date: string, patch: Partial<ClassRecord>): ClassRecord[] {
  const next = { ...records.find((r) => sameClass(r, blockId, date)), blockId, date, ...patch }
  const others = records.filter((r) => !sameClass(r, blockId, date))
  const { blockId: _block, date: _date, ...rest } = next
  return Object.values(rest).some((value) => value !== undefined && value !== false) ? [...others, next] : others
}

/** Records with one click on the circle of a class. */
export function advanceClass(records: ClassRecord[], { block, date, startedAt, doneAt }: CalendarClass, now: string): ClassRecord[] {
  const next = nextProgress({ startedAt, doneAt }, now)
  return changeClass(records, block.id, block.date ? ONE_TIME_RECORD : date, { startedAt: next.startedAt, doneAt: next.doneAt })
}

/** The dates of `count` classes, `date` first. Cancelled classes after it don't take a place. */
export function classesFrom(block: TimeBlock, records: ClassRecord[], daysOff: number[], date: string, count: number): string[] {
  const open = (d: string) => d === date || !records.some((r) => sameClass(r, block.id, d) && r.cancelled)
  for (let days = 32; ; days *= 2) {
    const dates = classDates(block, daysOff, date, addDays(date, days)).filter(open)
    if (dates.length >= count || days >= MAX_LOOK_AHEAD_DAYS) return dates.slice(0, count)
  }
}

/** Records with a topic on one class and the ones after it. An empty topic takes it away. */
export function setTopics(records: ClassRecord[], block: TimeBlock, daysOff: number[], date: string, { text, following, numbered }: TopicEdit): ClassRecord[] {
  const topic = text.trim()
  return classesFrom(block, records, daysOff, date, following + 1).reduce(
    (next, classDate, i) => changeClass(next, block.id, classDate, { topic: !topic ? undefined : numbered ? `${topic} ${i + 1}` : topic }),
    records
  )
}

/** Moves one class. Moving it back to where the schedule has it leaves it not moved. */
export function moveClass(records: ClassRecord[], block: TimeBlock, date: string, to: MovedClass): ClassRecord[] {
  const home = to.date === date && to.start === block.start && to.end === block.end
  return changeClass(records, block.id, date, { movedTo: home ? undefined : to })
}

/** A block with every class `days` later, at this time. A schedule keeps its period. */
export function shiftBlock(block: TimeBlock, days: number, start: number, end: number): TimeBlock {
  const shiftWeekday = (weekday: number) => (((weekday + days) % 7) + 7) % 7
  const moved = { ...block, weekday: shiftWeekday(block.weekday), start, end }
  const { schedule } = block
  if (block.date) return { ...moved, date: addDays(block.date, days) }
  if (schedule?.kind === 'every') return { ...moved, schedule: { ...schedule, from: addDays(schedule.from, days) } }
  if (schedule?.kind === 'weeks') {
    const gaps = schedule.gaps?.map((g) => ({ ...g, after: addDays(g.after, days) }))
    return { ...moved, schedule: { ...schedule, from: addDays(schedule.from, days), ...(gaps && { gaps }) } }
  }
  return schedule ? { ...moved, schedule: { ...schedule, weekdays: schedule.weekdays.map(shiftWeekday) } } : moved
}

/** Whether two blocks are parts of one block that was split. */
export const sameSeries = (a: TimeBlock, b: TimeBlock): boolean => (a.series ?? a.id) === (b.series ?? b.id)

/**
 * Moves the classes of a block from `cut` on, on all its days or only on `weekdays`, and leaves the ones before it.
 * The block is split where it has to be: the parts are a series. What's set on a class stays on it.
 */
export function moveFrom(
  block: TimeBlock,
  records: ClassRecord[],
  daysOff: number[],
  cut: string,
  { days, start, end }: { days: number; start: number; end: number },
  weekdays: number[] | undefined,
  newId: () => string
): { blocks: TimeBlock[]; moved: TimeBlock; records: ClassRecord[] } {
  if (block.date) {
    const moved = shiftBlock(block, days, start, end)
    return { blocks: [moved], moved, records }
  }

  const schedule: BlockSchedule = block.schedule ?? { kind: 'weekdays', weekdays: [block.weekday] }
  const series = block.series ?? block.id
  const parts: TimeBlock[] = []

  const hasEarlier = !schedule.from || classDates(block, daysOff, schedule.from, addDays(cut, -1)).length > 0
  if (hasEarlier) {
    const { untilGoal: _goal, untilStart: _start, ...untilCut } = schedule
    parts.push({ ...block, series, schedule: { ...untilCut, until: addDays(cut, -1) } })
  }

  // "Every few" schedules count from their start, so the later part starts on a class to keep the rhythm.
  const first = schedule.kind === 'weekdays' ? cut : (classDates(block, daysOff, cut, addDays(cut, MAX_LOOK_AHEAD_DAYS))[0] ?? cut)
  let mover: TimeBlock = { ...block, id: hasEarlier ? newId() : block.id, series, schedule: { ...schedule, from: first } }

  // The days that stay go on as a part of their own.
  let staying: TimeBlock | undefined
  if (schedule.kind === 'weekdays' && weekdays) {
    const rest = schedule.weekdays.filter((day) => !weekdays.includes(day))
    if (rest.length > 0) {
      staying = { ...mover, weekday: rest[0], schedule: { ...schedule, from: first, weekdays: rest } }
      mover = { ...mover, id: newId(), weekday: weekdays[0], schedule: { ...schedule, from: first, weekdays } }
      parts.push(staying)
    }
  }

  const owner = (date: string) => (staying && !weekdays!.includes(weekdayOf(date)) ? staying.id : mover.id)
  const owned = records.map((r) => (r.blockId === block.id && r.date >= cut ? { ...r, blockId: owner(r.date) } : r))

  const shifted = shiftBlock(mover, days, start, end)
  // A weekly schedule keeps its period, but this part has to start where its first class went.
  const moved = shifted.schedule?.kind === 'weekdays' ? { ...shifted, schedule: { ...shifted.schedule, from: addDays(first, days) } } : shifted
  return { blocks: [...parts, moved], moved, records: shiftRecords(owned, mover, moved, daysOff, days) }
}

/** Records that stay on their classes when `before` became `after`, which is `days` later. A class moved on its own stays where it went. */
export function shiftRecords(records: ClassRecord[], before: TimeBlock, after: TimeBlock, daysOff: number[], days: number): ClassRecord[] {
  const mine = records.filter((r) => r.blockId === before.id)
  if (days === 0 || before.date || mine.length === 0) return records

  // Days off make "every few days" uneven, so there the first class stays the first, the second the second.
  let shifted = (date: string) => addDays(date, days)
  if (before.schedule?.kind === 'every' && after.schedule?.kind === 'every') {
    const last = mine.map((r) => r.date).sort().pop()!
    const old = classDates(before, daysOff, before.schedule.from, last)
    const next = classDates(after, daysOff, after.schedule.from, addDays(last, MAX_LOOK_AHEAD_DAYS))
    shifted = (date) => next[old.indexOf(date)] ?? date
  }
  return records.map((r) => (r.blockId === before.id ? { ...r, date: shifted(r.date) } : r))
}

/** Sets how many weeks on top of the usual gap come after the class on `date`. Every class after it moves, and keeps what's set on it. */
export function withLongGap(block: TimeBlock, records: ClassRecord[], date: string, weeks: number): { block: TimeBlock; records: ClassRecord[] } {
  const { schedule } = block
  if (schedule?.kind !== 'weeks') return { block, records }
  const days = 7 * (weeks - extraWeeks(schedule, date))
  if (days === 0) return { block, records }

  const moved = (d: string) => (d > date ? addDays(d, days) : d)
  const { gaps: oldGaps = [], ...rest } = schedule
  const gaps = [...oldGaps.filter((g) => g.after !== date).map((g) => ({ ...g, after: moved(g.after) })), ...(weeks > 0 ? [{ after: date, weeks }] : [])]
  return {
    block: { ...block, schedule: { ...rest, ...(gaps.length > 0 && { gaps }) } },
    records: records.map((r) => (r.blockId === block.id ? { ...r, date: moved(r.date) } : r))
  }
}

const longDate = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "Every Mon and Thu until 28 February 2027: 34 classes." */
export function scheduleText(schedule: BlockSchedule, daysOff: number[], today: string, blockEnd = 0): string {
  const repeats =
    schedule.kind === 'weeks'
      ? `${schedule.weeks === 1 ? 'Every week' : `Every ${schedule.weeks} weeks`} from ${longDate(schedule.from)}`
      : schedule.kind === 'every'
      ? `${schedule.days === 1 ? 'Every working day' : `Every ${schedule.days} working days`} from ${longDate(schedule.from)}`
      : `Every ${joined([...schedule.weekdays].sort().map((day) => WEEKDAY_NAMES[day]))}${schedule.from ? ` from ${longDate(schedule.from)}` : ''}`
  if (!schedule.until) return `${repeats}.`
  const block = { schedule, weekday: 0, end: blockEnd } as TimeBlock
  const count = classDates(block, daysOff, schedule.from ?? today, schedule.until).length
  return `${repeats} until ${longDate(schedule.until)}: ${count === 1 ? '1 class' : `${count} classes`}.`
}

function joined(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
