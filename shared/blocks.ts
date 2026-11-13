import type { BlockPreset, CalendarBlocks, TimeBlock } from './types'

/** Blocks snap to this many minutes. */
export const SNAP_MINUTES = 15
export const DAY_MINUTES = 24 * 60

export const EMPTY_CALENDAR: CalendarBlocks = { blocks: [], presets: [] }

const [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE, PINK] = ['red-mid', 'orange-mid', 'yellow-mid', 'green-mid', 'blue-mid', 'purple-mid', 'pink-mid']

export const DEFAULT_BLOCK_COLOR = BLUE

const preset = (title: string, emoji: string, color: string, minutes = 60): BlockPreset => ({ id: `built-in:${title}`, title, emoji, color, minutes })

/**
 * The presets that were built into the app before starter sets. A calendar made back then, and a plan file of
 * version 1, only stored changes to these, so they become its own presets.
 */
export const LEGACY_PRESETS: BlockPreset[] = [
  preset('German', '🥨', YELLOW),
  preset('English', '☕', BLUE),
  preset('Polish', '🥟', RED),
  preset('History', '🏛️', ORANGE),
  preset('Art history', '🎨', PINK),
  preset('Geography', '🌍', GREEN),
  preset('Maths', '📐', PURPLE),
  preset('Art time', '🖌️', PINK),
  preset('Weekly Art class', '🖼️', PINK),
  preset('Weekly vibecoding class', '💻', BLUE),
  preset('Vibecoding', '⌨️', PURPLE),
  { ...preset('Meal', '🍎', 'green-light', 30), countsAsLesson: false },
  { ...preset('Shower', '🚿', 'teal-light', 30), countsAsLesson: false }
]

/** Presets saved before starter sets: the old built-in ones with any changes made to them, then the saved ones. */
export function withLegacyPresets(saved: BlockPreset[]): BlockPreset[] {
  const builtIn = new Set(LEGACY_PRESETS.map((p) => p.id))
  return [...LEGACY_PRESETS.map((p) => ({ ...p, ...saved.find((s) => s.id === p.id) })), ...saved.filter((p) => !builtIn.has(p.id))]
}

/** The saved presets with this one added, or changed where it was. */
export function withPreset(saved: BlockPreset[], preset: BlockPreset): BlockPreset[] {
  return saved.some((p) => p.id === preset.id) ? saved.map((p) => (p.id === preset.id ? preset : p)) : [...saved, preset]
}

/** Whether a block's classes get a circle. A block from before the switch follows the preset with its name. */
export function countsAsLesson(block: { title: string; countsAsLesson?: boolean }, presets: BlockPreset[]): boolean {
  if (block.countsAsLesson !== undefined) return block.countsAsLesson
  const preset = presets.find((p) => p.title === block.title)
  return preset !== undefined && preset.countsAsLesson !== false
}

/** Blocks of one name share a tag, so they all follow its new name and emoji. */
export function followPreset(blocks: TimeBlock[], oldTitle: string, { title, emoji }: { title: string; emoji: string }): TimeBlock[] {
  return blocks.map((b) => (b.title === oldTitle ? { ...b, title, emoji } : b))
}

export const snapMinutes = (minutes: number): number => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES

export const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max))

/** 13:05, and 24:00 for the end of the day. */
export function timeLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** The value of a time box: it has no 24:00, so the end of the day is 00:00, and no time is empty. */
export const timeBoxValue = (minutes?: number): string => (minutes === undefined ? '' : timeLabel(minutes % DAY_MINUTES))

/** How long something takes: 45 min, 1h, 2,5h, and 1h 40 min when quarters of an hour don't fit. */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  if (minutes % 15 === 0) return `${String(minutes / 60).replace('.', ',')}h`
  return `${Math.floor(minutes / 60)}h ${minutes % 60} min`
}

/** Minutes of a time box's value (13:05). */
export function parseTime(value: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** The first character of what's typed, keeping an emoji made of several code points whole. */
export function firstCharacter(text: string): string {
  const [first] = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text.trim())
  return first?.segment ?? ''
}

export interface Lane {
  lane: number
  lanes: number
}

/** Places overlapping blocks of one day side by side, so none hides another. */
export function layoutDay(blocks: { id: string; start: number; end: number }[]): Map<string, Lane> {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end)
  const result = new Map<string, Lane>()
  let group: { id: string; lane: number }[] = []
  let laneEnds: number[] = []
  let groupEnd = -1

  const closeGroup = () => {
    for (const { id, lane } of group) result.set(id, { lane, lanes: laneEnds.length })
    group = []
    laneEnds = []
  }

  for (const block of sorted) {
    if (block.start >= groupEnd) closeGroup()
    const free = laneEnds.findIndex((end) => end <= block.start)
    const lane = free >= 0 ? free : laneEnds.length
    laneEnds[lane] = block.end
    group.push({ id: block.id, lane })
    groupEnd = Math.max(groupEnd, block.end)
  }
  closeGroup()
  return result
}

/**
 * Cancelled classes that something else sits over: another class that isn't cancelled, or a goal, on the same
 * day and overlapping in time. These hide outside Edit calendar, so the block put over them gets the full width.
 */
export function coveredCancelled(spans: { id: string; day: string | number; start: number; end: number; cancelled?: boolean }[]): Set<string> {
  const live = spans.filter((s) => !s.cancelled)
  return new Set(spans.filter((s) => s.cancelled && live.some((o) => o.day === s.day && o.start < s.end && o.end > s.start)).map((s) => s.id))
}

/** How far blocks moved together can really go: they stop as one at the edge of the week and the time range. */
export function shiftInside(blocks: { weekday: number; start: number; end: number }[], days: number, minutes: number, first: number, last: number, firstDay = 0): { days: number; minutes: number } {
  const weekdays = blocks.map((b) => b.weekday)
  const earliest = Math.min(...blocks.map((b) => b.start))
  const latest = Math.max(...blocks.map((b) => b.end))
  return {
    days: clamp(days, Math.min(0, firstDay - Math.min(...weekdays)), 6 - Math.max(...weekdays)),
    // A block already over the edge of the range doesn't stop the others.
    minutes: clamp(minutes, Math.min(0, first - earliest), Math.max(0, last - latest))
  }
}
