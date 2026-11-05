import type { BlockPreset, CalendarBlocks } from './types'

/** Blocks snap to this many minutes. */
export const SNAP_MINUTES = 15
export const DAY_MINUTES = 24 * 60

export const EMPTY_CALENDAR: CalendarBlocks = { blocks: [], presets: [] }

const CLASSIC = ['#e06c6c', '#e0a458', '#e3c84f', '#6fbf73', '#5f9fe8', '#a97be8', '#e887b8']
const MUTED = ['#8a8b92', '#9a8f80', '#7f9488', '#7d8ea3', '#9587a3', '#a38a8f']

/** Colours that go together, at least 6 in each. */
export const BLOCK_PALETTES: { name: string; colors: string[] }[] = [
  { name: 'Classic', colors: CLASSIC },
  { name: 'Muted', colors: MUTED },
  { name: 'Preppy pink', colors: ['#ad4a74', '#d9668f', '#f4a6bf', '#e8a08f', '#c493d6', '#8cc4bd'] },
  { name: 'Midnight', colors: ['#7fa7ff', '#5b7be0', '#8e7be8', '#b58fe8', '#58b4d8', '#4fc4b0'] },
  { name: 'Sage', colors: ['#3d7651', '#6f9f6f', '#9db36b', '#c2b280', '#7fa89a', '#a0866b'] },
  { name: 'Sunset', colors: ['#e8694a', '#f08a5d', '#f2b15c', '#d9577f', '#a8558f', '#6a5a9a'] }
]

const [RED, ORANGE, YELLOW, GREEN, BLUE, PURPLE, PINK] = CLASSIC
const [, , MUTED_GREEN, MUTED_BLUE] = MUTED

export const DEFAULT_BLOCK_COLOR = BLUE

const preset = (title: string, emoji: string, color: string, minutes = 60): BlockPreset => ({ id: `built-in:${title}`, title, emoji, color, minutes })

/** Ready-made blocks. No country flags: Windows shows those as letters. */
export const BUILT_IN_PRESETS: BlockPreset[] = [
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
  preset('Meal', '🍎', MUTED_GREEN, 30),
  preset('Shower', '🚿', MUTED_BLUE, 30)
]

export const snapMinutes = (minutes: number): number => Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES

export const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max))

/** 13:05, and 24:00 for the end of the day. */
export function timeLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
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
