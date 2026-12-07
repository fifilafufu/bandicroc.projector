import { withLegacyPresets } from './blocks'
import { BLOCK_PALETTES } from './colors'
import { withFileLists } from './folders'
import { isWebLink } from './classes'
import type { BlockPreset, CalendarBlocks, ClassRecord, Goal, Settings, TimeBlock } from './types'

const KIND = 'bandicroc-plan'
/** Version 1 stored only changes to the presets that were built in then. */
const VERSION = 2

/** The settings that belong to the calendar. The main folder and notifications stay with each PC. */
export type PlanSettings = Pick<Settings, 'calendarStart' | 'calendarEnd' | 'calendarBeginsOn' | 'daysOff' | 'blockPalette'>

/** A whole calendar in one file, to bring to another PC. */
export interface PlanFile {
  kind: typeof KIND
  version: typeof VERSION
  calendar: CalendarBlocks
  classes: ClassRecord[]
  goals: Goal[]
  settings: PlanSettings
}

export function makePlan({ blocks, presets }: CalendarBlocks, classes: ClassRecord[], goals: Goal[], { calendarStart, calendarEnd, calendarBeginsOn, daysOff, blockPalette }: Settings): PlanFile {
  return { kind: KIND, version: VERSION, calendar: { blocks, presets }, classes, goals, settings: { calendarStart, calendarEnd, calendarBeginsOn, daysOff, blockPalette } }
}

type Fields = Record<string, unknown>

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null
const isDate = (value: unknown): boolean => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
const isWeekday = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6
const isHour = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 24
const allText = (fields: Fields, ...names: string[]): boolean => names.every((name) => typeof fields[name] === 'string')
const listOf = <T>(value: unknown, check: (item: Fields) => boolean): value is T[] => Array.isArray(value) && value.every((item) => isFields(item) && check(item))

/** Picked dates must be a list of real dates; other schedules are read as they are. */
const okDates = (schedule: unknown): boolean => !isFields(schedule) || schedule.kind !== 'dates' || (Array.isArray(schedule.dates) && schedule.dates.every(isDate))
const isBlock = (b: Fields): boolean => allText(b, 'id', 'title', 'color') && isWeekday(b.weekday) && typeof b.start === 'number' && typeof b.end === 'number' && okDates(b.schedule)
const isPreset = (p: Fields): boolean => allText(p, 'id', 'title', 'color') && typeof p.minutes === 'number'
const isClass = (c: Fields): boolean => allText(c, 'blockId', 'date')
const isGoal = (g: Fields): boolean => allText(g, 'id', 'title') && isDate(g.date)

/** A class's link only when it is a real http(s) link; anything else in a file is dropped. */
function withSafeLink(record: ClassRecord): ClassRecord {
  const { link, ...rest } = record
  const ok = isFields(link) && typeof link.label === 'string' && typeof link.url === 'string' && isWebLink(link.url)
  return ok ? { ...rest, link: { label: link.label as string, url: (link.url as string).trim() } } : rest
}

/** A block's "Every block" link only when it is a real http(s) link with a start date. */
function withSafeBlockLink(block: TimeBlock): TimeBlock {
  const { link, ...rest } = block
  const ok = isFields(link) && typeof link.label === 'string' && typeof link.url === 'string' && isWebLink(link.url) && isDate(link.from)
  const safe: TimeBlock = ok ? { ...rest, link: { label: link.label, url: link.url.trim(), from: link.from } } : rest
  const { topic, ...others } = safe
  const byDay = isFields(topic) && isFields(topic.byDay)
    ? Object.fromEntries(Object.entries(topic.byDay).filter(([day, text]) => /^[0-6]$/.test(day) && typeof text === 'string' && text.trim() !== ''))
    : {}
  const hasDays = Object.keys(byDay).length > 0
  const topicOk = isFields(topic) && typeof topic.text === 'string' && (topic.text.trim() !== '' || hasDays) && isDate(topic.from)
  return topicOk ? { ...others, topic: { text: topic.text, from: topic.from, ...(hasDays && { byDay: byDay as Record<string, string> }) } } : others
}

/** Only the settings of a plan, whatever else the file has in it. Null if one can't be used. */
function readSettings(value: unknown): PlanSettings | null {
  if (!isFields(value)) return null
  const { calendarStart, calendarEnd, calendarBeginsOn, daysOff, blockPalette } = value
  const hours = isHour(calendarStart) && isHour(calendarEnd) && (calendarStart as number) < (calendarEnd as number)
  const days = Array.isArray(daysOff) && daysOff.length < 7 && daysOff.every(isWeekday)
  const palette = BLOCK_PALETTES.some((p) => p.name === blockPalette)
  if (!hours || !days || !palette || !(calendarBeginsOn === null || isDate(calendarBeginsOn))) return null
  return { calendarStart, calendarEnd, calendarBeginsOn, daysOff, blockPalette } as PlanSettings
}

/** The plan in a file's text. Null if it isn't one, so a wrong file never touches the calendar. */
export function readPlan(text: string): PlanFile | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (!isFields(file) || file.kind !== KIND || (file.version !== VERSION && file.version !== 1) || !isFields(file.calendar)) return null
  const { blocks, presets } = file.calendar
  const { classes, goals } = file
  const settings = readSettings(file.settings)
  if (!settings || !listOf<TimeBlock>(blocks, isBlock) || !listOf<BlockPreset>(presets, isPreset) || !listOf<ClassRecord>(classes, isClass) || !listOf<Goal>(goals, isGoal)) return null
  return { kind: KIND, version: VERSION, calendar: { blocks: blocks.map(withSafeBlockLink), presets: file.version === 1 ? withLegacyPresets(presets) : presets }, classes: withFileLists(classes).map(withSafeLink), goals, settings }
}
