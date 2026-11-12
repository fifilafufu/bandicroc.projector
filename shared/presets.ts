import type { PlanFile } from './plan'
import type { BlockPreset, TimeBlock } from './types'

export type StarterKind = 'job' | 'student' | 'free' | 'own'

export interface StarterChoice {
  preset: BlockPreset
  /** Ticked when the grid opens. */
  ticked: boolean
}

export interface StarterSet {
  kind: StarterKind
  title: string
  emoji: string
  text: string
  choices: StarterChoice[]
}

const preset = (title: string, emoji: string, color: string, minutes: number, countsAsLesson = true): BlockPreset => ({ id: `starter:${title}`, title, emoji, color, minutes, countsAsLesson })
const on = (p: BlockPreset): StarterChoice => ({ preset: p, ticked: true })
const off = (p: BlockPreset): StarterChoice => ({ preset: p, ticked: false })

/** In every set, ticked, and can be unticked like the rest. */
const BASE = [on(preset('Meal', '🍎', 'green-light', 30, false)), on(preset('Sleep', '😴', 'purple-light', 480, false)), on(preset('Shower', '🚿', 'teal-light', 30, false))]

/** No country flags: Windows shows those as letters. */
export const STARTER_SETS: StarterSet[] = [
  {
    kind: 'job',
    title: 'I have a job',
    emoji: '💼',
    text: 'Work, meetings and the time around them. For any kind of work.',
    choices: [
      ...BASE,
      on(preset('Work', '💼', 'blue-mid', 480)),
      on(preset('Meetings', '🤝', 'purple-mid', 60)),
      on(preset('Commute', '🚌', 'yellow-light', 30, false)),
      on(preset('Break', '☕', 'orange-light', 15, false)),
      on(preset('Errands', '🛒', 'orange-mid', 60)),
      off(preset('Shift', '🕗', 'blue-dark', 480)),
      off(preset('Emails', '📧', 'teal-mid', 30)),
      off(preset('Calls', '📞', 'green-mid', 30)),
      off(preset('Overtime', '⏰', 'red-mid', 60))
    ]
  },
  {
    kind: 'student',
    title: 'Student',
    emoji: '🎒',
    text: 'Tick the subjects you have. Each one becomes a lesson preset.',
    choices: [
      ...BASE,
      on(preset('Maths', '📐', 'purple-mid', 45)),
      on(preset('English', '☕', 'blue-mid', 45)),
      on(preset('Polish', '🥟', 'red-mid', 45)),
      on(preset('History', '🏛️', 'orange-mid', 45)),
      on(preset('Homework', '📝', 'yellow-light', 60)),
      off(preset('German', '🥨', 'yellow-mid', 45)),
      off(preset('French', '🥐', 'orange-light', 45)),
      off(preset('Spanish', '💃', 'red-light', 45)),
      off(preset('Geography', '🌍', 'green-mid', 45)),
      off(preset('Biology', '🧬', 'green-dark', 45)),
      off(preset('Chemistry', '🧪', 'teal-mid', 45)),
      off(preset('Physics', '⚛️', 'blue-dark', 45)),
      off(preset('Computer science', '💻', 'blue-light', 45)),
      off(preset('Art', '🖌️', 'pink-mid', 45)),
      off(preset('Art history', '🎨', 'pink-dark', 45)),
      off(preset('Music', '🎵', 'purple-light', 45)),
      off(preset('PE', '🏃', 'orange-dark', 45)),
      off(preset('Religion / Ethics', '🕊️', 'yellow-dark', 45)),
      off(preset('Study', '📚', 'teal-dark', 60))
    ]
  },
  {
    kind: 'free',
    title: 'Someone with free time',
    emoji: '🌿',
    text: 'Tick what fills your days.',
    choices: [
      ...BASE,
      on(preset('Hobby', '🧶', 'pink-mid', 60)),
      on(preset('Exercise', '🏋️', 'red-mid', 60)),
      on(preset('Friends', '🫶', 'orange-mid', 120)),
      on(preset('Reading', '📖', 'teal-mid', 60)),
      on(preset('Chores', '🧹', 'yellow-mid', 60)),
      off(preset('Gaming', '🎮', 'purple-mid', 60)),
      off(preset('Walk', '🚶', 'green-mid', 45)),
      off(preset('Cooking', '🍳', 'orange-light', 60)),
      off(preset('Learning', '🧠', 'blue-mid', 60)),
      off(preset('Music', '🎸', 'purple-light', 60)),
      off(preset('Films', '🎬', 'blue-dark', 120)),
      off(preset('Garden', '🌱', 'green-dark', 60))
    ]
  },
  {
    kind: 'own',
    title: 'Let me create my own',
    emoji: '✏️',
    text: 'Start with the basics, or untick them to start empty, and add your own with +.',
    choices: [...BASE]
  }
]

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** `incoming` instead of `mine`, or added after them; one already there by name is skipped and keeps mine. */
export function mergePresets(mine: BlockPreset[], incoming: BlockPreset[], mode: 'replace' | 'add'): BlockPreset[] {
  const unique = incoming.filter((p, i) => incoming.findIndex((o) => sameName(o.title, p.title)) === i)
  if (mode === 'replace') return unique
  const ids = new Set(mine.map((p) => p.id))
  const added = unique.filter((p) => !mine.some((m) => sameName(m.title, p.title))).map((p) => (ids.has(p.id) ? { ...p, id: `${p.id}:${crypto.randomUUID()}` } : p))
  return [...mine, ...added]
}

/** A preset gone from the bar leaves its colour on its blocks, so they look the same. */
export function keepColors(blocks: TimeBlock[], before: BlockPreset[], after: BlockPreset[]): TimeBlock[] {
  const gone = before.filter((p) => !after.some((a) => a.title === p.title))
  return blocks.map((b) => {
    const preset = gone.find((p) => p.title === b.title)
    return preset ? { ...b, color: preset.color } : b
  })
}

/** The presets of a plan that `mine` has nothing of that name for. */
export function newPresets(plan: PlanFile, mine: BlockPreset[]): BlockPreset[] {
  return plan.calendar.presets.filter((p) => !mine.some((m) => sameName(m.title, p.title)))
}

/**
 * The plan as it goes onto this PC: my presets stay, with the plan's new ones added or not.
 * Left out, the blocks of those presets don't come along, nor what was set on their classes.
 */
export function planWithMyPresets(plan: PlanFile, mine: BlockPreset[], addNew: boolean): PlanFile {
  const fresh = newPresets(plan, mine)
  if (addNew) return { ...plan, calendar: { blocks: plan.calendar.blocks, presets: mergePresets(mine, fresh, 'add'), presetsReady: true } }
  const blocks = plan.calendar.blocks.filter((b) => !fresh.some((p) => sameName(p.title, b.title)))
  const kept = new Set(blocks.map((b) => b.id))
  return { ...plan, calendar: { blocks, presets: mine, presetsReady: true }, classes: plan.classes.filter((c) => kept.has(c.blockId)) }
}

const KIND = 'bandicroc-presets'
const VERSION = 1

export interface PresetsFile {
  kind: typeof KIND
  version: typeof VERSION
  presets: BlockPreset[]
}

export const makePresetsFile = (presets: BlockPreset[]): PresetsFile => ({ kind: KIND, version: VERSION, presets })

function isPreset(p: unknown): p is BlockPreset {
  if (typeof p !== 'object' || p === null) return false
  const { id, title, emoji, color, minutes } = p as Record<string, unknown>
  return typeof id === 'string' && typeof title === 'string' && title.trim() !== '' && typeof color === 'string' && typeof minutes === 'number' && minutes > 0 && (emoji === undefined || typeof emoji === 'string')
}

/** The presets in a file's text. Null if it isn't a presets file, so a wrong file never touches them. */
export function readPresetsFile(text: string): BlockPreset[] | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof file !== 'object' || file === null) return null
  const { kind, version, presets } = file as Record<string, unknown>
  if (kind !== KIND || version !== VERSION || !Array.isArray(presets) || !presets.every(isPreset)) return null
  return presets.map((p) => ({ id: p.id, title: p.title.trim(), emoji: p.emoji ?? '', color: p.color, minutes: p.minutes, ...(p.countsAsLesson === false ? { countsAsLesson: false } : {}) }))
}
