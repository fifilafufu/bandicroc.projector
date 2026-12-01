import type { BlockPreset, CalendarBlocks, ClassRecord, Goal, TimeBlock } from './types'

/**
 * A change to one list of the calendar, by record: what was added or changed (`put`), what was taken out (`drop`, by
 * key), and the new order of keys when it isn't simply "changed ones stay where they were, new ones at the end".
 * `replace` stands for the whole list, used when keys aren't unique or for a plan import.
 * Small on purpose: the main process applies it to the one true copy, so changes from two windows never undo each other.
 */
export interface ListPatch<T> {
  put?: T[]
  drop?: string[]
  order?: string[]
  replace?: T[]
}

export interface CalendarPatch {
  blocks?: ListPatch<TimeBlock>
  presets?: ListPatch<BlockPreset>
  presetsReady?: boolean
  classes?: ListPatch<ClassRecord>
  goals?: ListPatch<Goal>
}

/** The calendar as one piece, as the main process keeps it. */
export interface CalendarState {
  calendar: CalendarBlocks
  classes: ClassRecord[]
  goals: Goal[]
}

export const classKey = (r: ClassRecord): string => `${r.blockId}|${r.date}`
export const idKey = (r: { id: string }): string => r.id

function keysOf<T>(list: T[], key: (item: T) => string): string[] | null {
  const keys = list.map(key)
  return new Set(keys).size === keys.length ? keys : null
}

/** What changed from `before` to `after`, or null when nothing did. Items are compared by reference, then by content. */
export function diffList<T>(before: T[], after: T[], key: (item: T) => string): ListPatch<T> | null {
  if (before === after) return null
  const beforeKeys = keysOf(before, key)
  const afterKeys = keysOf(after, key)
  if (!beforeKeys || !afterKeys) return { replace: after }
  const old = new Map(before.map((item, i) => [beforeKeys[i], item]))
  const put = after.filter((item, i) => {
    const was = old.get(afterKeys[i])
    return was !== item && (was === undefined || JSON.stringify(was) !== JSON.stringify(item))
  })
  const kept = new Set(afterKeys)
  const drop = beforeKeys.filter((k) => !kept.has(k))
  // The order applyList would give on its own: survivors in their old order, then the new ones.
  const fresh = afterKeys.filter((k) => !old.has(k))
  const natural = [...beforeKeys.filter((k) => kept.has(k)), ...fresh]
  const reordered = natural.some((k, i) => k !== afterKeys[i])
  if (put.length === 0 && drop.length === 0 && !reordered) return null
  const patch: ListPatch<T> = {}
  if (put.length) patch.put = put
  if (drop.length) patch.drop = drop
  if (reordered) patch.order = afterKeys
  return patch
}

/** Applies a patch to a list: changed items in place, new ones at the end, then the order if it has one. */
export function applyList<T>(list: T[], patch: ListPatch<T> | undefined, key: (item: T) => string): T[] {
  if (!patch) return list
  if (patch.replace) return patch.replace
  const dropped = new Set(patch.drop ?? [])
  const puts = new Map((patch.put ?? []).map((item) => [key(item), item]))
  const out: T[] = []
  for (const item of list) {
    const k = key(item)
    if (dropped.has(k)) continue
    const changed = puts.get(k)
    if (changed !== undefined) {
      out.push(changed)
      puts.delete(k)
    } else out.push(item)
  }
  out.push(...puts.values())
  const { order } = patch
  if (!order) return out
  // Items the order doesn't know (added meanwhile by another window) keep their place at the end.
  const rank = new Map(order.map((k, i) => [k, i]))
  return out
    .map((item, i) => ({ item, at: rank.get(key(item)) ?? order.length + i }))
    .sort((a, b) => a.at - b.at)
    .map((x) => x.item)
}

/** What changed between two whole calendars, or null when nothing did. */
export function diffCalendar(before: CalendarState, after: CalendarState): CalendarPatch | null {
  const patch: CalendarPatch = {}
  if (before.calendar !== after.calendar) {
    const blocks = diffList(before.calendar.blocks, after.calendar.blocks, idKey)
    const presets = diffList(before.calendar.presets, after.calendar.presets, idKey)
    if (blocks) patch.blocks = blocks
    if (presets) patch.presets = presets
    if ((after.calendar.presetsReady ?? false) !== (before.calendar.presetsReady ?? false)) patch.presetsReady = after.calendar.presetsReady ?? false
  }
  const classes = diffList(before.classes, after.classes, classKey)
  const goals = diffList(before.goals, after.goals, idKey)
  if (classes) patch.classes = classes
  if (goals) patch.goals = goals
  return Object.keys(patch).length > 0 ? patch : null
}

/** A calendar with a patch applied. Parts the patch doesn't touch stay the same objects. */
export function applyCalendar(state: CalendarState, patch: CalendarPatch): CalendarState {
  const calendarTouched = patch.blocks || patch.presets || patch.presetsReady !== undefined
  return {
    calendar: calendarTouched
      ? {
          blocks: applyList(state.calendar.blocks, patch.blocks, idKey),
          presets: applyList(state.calendar.presets, patch.presets, idKey),
          presetsReady: patch.presetsReady ?? state.calendar.presetsReady
        }
      : state.calendar,
    classes: patch.classes ? applyList(state.classes, patch.classes, classKey) : state.classes,
    goals: patch.goals ? applyList(state.goals, patch.goals, idKey) : state.goals
  }
}

/** A patch that sets every part of the calendar, for a plan import or an all-settings import. */
export const wholeCalendar = (state: Partial<CalendarState>): CalendarPatch => ({
  ...(state.calendar ? { blocks: { replace: state.calendar.blocks }, presets: { replace: state.calendar.presets }, presetsReady: state.calendar.presetsReady ?? false } : {}),
  ...(state.classes ? { classes: { replace: state.classes } } : {}),
  ...(state.goals ? { goals: { replace: state.goals } } : {})
})

/** Checks a patch that came over IPC: lists where lists belong, keys as strings, records as objects. */
export function isCalendarPatch(value: unknown): value is CalendarPatch {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const p = value as Record<string, unknown>
  const isList = (l: unknown) => {
    if (l === undefined) return true
    if (!l || typeof l !== 'object' || Array.isArray(l)) return false
    const { put, drop, order, replace } = l as Record<string, unknown>
    const objects = (a: unknown) => a === undefined || (Array.isArray(a) && a.every((x) => !!x && typeof x === 'object' && !Array.isArray(x)))
    const strings = (a: unknown) => a === undefined || (Array.isArray(a) && a.every((x) => typeof x === 'string'))
    return objects(put) && objects(replace) && strings(drop) && strings(order)
  }
  const keysOk = Object.keys(p).every((k) => ['blocks', 'presets', 'presetsReady', 'classes', 'goals'].includes(k))
  return keysOk && isList(p.blocks) && isList(p.presets) && isList(p.classes) && isList(p.goals) && (p.presetsReady === undefined || typeof p.presetsReady === 'boolean')
}
