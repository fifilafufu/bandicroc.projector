import { clockValue } from './clock'
import type { BlockBreak, BlockPreset, CalendarBlocks, TimeBlock } from './types'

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

/** Whether a block shows as a break inside a longer block: its own setting, else its preset's. */
/** A block shown inside a longer one that takes time out of it: a break, not a guide (`guide`). */
export const cutsTime = (c: { block: { guide?: boolean } }): boolean => c.block.guide !== true

export function showsAsBreak(block: { title: string; asBreak?: boolean }, presets: BlockPreset[]): boolean {
  if (block.asBreak !== undefined) return block.asBreak
  return presets.find((p) => p.title === block.title)?.asBreak === true
}

/** Blocks of one name share a tag, so they all follow its new name and emoji. Numbered names (Meal 2) follow too. */
export function followPreset(blocks: TimeBlock[], oldTitle: string, { title, emoji }: { title: string; emoji: string }): TimeBlock[] {
  const renamed = (part?: string) => (part?.startsWith(`${oldTitle} `) ? `${title}${part.slice(oldTitle.length)}` : part)
  return blocks.map((b) => (b.title === oldTitle ? { ...b, title, emoji, ...(b.part !== undefined && { part: renamed(b.part) }) } : b))
}

/**
 * Blocks of each preset take on what changed in it: its emoji, and whether it has a tick circle (each block keeps its
 * own copy of that from when it was placed). Matched by name, as `before` and `after` name them; colour needs nothing,
 * as blocks look it up by name.
 */
export function followPresetChanges(blocks: TimeBlock[], before: BlockPreset[], after: BlockPreset[]): TimeBlock[] {
  return blocks.map((b) => {
    const now = after.find((p) => p.title === b.title)
    const was = before.find((p) => p.title === b.title)
    if (!now || !was) return b
    let next = b
    if (now.emoji !== was.emoji) next = { ...next, emoji: now.emoji }
    const lesson = now.countsAsLesson !== false
    if (lesson !== (was.countsAsLesson !== false)) next = { ...next, countsAsLesson: lesson }
    return next
  })
}

/** The name a block shows: its own name in a group of several a day (Meal 2), else its title. */
export const shownTitle = (block: { title: string; part?: string }): string => block.part?.trim() || block.title

/** The id the block dialog gives the time of the block it was opened for, before that block has an id of its own. */
export const THIS_TIME = 'this'

/** One time of a block that happens several times a day. `id` is left out for a new one. */
export interface DayTime {
  id?: string
  /** Its own name; empty gives the numbered one (Meal 2). */
  part: string
  start: number
  end: number
}

/**
 * The blocks with `block` set up at these times of the day: one block per time, sharing a group, the schedule and the look;
 * each its own name, numbered when left empty. Times taken off the list are removed (`removed`, so their classes can go too).
 * A part of a split block keeps its own schedule. Only `block` keeps the pinned folder. With one time left the group ends.
 */
export function withDayTimes(all: TimeBlock[], block: TimeBlock, times: DayTime[], newId: () => string): { blocks: TimeBlock[]; removed: string[] } {
  const several = times.length > 1
  const group = several ? (block.group ?? newId()) : undefined
  // A time of the day can be several blocks (its earlier weeks, split off by a "from now on" change): they share a series,
  // and the whole time goes only when none of its blocks is kept.
  const rootOf = (id?: string) => {
    const b = all.find((x) => x.id === id)
    return b ? (b.series ?? b.id) : id
  }
  const kept = new Set([...times.map((t) => rootOf(t.id)), block.series ?? block.id])
  const removed = block.group ? all.filter((b) => b.group === block.group && !kept.has(b.series ?? b.id)).map((b) => b.id) : []
  const tidy = (b: TimeBlock): TimeBlock => {
    const out = { ...b }
    for (const key of ['group', 'part', 'date', 'schedule'] as const) if (out[key] === undefined) delete out[key]
    return out
  }
  const { title, emoji, color, countsAsLesson, asBreak, guide, note, link } = block
  const look = { title, emoji, color, countsAsLesson, asBreak, guide, note, link }
  const when = { weekday: block.weekday, date: block.date, schedule: block.schedule }
  const { id: _id, series: _series, folder: _folder, folderStart: _start, perClass: _perClass, leftOut: _leftOut, breaks: _breaks, ...fresh } = block
  let blocks = all.filter((b) => !removed.includes(b.id))
  times.forEach((time, i) => {
    const own = { start: time.start, end: time.end, group, part: several ? time.part.trim() || `${title} ${i + 1}` : undefined }
    if (time.id === block.id) blocks = blocks.map((b) => (b.id === block.id ? tidy({ ...block, ...own }) : b))
    else if (time.id) blocks = blocks.map((b) => (b.id === time.id ? tidy({ ...b, ...look, ...(!b.series && when), ...own }) : b))
    else blocks = [...blocks, tidy({ ...fresh, ...own, id: newId() })]
  })
  return { blocks, removed }
}

/**
 * The times of a block that happens several times a day, one block per time of the day: a time split into earlier and
 * later weeks (a "from now on" change) gives the block that runs on `date`, else its latest one. `block` stands for its own time.
 * In time order.
 */
export function timesOfDay(blocks: TimeBlock[], block: TimeBlock, date: string): TimeBlock[] {
  if (!block.group) return [block]
  const own = block.series ?? block.id
  const range = (b: TimeBlock): [string, string] => {
    const s = b.schedule
    if (s?.kind === 'dates') return [s.dates[0] ?? '', s.dates[s.dates.length - 1] ?? '']
    return [s?.from ?? '', s?.until ?? '9999-12-31']
  }
  const byTime = new Map<string, TimeBlock>()
  for (const b of blocks) {
    if (b.group !== block.group) continue
    const root = b.series ?? b.id
    if (root === own) continue
    const had = byTime.get(root)
    const [from, until] = range(b)
    const runs = from <= date && date <= until
    const hadRuns = had !== undefined && range(had)[0] <= date && date <= range(had)[1]
    if (!had || (runs && !hadRuns) || (!runs && !hadRuns && from > range(had)[0])) byTime.set(root, b)
  }
  return [block, ...byTime.values()].sort((a, b) => a.start - b.start)
}

/**
 * After times of a block that happens several times a day were deleted: the times left in each of these groups get
 * their numbers again in order (Meal 1, Meal 2…, as the block dialog shows them); a name of their own stays.
 * With one time left the group ends. Parts of a split block keep sharing their time's name.
 */
export function renumberGroups(blocks: TimeBlock[], groups: Set<string>): TimeBlock[] {
  let out = blocks
  for (const group of groups) {
    const members = out.filter((b) => b.group === group)
    // One time of the day can be several blocks (split by a drag): they share a series.
    const times = [...new Set(members.map((b) => b.series ?? b.id))]
    const numberOf = (b: TimeBlock) => {
      const n = b.part?.startsWith(`${b.title} `) ? Number(b.part.slice(b.title.length + 1)) : NaN
      return Number.isInteger(n) ? n : Infinity
    }
    const first = (root: string) => members.filter((b) => (b.series ?? b.id) === root).reduce((a, b) => (numberOf(b) < numberOf(a) || (numberOf(b) === numberOf(a) && b.start < a.start) ? b : a))
    times.sort((a, b) => numberOf(first(a)) - numberOf(first(b)) || first(a).start - first(b).start)
    out = out.map((b) => {
      if (b.group !== group) return b
      if (times.length < 2) {
        const { group: _g, part: _p, ...alone } = b
        return alone
      }
      const numbered = numberOf(b) !== Infinity
      return numbered ? { ...b, part: `${b.title} ${times.indexOf(b.series ?? b.id) + 1}` } : b
    })
  }
  return out
}

/**
 * The breaks of a class from `start` to `end`, at their times of day, cut to the class and in time order.
 * A break that starts after the class ends (it was made shorter) is left out.
 */
export function breaksIn(breaks: BlockBreak[] | undefined, start: number, end: number): { title: string; start: number; end: number }[] {
  return (breaks ?? [])
    .map((b) => ({ title: b.title, start: start + b.start, end: Math.min(end, start + b.start + b.minutes) }))
    .filter((b) => b.start >= start && b.start < end && b.end > b.start)
    .sort((a, b) => a.start - b.start)
}

/** Times evenly spread: `count` times from `first`, each `minutes` long with `gap` minutes between them, as many as fit in the day. */
export function evenTimes(first: number, count: number, gap: number, minutes: number): { start: number; end: number }[] {
  // `gap` is the free time between one ending and the next starting: 08:30–09:00, 3h 30 between → 12:30–13:00.
  const step = minutes + gap
  return Array.from({ length: count }, (_, i) => ({ start: first + i * step, end: first + i * step + minutes })).filter((t) => t.end <= DAY_MINUTES)
}

/**
 * Times spread evenly from `own`'s start, each `minutes` long with `gap` free minutes between them: the others after it
 * (`after`, it first) or before it (`before`, it last), in their order. Times that would leave the day are left out;
 * `own` always stays.
 */
export function spreadFrom<T extends { start: number; end: number }>(list: T[], own: T, gap: number, minutes: number, side: 'after' | 'before'): T[] {
  const others = list.filter((t) => t !== own).sort((a, b) => a.start - b.start)
  const order = side === 'after' ? [own, ...others] : [...others, own]
  const step = minutes + gap
  const first = side === 'after' ? own.start : own.start - (order.length - 1) * step
  return order
    .map((t, i) => ({ t, at: { ...t, start: first + i * step, end: first + i * step + minutes } }))
    .filter(({ t, at }) => t === own || (at.start >= 0 && at.end <= DAY_MINUTES))
    .map(({ at }) => at)
}

/**
 * A length typed by hand, in minutes: "40", "40 min", "1h", "1,5h", "2h 40m", "2:40", "1 hour 30 minutes".
 * A bare number is minutes; a number after hours is minutes too. Null when it can't be read or isn't 1 minute to 24 hours.
 */
export function parseLength(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/,/g, '.')
  if (!t) return null
  const clock = t.match(/^(\d{1,2}):(\d{1,2})$/)
  let total: number
  if (clock) total = Number(clock[1]) * 60 + Number(clock[2])
  else {
    const parts = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)?/g)]
    if (parts.length === 0 || t.replace(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)?/g, '').trim() !== '') return null
    total = 0
    let afterHours = false
    for (const [, amount, unit] of parts) {
      const hours = unit !== undefined && unit.startsWith('h')
      total += Number(amount) * (hours ? 60 : 1)
      if (!hours && unit === undefined && !afterHours && parts.length > 1) return null
      afterHours = hours
    }
  }
  const minutes = Math.round(total)
  return minutes >= 1 && minutes <= DAY_MINUTES ? minutes : null
}

export const snapMinutes = (minutes: number, step = SNAP_MINUTES): number => Math.round(minutes / step) * step

/** A dragged block moves in steps this small, so it can be put anywhere a few minutes away. */
export const DRAG_STEP = 5
/** A dragged block's start or end this close to another block's start or end snaps to it, so no small gap is left. */
export const MAGNET_MINUTES = 10
/** A start or end on a whole quarter hour (19:00, 19:15…) is where it was meant to go: the magnet leaves it there. */
const onQuarter = (minutes: number): boolean => minutes % SNAP_MINUTES === 0

/**
 * How far to shift a span (start to end) so its start or end touches the nearest of `edges` (other blocks' starts and
 * ends that day) within `reach` minutes; 0 when none is that close.
 */
export function magnetShift(start: number, end: number, edges: number[], reach = MAGNET_MINUTES): number {
  if (onQuarter(start) || onQuarter(end)) return 0
  let best = 0
  let bestDistance = reach + 1
  for (const edge of edges) {
    for (const side of [start, end]) {
      const distance = Math.abs(edge - side)
      if (distance > 0 && distance <= reach && distance < bestDistance) {
        best = edge - side
        bestDistance = distance
      }
      if (distance === 0) return 0
    }
  }
  return best
}

/** Where one edge goes when it is dragged (a resize): the nearest of `edges` within `reach`, else itself. */
export function magnetEdge(at: number, edges: number[], reach = MAGNET_MINUTES): number {
  if (onQuarter(at)) return at
  const near = edges.filter((e) => Math.abs(e - at) <= reach).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0]
  return near ?? at
}

export const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max))

/** 13:05 or 1:05 PM, as Settings → Calendar → Time says (`shared/clock.ts`). */
export { timeLabel } from './clock'

/** The value of a time box: it has no 24:00, so the end of the day is 00:00, and no time is empty. */
export const timeBoxValue = (minutes?: number): string => (minutes === undefined ? '' : clockValue(minutes % DAY_MINUTES))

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
  /** How many lanes it takes: it widens into the lanes to its right that are free all through its time. Missing is 1. */
  span?: number
}

type LaidOut = { id: string; start: number; end: number; order?: number }

/**
 * Places overlapping blocks of one day side by side, so none hides another. Within blocks that overlap, a lower
 * `order` goes further left; with the same order, the earlier block does.
 */
export function layoutDay(blocks: LaidOut[]): Map<string, Lane> {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || a.end - b.end)
  const result = new Map<string, Lane>()
  let group: LaidOut[] = []
  let groupEnd = -1

  const closeGroup = () => {
    const lanes: LaidOut[][] = []
    const placed = [...group].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.start - b.start || a.end - b.end)
    for (const block of placed) {
      const free = lanes.findIndex((lane) => lane.every((o) => o.end <= block.start || o.start >= block.end))
      const lane = free >= 0 ? free : lanes.length
      ;(lanes[lane] ??= []).push(block)
      result.set(block.id, { lane, lanes: 0 })
    }
    for (const block of group) {
      const place = result.get(block.id)!
      place.lanes = lanes.length
      let span = 1
      while (place.lane + span < lanes.length && lanes[place.lane + span].every((o) => o.end <= block.start || o.start >= block.end)) span++
      if (span > 1) place.span = span
    }
    group = []
  }

  for (const block of sorted) {
    if (block.start >= groupEnd) closeGroup()
    group.push(block)
    groupEnd = Math.max(groupEnd, block.end)
  }
  closeGroup()
  return result
}

/** Up to this many blocks, every way of ordering them is tried for a side drop (5040 at most). */
const MOST_SIDES_TRIED = 7

function orderings<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items]
  return items.flatMap((item, i) => orderings([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]))
}

/**
 * A block dropped on another side of the blocks around it, at its own time: the blocks of its group (everything
 * joined to it by overlaps) left to right, in the order that brings it to `target` or as near as it can get, moving
 * as few of the others as possible. A short block only moves by its taller neighbours changing sides, so those are
 * moved for it. `fixed` ones (goals) keep their place. Null when nothing would bring it to another side.
 */
export function sidesAfterDrop(day: (LaidOut & { fixed?: boolean })[], id: string, target: number): string[] | null {
  const before = layoutDay(day)
  const own = before.get(id)
  if (!own || own.lanes < 2 || target === own.lane) return null
  const group = new Set([id])
  for (let grown = true; grown; ) {
    grown = false
    for (const block of day) {
      if (group.has(block.id)) continue
      if (day.some((other) => group.has(other.id) && other.start < block.end && other.end > block.start)) grown = group.add(block.id).size > 0
    }
  }
  const laneOf = (key: string) => before.get(key)!.lane
  const movable = day.filter((b) => group.has(b.id) && !b.fixed).sort((a, b) => laneOf(a.id) - laneOf(b.id) || a.start - b.start || a.end - b.end)
  const me = movable.find((b) => b.id === id)
  if (!me) return null
  const tries = (): string[][] => {
    if (movable.length <= MOST_SIDES_TRIED) return orderings(movable.map((b) => b.id))
    // Too many to try them all: it goes among the ones at its own time.
    const others = movable.filter((b) => b.id !== id && b.start < me.end && b.end > me.start)
    const at = others.filter((b) => (target > own.lane ? laneOf(b.id) <= target : laneOf(b.id) < target)).length
    const beside = [...others.slice(0, at), me, ...others.slice(at)].map((b) => b.id)
    return [[...beside, ...movable.filter((b) => !beside.includes(b.id)).map((b) => b.id)]]
  }
  let best: { order: string[]; score: number } | null = null
  for (const order of tries()) {
    const place = new Map(order.map((key, i) => [key, i]))
    const after = layoutDay(day.map((b) => (place.has(b.id) ? { ...b, order: place.get(b.id)! } : b)))
    const mine = after.get(id)!
    if (mine.lane === own.lane) continue
    const moved = movable.filter((b) => b.id !== id && after.get(b.id)!.lane !== laneOf(b.id))
    const far = moved.reduce((sum, b) => sum + Math.abs(after.get(b.id)!.lane - laneOf(b.id)), 0)
    // Nearest to where it was dropped first, then the same number of sides, then the fewest others moved, and those the least far.
    const score = Math.abs(mine.lane - target) * 1e6 + Math.abs(mine.lanes - own.lanes) * 1e4 + moved.length * 100 + far
    if (!best || score < best.score) best = { order, score }
  }
  return best?.order ?? null
}

/**
 * Blocks that sit side by side, given left to right: each gets the order for its place, and so does every part
 * its block was split into, so the sides hold on every day.
 */
export function withSides(blocks: TimeBlock[], leftToRight: TimeBlock[]): TimeBlock[] {
  const place = new Map(leftToRight.map((b, i) => [b.series ?? b.id, i]))
  return blocks.map((b) => (place.has(b.series ?? b.id) ? { ...b, order: place.get(b.series ?? b.id)! } : b))
}

/**
 * Cancelled classes that something else sits over: classes that aren't cancelled, or goals, on the same day, together
 * covering at least half its time. These hide outside Edit calendar, so the block put over them gets the full width;
 * one that only a short block touches stays, faint and "cancelled". A block that shows as a break (`asBreak`) lying
 * wholly inside it is one of its own breaks, not a block put over it, so it doesn't count, however many there are.
 */
export function coveredCancelled(spans: { id: string; day: string | number; start: number; end: number; cancelled?: boolean; asBreak?: boolean }[]): Set<string> {
  const live = spans.filter((s) => !s.cancelled)
  const coveredMinutes = (s: { day: string | number; start: number; end: number }) => {
    const parts = live
      .filter((o) => o.day === s.day && o.start < s.end && o.end > s.start && !(o.asBreak && o.start >= s.start && o.end <= s.end))
      .map((o) => [Math.max(o.start, s.start), Math.min(o.end, s.end)] as const)
      .sort((a, b) => a[0] - b[0])
    let total = 0
    let reached = s.start
    for (const [from, to] of parts) {
      if (to <= reached) continue
      total += to - Math.max(from, reached)
      reached = to
    }
    return total
  }
  return new Set(spans.filter((s) => s.cancelled && s.end > s.start && coveredMinutes(s) * 2 >= s.end - s.start).map((s) => s.id))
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
