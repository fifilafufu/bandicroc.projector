import { instantAt, timeLabel, wallDate, weekdayOrder } from './clock'
import { dayKey, nextProgress } from './lessons'
import type { BlockSchedule, ClassLink, ClassRecord, MovedClass, TimeBlock } from './types'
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
  /** Typed on this class. */
  topic?: string
  /** Its own link, or the block's "Every block" link. */
  link?: ClassLink
  /** The link shown is the block's "Every block" link, not one set on this class. */
  linkFromBlock?: boolean
  /** The topic shown is the block's "Every block" topic, not one typed on this class. */
  topicFromBlock?: boolean
  /** From the block's pinned folder, from the main folder on. */
  files?: string[]
  startedAt?: string
  doneAt?: string
}

/** A topic and/or link typed on one class. */
export interface TopicEdit {
  /** Left out: the topics stay as they are. */
  text?: string
  /** Left out: the links stay as they are; null takes them off. */
  link?: ClassLink | null
  /** How many of the classes after it get it too. */
  following: number
  /** How many after it had it before (see topicRun): those past `following` lose it. */
  before?: number
  /** Counts the classes: Mini test 1, Mini test 2. */
  numbered: boolean
}

/** What a one-time block's record is kept under: its date changes when it's dragged to another day. */
export const ONE_TIME_RECORD = 'once'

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

  if (schedule?.kind === 'dates') {
    // Picked by hand, so days off don't take any away.
    const start = later(from, schedule.from)
    const end = earlier(to, schedule.until)
    return schedule.dates.filter((date) => date >= start && date <= end)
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

/** How much of something on `date` from `start` to `end` is over, 0 to 1: a running block is part over, up to the now line. */
export function passedShare(date: string, start: number, end: number, today: string, minuteNow: number): number {
  if (date !== today) return date < today ? 1 : 0
  if (end <= start) return minuteNow >= end ? 1 : 0
  return Math.min(1, Math.max(0, (minuteNow - start) / (end - start)))
}

/**
 * The minute a class was ticked done, when that was before its planned end; null when it isn't done or was done on time.
 * Ticked on an earlier day or before it began, it's freed from its start.
 */
export function doneEarlyAt({ shownOn, start, end, doneAt }: Pick<CalendarClass, 'shownOn' | 'start' | 'end' | 'doneAt'>): number | null {
  if (!doneAt) return null
  const done = wallDate(doneAt)
  if (Number.isNaN(done.getTime())) return null
  const day = dayKey(done)
  if (day > shownOn) return null
  const minute = day < shownOn ? start : done.getHours() * 60 + done.getMinutes()
  return minute < end ? Math.max(minute, start) : null
}

/** The minutes left of something under way right now, or null if it isn't. */
export function minutesLeft(date: string, start: number, end: number, today: string, minuteNow: number): number | null {
  return date === today && minuteNow >= start && minuteNow < end ? end - minuteNow : null
}

/** Minutes from `now` (a wall date) to the start of a block at `start` on `date`; null once it has started. */
export function minutesUntil(date: string, start: number, now: Date): number | null {
  const [y, m, d] = date.split('-').map(Number)
  const minutes = Math.floor((new Date(y, m - 1, d, 0, start).getTime() - now.getTime()) / 60_000)
  return minutes > 0 ? minutes : null
}

/** How long until a start, however far: "25 min", "3h 20 min", "2 days 5h", "34 days". */
export function untilText(minutes: number): string {
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const mins = minutes % 60
  const dayText = `${days} ${days === 1 ? 'day' : 'days'}`
  if (days >= 7) return dayText
  if (days > 0) return hours > 0 ? `${dayText} ${hours}h` : dayText
  if (hours > 0) return mins > 0 ? `${hours}h ${mins} min` : `${hours}h`
  return `${Math.max(1, mins)} min`
}

/** The block's "Every block" link, if the class on `date` has it. */
export function blockLinkOn(block: TimeBlock, date: string): ClassLink | undefined {
  return block.link && date >= block.link.from ? { label: block.link.label, url: block.link.url } : undefined
}

/** The block's "Every block" topic, if the class on `date` has it: that weekday's own one, else the block's. */
export function blockTopicOn(block: TimeBlock, date: string): string | undefined {
  if (!block.topic || date < block.topic.from) return undefined
  return block.topic.byDay?.[weekdayOf(date)] || block.topic.text || undefined
}

/** Every class to show in a week, with cancelled and moved ones as they were set. */
export function classesInWeek(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], weekDates: string[]): CalendarClass[] {
  const first = weekDates[0]
  const last = weekDates[weekDates.length - 1]

  const show = (block: TimeBlock, date: string, record?: ClassRecord): CalendarClass => {
    const at = record?.movedTo ?? { date, start: block.start, end: block.end }
    const progress = block.date ? records.find((r) => sameClass(r, block.id, ONE_TIME_RECORD)) : record
    const own = (block.date ? progress : record)?.link
    const every = own ? undefined : blockLinkOn(block, date)
    const ownTopic = (block.date ? progress : record)?.topic
    const everyTopic = ownTopic || record?.files?.length || block.date ? undefined : blockTopicOn(block, date)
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
      topic: ownTopic ?? everyTopic,
      ...(everyTopic && { topicFromBlock: true }),
      link: own ?? every,
      ...(every && { linkFromBlock: true }),
      files: record?.files,
      startedAt: progress?.startedAt,
      doneAt: progress?.doneAt
    }
  }

  const classes = blocks.flatMap((block) =>
    classDates(block, daysOff, first, last)
      .map((date) => ({ date, record: block.date ? undefined : records.find((r) => sameClass(r, block.id, date)) }))
      .filter(({ record }) => !record?.movedTo && !record?.removed)
      .map(({ date, record }) => show(block, date, record))
  )

  // A class can arrive from another week. One whose date is no longer in the schedule is gone.
  for (const record of records) {
    if (!record.movedTo || record.removed || record.movedTo.date < first || record.movedTo.date > last) continue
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

/**
 * Blocks that show as a break (`asBreak`) and lie wholly inside a longer block on the same day: each goes into the
 * shortest such block as a band, instead of standing beside it. A cancelled block still holds them (they happen
 * anyway); a cancelled break, or a block that shows as a break itself, never holds one. Gives, for each block holding some, the blocks inside it.
 */
export function breakBlocks<C extends Pick<CalendarClass, 'key' | 'shownOn' | 'start' | 'end' | 'cancelled'>>(classes: C[], asBreak: (c: C) => boolean): Map<string, C[]> {
  const out = new Map<string, C[]>()
  for (const c of classes) {
    if (c.cancelled || !asBreak(c)) continue
    const host = classes
      .filter((h) => h !== c && !asBreak(h) && h.shownOn === c.shownOn && h.start <= c.start && h.end >= c.end && h.end - h.start > c.end - c.start)
      .sort((a, b) => a.end - a.start - (b.end - b.start))[0]
    if (host) out.set(host.key, [...(out.get(host.key) ?? []), c].sort((a, b) => a.start - b.start))
  }
  return out
}

/** The keys of the blocks shown as a band inside another (`breakBlocks`). */
export const insideKeys = (hosts: Map<string, { key: string }[]>): Set<string> => new Set([...hosts.values()].flat().map((c) => c.key))

/** A time on a date on the app's clock (its time zone), as the started and done times are stored. */
export function isoAt(date: string, minute: number): string {
  return new Date(instantAt(date, minute)).toISOString()
}

/** The minute of `date` an ISO time falls on, on the app's clock, kept within the day. */
function minuteOf(date: string, iso: string): number {
  const wall = wallDate(iso)
  const [y, m, d] = date.split('-').map(Number)
  const days = Math.round((Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate()) - Date.UTC(y, m - 1, d)) / 86_400_000)
  const minutes = days * 24 * 60 + wall.getHours() * 60 + wall.getMinutes() + Math.round(wall.getSeconds() / 60)
  return Math.min(24 * 60, Math.max(0, minutes))
}

type Timed = Pick<CalendarClass, 'shownOn' | 'start' | 'end' | 'startedAt' | 'doneAt'>

/**
 * Done as planned, ticked after the block was over: done at its planned end, started when it was ticked started (if
 * that was within its time) or else at its planned start.
 */
export function asPlanned(item: Timed): { startedAt: string; doneAt: string } {
  const doneAt = isoAt(item.shownOn, item.end)
  const startedAt = item.startedAt && Date.parse(item.startedAt) < Date.parse(doneAt) ? item.startedAt : isoAt(item.shownOn, item.start)
  return { startedAt, doneAt }
}

/**
 * What a class ticked done took, as minutes of its day: from started (or its planned start, when it wasn't ticked
 * started or both ticks came within a minute, as Time per block counts it) to done. Null when it isn't done.
 */
export function didTimes(item: Timed): { from: number; to: number } | null {
  if (!item.doneAt) return null
  const done = Date.parse(item.doneAt)
  const started = item.startedAt ? Date.parse(item.startedAt) : NaN
  const from = Number.isFinite(started) && done - started >= 60_000 ? minuteOf(item.shownOn, item.startedAt!) : item.start
  return { from, to: minuteOf(item.shownOn, item.doneAt) }
}

/** Records with a class's started and done times set as given (both undefined clears them). */
export function setClassTimes(records: ClassRecord[], { block, date }: Pick<CalendarClass, 'block' | 'date'>, times: { startedAt?: string; doneAt?: string }): ClassRecord[] {
  return changeClass(records, block.id, block.date ? ONE_TIME_RECORD : date, { startedAt: times.startedAt, doneAt: times.doneAt })
}

/** For the circle of a class that is over: the times "Done at other times" starts from, and whether it can be cancelled. */
export function lateTimes(item: CalendarClass): { from: number; to: number; skippable: boolean } {
  const { from, to } = didTimes({ ...item, ...asPlanned(item) })!
  return { from, to, skippable: !item.block.date }
}

/** What was picked on the circle of a block that is over: done as planned, done at other times, or it didn't happen. */
export type LateChoice = { kind: 'planned' } | { kind: 'times'; from: number; to: number } | { kind: 'skipped' }

/** What a choice on the circle did, for the message with Undo: "done as planned", "done 19:20–20:50", "didn't happen". */
export function lateText(choice: LateChoice): string {
  const time = (m: number) => timeLabel(m)
  if (choice.kind === 'planned') return 'done as planned'
  if (choice.kind === 'times') return `done ${time(choice.from)}–${time(choice.to)}`
  return 'didn’t happen'
}

/** Records with the choice made on the circle of a class that is over. "Didn't happen" cancels it (a repeating block only). */
export function lateClass(records: ClassRecord[], item: CalendarClass, choice: LateChoice): ClassRecord[] {
  if (choice.kind === 'planned') return setClassTimes(records, item, asPlanned(item))
  if (choice.kind === 'times') return setClassTimes(records, item, { startedAt: isoAt(item.shownOn, choice.from), doneAt: isoAt(item.shownOn, choice.to) })
  if (item.block.date) return records
  return changeClass(records, item.block.id, item.date, { cancelled: true, startedAt: undefined, doneAt: undefined })
}

/** One class of a block: what's set on it is kept under `date`; it shows on `shownOn` (where it was moved to). */
export interface ClassRef {
  block: TimeBlock
  date: string
  shownOn: string
}

/** How far back to look for a class moved to after the clicked one. */
const MOVED_LOOK_BACK_DAYS = 62

/**
 * `count` classes from the one on `date` on, as the calendar shows them: across every part of a block that was split
 * by a move, and in the order they show (a moved class counts where it was moved to). Cancelled ones after it don't take a place.
 * `blocks`: all blocks, so the other parts are found; `block` wins over its saved version.
 */
export function classesFrom(block: TimeBlock, records: ClassRecord[], daysOff: number[], date: string, count: number, blocks: TimeBlock[] = [block]): ClassRef[] {
  if (block.date) return count > 0 ? [{ block, date: ONE_TIME_RECORD, shownOn: block.date }] : []
  const parts = [block, ...blocks.filter((b) => b.id !== block.id && !b.date && sameSeries(b, block))]
  const placed = (part: TimeBlock, d: string) => {
    const moved = records.find((r) => sameClass(r, part.id, d))?.movedTo
    return { block: part, date: d, shownOn: moved?.date ?? d, start: moved?.start ?? part.start }
  }
  const clicked = placed(block, date)
  const after = (c: { shownOn: string; start: number }) => c.shownOn > clicked.shownOn || (c.shownOn === clicked.shownOn && c.start > clicked.start)
  const cancelled = (part: TimeBlock, d: string) => records.some((r) => sameClass(r, part.id, d) && r.cancelled)
  const from = addDays(earlier(date, clicked.shownOn), -MOVED_LOOK_BACK_DAYS)
  for (let days = 32; ; days *= 2) {
    const to = addDays(later(date, clicked.shownOn), days)
    const others = parts
      .flatMap((part) => classDates(part, daysOff, from, to).map((d) => placed(part, d)))
      .filter((c) => !(c.block.id === block.id && c.date === date) && !cancelled(c.block, c.date) && after(c))
      .sort((a, b) => (a.shownOn === b.shownOn ? a.start - b.start : a.shownOn < b.shownOn ? -1 : 1))
    const found = [clicked, ...others]
    if (found.length >= count || days >= MAX_LOOK_AHEAD_DAYS) return found.slice(0, count).map(({ block, date, shownOn }) => ({ block, date, shownOn }))
  }
}

/** "Mini test 3" goes on as Mini test 3, 4, 5; "Mini test" as Mini test 1, 2, 3. */
export function numberedTopic(topic: string, i: number): string {
  const match = /^(.*\S)\s+(\d+)$/.exec(topic)
  return match ? `${match[1]} ${Number(match[2]) + i}` : `${topic} ${i + 1}`
}

/** How many runs of one class to look at, at most, for a topic repeated onto the next ones. */
const MAX_RUN = 500

const recordOf = (records: ClassRecord[], c: ClassRef) => records.find((r) => sameClass(r, c.block.id, c.date))
const sameLink = (a?: ClassLink, b?: ClassLink) => (a?.label ?? '') === (b?.label ?? '') && (a?.url ?? '') === (b?.url ?? '')

/**
 * How far the topic (or, with no topic, the link) of the class on `date` goes on: how many of the classes after it carry
 * it, up to the last one in a row, and whether they count up (Mini test 3, 4, 5). The next class shows one less.
 */
export function topicRun(block: TimeBlock, records: ClassRecord[], daysOff: number[], date: string, blocks: TimeBlock[] = [block]): { following: number; numbered: boolean } {
  const [first, ...rest] = classesFrom(block, records, daysOff, date, MAX_RUN, blocks)
  const own = first && recordOf(records, first)
  const topic = own?.topic
  if (!topic && !own?.link) return { following: 0, numbered: false }
  const nextTopic = rest[0] && recordOf(records, rest[0])?.topic
  const numbered = !!topic && nextTopic === numberedTopic(topic, 1) && nextTopic !== topic
  const expected = (i: number) => (numbered ? numberedTopic(topic!, i) : topic)
  let following = 0
  for (const c of rest) {
    const r = recordOf(records, c)
    const fits = topic ? r?.topic === expected(following + 1) : !r?.topic && sameLink(r?.link, own?.link)
    if (!fits) break
    following++
  }
  return { following, numbered }
}

/** How many classes after the one on `date` carry the same link as it, in a row (0 when it has none). */
export function linkRun(block: TimeBlock, records: ClassRecord[], daysOff: number[], date: string, blocks: TimeBlock[] = [block]): number {
  const [first, ...rest] = classesFrom(block, records, daysOff, date, MAX_RUN, blocks)
  const link = first && recordOf(records, first)?.link
  if (!link) return 0
  let following = 0
  for (const c of rest) {
    if (!sameLink(recordOf(records, c)?.link, link)) break
    following++
  }
  return following
}

/** Records with a topic and/or link on one class and the ones after it. An empty topic takes it away. */
export function setTopics(records: ClassRecord[], block: TimeBlock, daysOff: number[], date: string, { text, link, following, before = 0, numbered }: TopicEdit, blocks: TimeBlock[] = [block]): ClassRecord[] {
  const topic = text?.trim()
  const classes = classesFrom(block, records, daysOff, date, Math.max(following, before) + 1, blocks)
  return classes.reduce((next, c, i) => {
    // Past the new count, a class that had it before loses what this edit is about: the topic, the link, or (neither given) its topic, or its link when it has no topic.
    if (i > following) {
      const drop = text !== undefined ? { topic: undefined } : link !== undefined ? { link: undefined } : recordOf(next, c)?.topic ? { topic: undefined } : { link: undefined }
      return changeClass(next, c.block.id, c.date, drop)
    }
    return changeClass(next, c.block.id, c.date, {
      ...(text !== undefined && { topic: !topic ? undefined : numbered ? numberedTopic(topic, i) : topic }),
      ...(link !== undefined && { link: link ?? undefined })
    })
  }, records)
}

/** Whether `url` is a web address a class link may open: http:// or https:// and nothing else. */
export function isWebLink(url: string): boolean {
  if (!/^https?:\/\/\S+$/i.test(url.trim())) return false
  try {
    return ['http:', 'https:'].includes(new URL(url.trim()).protocol)
  } catch {
    return false
  }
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
  if (schedule?.kind === 'dates') return { ...moved, schedule: { ...schedule, dates: schedule.dates.map((d) => addDays(d, days)) } }
  if (schedule?.kind === 'weeks') {
    const gaps = schedule.gaps?.map((g) => ({ ...g, after: addDays(g.after, days) }))
    return { ...moved, schedule: { ...schedule, from: addDays(schedule.from, days), ...(gaps && { gaps }) } }
  }
  return schedule ? { ...moved, schedule: { ...schedule, weekdays: schedule.weekdays.map(shiftWeekday) } } : moved
}

/** Whether two blocks are parts of one block that was split. */
export const sameSeries = (a: TimeBlock, b: TimeBlock): boolean => (a.series ?? a.id) === (b.series ?? b.id)

/**
 * Whether `b` shares `block`'s note, "Every block" link and pinned folder: a part of the same block, or, with
 * "Same for every block of this name" on `block`, any block of its name.
 */
export const sharesDetails = (block: TimeBlock, b: TimeBlock): boolean => sameSeries(block, b) || (block.byName === true && b.title === block.title)

/** The note, link and pinned folder a block shares with the others of its name. */
export const sharedDetails = ({ note, link, topic, folder, folderStart, perClass, leftOut }: TimeBlock) => ({ note, link, topic, folder, folderStart, perClass, leftOut })

/**
 * A new block of a name whose blocks share their details: it joins them. What it has of its own (a note, link or pinned
 * folder typed in its dialog) stays and goes to the others; what it lacks it takes from them.
 */
export function joinNamed(blocks: TimeBlock[], block: TimeBlock): TimeBlock {
  const named = blocks.find((b) => b.byName && b.title === block.title && b.id !== block.id)
  if (!named) return block
  const theirs = sharedDetails(named)
  const ownFolder = block.folder ? { folder: block.folder, folderStart: block.folderStart, perClass: block.perClass, leftOut: block.leftOut } : {}
  return { ...block, ...theirs, ...(block.note && { note: block.note }), ...(block.link && { link: block.link }), ...(block.topic && { topic: block.topic }), ...ownFolder, byName: true }
}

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

  // Picked dates split cleanly: the ones from the cut on (on those weekdays, if given) move, the rest stay.
  if (schedule.kind === 'dates') {
    const moving = (d: string) => d >= cut && (!weekdays || weekdays.includes(weekdayOf(d)))
    const before = schedule.dates.filter((d) => !moving(d))
    const after = schedule.dates.filter(moving)
    if (before.length > 0) parts.push({ ...block, series, weekday: weekdayOf(before[0]), schedule: { kind: 'dates', dates: before } })
    const mover: TimeBlock = { ...block, id: before.length > 0 ? newId() : block.id, series, weekday: weekdayOf(after[0] ?? cut), schedule: { kind: 'dates', dates: after } }
    const owned = records.map((r) => (r.blockId === block.id && moving(r.date) ? { ...r, blockId: mover.id } : r))
    const moved = shiftBlock(mover, days, start, end)
    return { blocks: [...parts, moved], moved, records: shiftRecords(owned, mover, moved, daysOff, days) }
  }

  const hasEarlier = !schedule.from || classDates(block, daysOff, schedule.from, addDays(cut, -1)).length > 0
  if (hasEarlier) {
    const { untilGoal: _goal, untilStart: _start, ...untilCut } = schedule
    parts.push({ ...block, series, schedule: { ...untilCut, until: addDays(cut, -1) } })
  }

  // "Every few" schedules count from their start, so the later part starts on a class to keep the rhythm.
  // Never earlier than the part started: stretching it back would put a second class on days another part has.
  const from = schedule.from && schedule.from > cut ? schedule.from : cut
  const first = schedule.kind === 'weekdays' ? from : (classDates(block, daysOff, from, addDays(from, MAX_LOOK_AHEAD_DAYS))[0] ?? from)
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

/** "Every Mon and Thu until 28 February 2027: 34 blocks." */
export function scheduleText(schedule: BlockSchedule, daysOff: number[], today: string, blockEnd = 0): string {
  if (schedule.kind === 'dates') {
    const dates = classDates({ schedule, weekday: 0, end: blockEnd } as TimeBlock, daysOff, '0000-01-01', '9999-12-31')
    if (dates.length === 0) return 'Pick at least one date.'
    if (dates.length === 1) return `1 block, on ${longDate(dates[0])}.`
    return `${dates.length} blocks on picked dates, from ${longDate(dates[0])} to ${longDate(dates[dates.length - 1])}.`
  }
  const repeats =
    schedule.kind === 'weeks'
      ? `${schedule.weeks === 1 ? 'Every week' : `Every ${schedule.weeks} weeks`} from ${longDate(schedule.from)}`
      : schedule.kind === 'every'
      ? `${schedule.days === 1 ? 'Every working day' : `Every ${schedule.days} working days`} from ${longDate(schedule.from)}`
      : `Every ${joined(weekdayOrder().filter((day) => (schedule as { weekdays: number[] }).weekdays.includes(day)).map((day) => WEEKDAY_NAMES[day]))}${schedule.from ? ` from ${longDate(schedule.from)}` : ''}`
  if (!schedule.until) return `${repeats}.`
  const block = { schedule, weekday: 0, end: blockEnd } as TimeBlock
  const count = classDates(block, daysOff, schedule.from ?? today, schedule.until).length
  return `${repeats} until ${longDate(schedule.until)}: ${count === 1 ? '1 block' : `${count} blocks`}.`
}

function joined(names: string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** What a drag changes: only the class in hand, its weekday from its date on, or every day of the block from now on. */
export type MoveMode = 'class' | 'weekday' | 'all'

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const utc = (date: string) => {
    const [y, m, d] = date.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((utc(to) - utc(from)) / 86_400_000)
}

/**
 * Puts dragged classes where they were dropped, in `mode`. However a block was changed before, every mode works
 * on it. "From now on" makes every class it covers the same: "all days" puts every part the block was split into
 * at the dropped time and length, and both weekday and all-days moves undo what was set on single classes from
 * the cut on (on that weekday, or on every day), so nothing is added on top.
 * `cutOf` gives the date a move changes things from. Returns the new blocks and records, and the key each
 * dragged class has afterwards.
 */
export function applyMove(
  blocks: TimeBlock[],
  records: ClassRecord[],
  daysOff: number[],
  mode: MoveMode,
  moves: { item: CalendarClass; to: MovedClass }[],
  cutOf: (item: CalendarClass) => string,
  newId: () => string
): { blocks: TimeBlock[]; records: ClassRecord[]; keys: Map<string, string> } {
  const alone = moves.filter(({ item }) => mode === 'class' && !item.block.date)
  const together = moves.filter((m) => !alone.includes(m))
  let next = alone.reduce((r, { item, to }) => moveClass(r, item.block, item.date, to), records)
  const keys = new Map(alone.map(({ item }) => [item.key, item.key]))
  const done = new Set<string>()

  // Several classes of one block can be dragged together: the block moves once.
  for (const block of new Set(together.map((m) => m.item.block))) {
    if (done.has(block.id)) continue
    const mine = together.filter((m) => m.item.block === block)
    const { item, to } = mine[0]
    const days = daysBetween(item.date, to.date)
    const cut = mine.map((m) => cutOf(m.item)).sort()[0]
    const weekdays = mode === 'weekday' ? mine.map((m) => weekdayOf(m.item.date)) : undefined
    // Classes moved on their own from the cut on go back to the schedule, then move with it.
    const series = new Set(blocks.filter((b) => sameSeries(b, block)).map((b) => b.id))
    const reset = (r: ClassRecord) => r.movedTo && r.date >= cut && (block.date ? r.blockId === block.id : series.has(r.blockId)) && (!weekdays || weekdays.includes(weekdayOf(r.date)))
    for (const r of next.filter(reset)) next = changeClass(next, r.blockId, r.date, { movedTo: undefined })
    const result = moveFrom(block, next, daysOff, cut, { days, start: to.start, end: to.end }, weekdays, newId)
    blocks = blocks.flatMap((b) => (b.id === block.id ? result.blocks : [b]))
    next = result.records
    result.blocks.forEach((b) => done.add(b.id))
    for (const m of mine) keys.set(m.item.key, block.date ? m.item.key : `${result.moved.id}:${m.to.date}`)

    // From now on: the other parts of a split block that have classes later on (that weekday, or any day) go
    // to the same time and length too, else a later part would keep the old time.
    if (mode === 'class' || block.date) continue
    const daysOf = (b: TimeBlock) => (b.schedule?.kind === 'weekdays' ? b.schedule.weekdays : !b.schedule ? [b.weekday] : null)
    const parts = blocks.filter((b) => {
      if (done.has(b.id) || b.date || !sameSeries(b, block)) return false
      // "Every few days" parts have no weekdays of their own to pick from.
      if (weekdays && !daysOf(b)?.some((day) => weekdays.includes(day))) return false
      return classDates(b, daysOff, cut, addDays(cut, MAX_LOOK_AHEAD_DAYS)).some((date) => !weekdays || weekdays.includes(weekdayOf(date)))
    })
    for (const part of parts) {
      const own = weekdays?.filter((day) => daysOf(part)!.includes(day))
      const moved = moveFrom(part, next, daysOff, cut, { days, start: to.start, end: to.end }, own, newId)
      blocks = blocks.flatMap((b) => (b.id === part.id ? moved.blocks : [b]))
      next = moved.records
      moved.blocks.forEach((b) => done.add(b.id))
    }
  }
  return { blocks, records: next, keys }
}
