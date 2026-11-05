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

  const weekdays = schedule?.weekdays ?? [block.weekday]
  const end = earlier(to, schedule?.until)
  for (let date = later(from, schedule?.from); date <= end; date = addDays(date, 1)) {
    if (weekdays.includes(weekdayOf(date))) dates.push(date)
  }
  return dates
}

const sameClass = (record: ClassRecord, blockId: string, date: string) => record.blockId === blockId && record.date === date

/** Whether something on `date` that ends at minute `end` is over. */
export function hasPassed(date: string, end: number, today: string, minuteNow: number): boolean {
  return date < today || (date === today && end <= minuteNow)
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

/** Whether a block's classes are lessons. Without an end the total isn't known, so a repeating block needs one. */
export function countsAsLesson(block: TimeBlock): boolean {
  return block.countsAsLesson === true && (block.date !== undefined || block.schedule?.until !== undefined)
}

/** Records with one click on the circle of a class. */
export function advanceClass(records: ClassRecord[], { block, date, startedAt, doneAt }: CalendarClass, now: string): ClassRecord[] {
  const next = nextProgress({ startedAt, doneAt }, now)
  return changeClass(records, block.id, block.date ? ONE_TIME_RECORD : date, { startedAt: next.startedAt ?? undefined, doneAt: next.doneAt ?? undefined })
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

const longDate = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "Every Mon and Thu until 28 February 2027: 34 classes." */
export function scheduleText(schedule: BlockSchedule, daysOff: number[], today: string): string {
  const repeats =
    schedule.kind === 'every'
      ? `${schedule.days === 1 ? 'Every working day' : `Every ${schedule.days} working days`} from ${longDate(schedule.from)}`
      : `Every ${joined([...schedule.weekdays].sort().map((day) => WEEKDAY_NAMES[day]))}${schedule.from ? ` from ${longDate(schedule.from)}` : ''}`
  if (!schedule.until) return `${repeats}.`
  const block = { schedule, weekday: 0 } as TimeBlock
  const count = classDates(block, daysOff, schedule.from ?? today, schedule.until).length
  return `${repeats} until ${longDate(schedule.until)}: ${count === 1 ? '1 class' : `${count} classes`}.`
}

function joined(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
