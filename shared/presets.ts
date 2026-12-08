import type { PlanFile } from './plan'
import type { BlockPreset, TimeBlock } from './types'

export type StarterKind = 'job' | 'student' | 'free' | 'own'

export interface StarterChoice {
  preset: BlockPreset
  /** Ticked when the grid opens. */
  ticked: boolean
  /** The heading it shows under in the grid. */
  group: string
}

export interface StarterSet {
  kind: StarterKind
  title: string
  emoji: string
  text: string
  choices: StarterChoice[]
}

type Choice = Omit<StarterChoice, 'group'>

const preset = (title: string, emoji: string, color: string, minutes: number, countsAsLesson = true): BlockPreset => ({ id: `starter:${title}`, title, emoji, color, minutes, countsAsLesson })
const on = (p: BlockPreset): Choice => ({ preset: p, ticked: true })
const off = (p: BlockPreset): Choice => ({ preset: p, ticked: false })
const group = (name: string, choices: Choice[]): StarterChoice[] => choices.map((c) => ({ ...c, group: name }))

/** In every set, ticked, and can be unticked like the rest. */
const BASE = [on(preset('Meal', '🍎', 'green-light', 30, false)), on(preset('Sleep', '😴', 'purple-light', 480, false)), on(preset('Shower', '🚿', 'teal-light', 30, false))]

/** Everyday life, in both the job and the student sets. */
const LIFE = [
  off(preset('Gym', '🏋️', 'red-mid', 60, false)),
  off(preset('Exercise', '🤸', 'red-light', 45, false)),
  off(preset('Chores', '🧹', 'yellow-mid', 60, false)),
  off(preset('Shopping', '🛒', 'orange-mid', 60, false)),
  off(preset('Doctor', '🩺', 'teal-mid', 60, false)),
  off(preset('Dentist', '🦷', 'blue-light', 60, false)),
  off(preset('Family time', '🏡', 'green-mid', 120, false)),
  off(preset('Social', '🎉', 'pink-mid', 120, false)),
  off(preset('Friends', '🤗', 'orange-light', 120, false)),
  off(preset('Hobby', '🧶', 'pink-light', 60, false)),
  off(preset('Rest', '🛋️', 'purple-light', 60, false)),
  off(preset('Free time', '🌿', 'green-light', 120, false)),
  off(preset('Side project', '🚀', 'blue-mid', 120, false))
]

/** No country flags: Windows shows those as letters. Classes are 1 hour; lectures, seminars, labs, studios and workshops 90. */
export const STARTER_SETS: StarterSet[] = [
  {
    kind: 'job',
    title: 'employed',
    emoji: '💼',
    text: 'Work, meetings and the time around them. For any kind of work.',
    choices: [
      ...group('Every day', [...BASE, on(preset('Errands', '📮', 'orange-dark', 60, false)), ...LIFE]),
      ...group('Work', [
        on(preset('Work', '💼', 'blue-mid', 480)),
        off(preset('Deep work', '🧠', 'purple-dark', 120)),
        off(preset('Focus time', '🎧', 'purple-mid', 90)),
        on(preset('Meeting', '🗣️', 'purple-light', 60)),
        off(preset('1:1', '👥', 'teal-mid', 30)),
        off(preset('Standup', '🧍', 'teal-light', 15)),
        off(preset('Email', '📧', 'teal-dark', 30)),
        off(preset('Admin', '🗂️', 'yellow-mid', 30)),
        off(preset('Calls', '📞', 'green-mid', 30)),
        off(preset('Client meeting', '🤝', 'orange-mid', 60)),
        off(preset('Planning', '🗓️', 'blue-light', 60)),
        off(preset('Review', '🔍', 'blue-dark', 60)),
        off(preset('Training', '🏅', 'green-dark', 60)),
        off(preset('Learning', '📚', 'green-light', 60)),
        off(preset('Deadline', '🚩', 'red-mid', 30, false))
      ]),
      ...group('Breaks and travel', [
        on(preset('Commute', '🚌', 'yellow-light', 30, false)),
        off(preset('Business travel', '✈️', 'blue-mid', 480, false))
      ]),
      ...group('Shifts and days', [
        off(preset('Morning shift', '🌅', 'orange-light', 480)),
        off(preset('Afternoon shift', '🌇', 'orange-mid', 480)),
        off(preset('Night shift', '🌙', 'purple-dark', 480)),
        off(preset('On-call', '📟', 'red-mid', 480)),
        off(preset('Overtime', '⏰', 'red-dark', 60)),
        off(preset('Remote day', '🏠', 'teal-mid', 480, false)),
        off(preset('Office day', '🏢', 'blue-dark', 480, false)),
        off(preset('Vacation', '🏖️', 'yellow-light', 480, false)),
        off(preset('PTO', '🌴', 'green-light', 480, false)),
        off(preset('Sick day', '🤒', 'red-light', 480, false))
      ])
    ]
  },
  {
    kind: 'student',
    title: 'a student',
    emoji: '🎒',
    text: 'Tick the subjects and classes you have. Each one becomes a tickable preset.',
    choices: [
      ...group('Every day', [...BASE, off(preset('Errands', '📮', 'orange-dark', 60, false)), ...LIFE]),
      ...group('School subjects', [
        on(preset('Maths', '📐', 'purple-mid', 60)),
        off(preset('Polish', '🥟', 'red-mid', 60)),
        off(preset('Literature', '📜', 'red-dark', 60)),
        on(preset('English', '☕', 'blue-mid', 60)),
        off(preset('German', '🥨', 'yellow-mid', 60)),
        off(preset('French', '🥐', 'orange-light', 60)),
        off(preset('Spanish', '💃', 'red-light', 60)),
        off(preset('Biology', '🧬', 'green-dark', 60)),
        off(preset('Chemistry', '🧪', 'teal-mid', 60)),
        off(preset('Physics', '⚛️', 'blue-dark', 60)),
        off(preset('Geography', '🌍', 'green-mid', 60)),
        on(preset('History', '🏛️', 'orange-mid', 60)),
        off(preset('Civics', '⚖️', 'purple-dark', 60)),
        off(preset('Social studies', '🗳️', 'pink-light', 60)),
        off(preset('Computer science', '💻', 'blue-light', 60)),
        off(preset('Art', '🖌️', 'pink-mid', 60)),
        off(preset('Art history', '🎨', 'pink-dark', 60)),
        off(preset('Music', '🎵', 'purple-light', 60)),
        off(preset('PE', '🏃', 'orange-dark', 60)),
        off(preset('Religion', '🕊️', 'yellow-dark', 60)),
        off(preset('Ethics', '🤔', 'yellow-light', 60)),
        off(preset('Homeroom', '🏫', 'teal-light', 60)),
        off(preset('Form time', '🔔', 'green-light', 60))
      ]),
      ...group('University', [
        off(preset('Lecture', '🎓', 'blue-mid', 90)),
        off(preset('Seminar', '💬', 'teal-mid', 90)),
        off(preset('Lab', '🔬', 'green-mid', 90)),
        off(preset('Studio', '🖼️', 'pink-mid', 90)),
        off(preset('Workshop', '🛠️', 'orange-dark', 90)),
        off(preset('Tutorial', '🧩', 'purple-mid', 60)),
        off(preset('Recitation', '🗣️', 'orange-mid', 60)),
        off(preset('Exam', '✍️', 'red-dark', 90)),
        off(preset('Office hours', '🚪', 'yellow-mid', 30)),
        off(preset('Consultation', '🙋', 'yellow-light', 30)),
        off(preset('Group project', '👥', 'teal-dark', 60)),
        off(preset('Thesis work', '📑', 'purple-dark', 120))
      ]),
      ...group('Study and activities', [
        on(preset('Homework', '📝', 'yellow-light', 60)),
        off(preset('Revision', '🔁', 'teal-light', 60)),
        off(preset('Exam prep', '🎯', 'red-mid', 60)),
        off(preset('Reading', '📖', 'teal-mid', 60)),
        off(preset('Tutoring', '🤓', 'blue-light', 60)),
        off(preset('Club', '♟️', 'purple-light', 60)),
        off(preset('Sports training', '⚽', 'green-mid', 90)),
        off(preset('Instrument lesson', '🎻', 'pink-light', 60)),
        off(preset('Language course', '🗺️', 'blue-dark', 90))
      ]),
      ...group('Breaks and travel', [
        off(preset('Commute', '🚌', 'yellow-light', 30, false)),
        off(preset('Break', '🧃', 'orange-light', 15, false))
      ])
    ]
  },
  {
    kind: 'free',
    title: 'free',
    emoji: '🌿',
    text: 'Tick what fills your days.',
    choices: [
      ...group('Every day', BASE),
      ...group('Your time', [
        on(preset('Hobby', '🧶', 'pink-mid', 60)),
        on(preset('Exercise', '🏋️', 'red-mid', 60)),
        on(preset('Friends', '🤗', 'orange-mid', 120)),
        on(preset('Reading', '📖', 'teal-mid', 60)),
        on(preset('Chores', '🧹', 'yellow-mid', 60)),
        off(preset('Gaming', '🎮', 'purple-mid', 60)),
        off(preset('Walk', '🚶', 'green-mid', 45)),
        off(preset('Cooking', '🍳', 'orange-light', 60)),
        off(preset('Learning', '🧠', 'blue-mid', 60)),
        off(preset('Music', '🎸', 'purple-light', 60)),
        off(preset('Films', '🎬', 'blue-dark', 120)),
        off(preset('Garden', '🌱', 'green-dark', 60))
      ])
    ]
  },
  {
    kind: 'own',
    title: 'creative',
    emoji: '✏️',
    text: 'Start with the basics, or untick them to start empty, and add your own with +.',
    choices: group('Every day', BASE)
  }
]

/** Preset names match whatever their case and spaces at the ends. */
export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase()

/** `incoming` instead of `mine`, or added after them; one already there by name is skipped and keeps mine. */
export function mergePresets(mine: BlockPreset[], incoming: BlockPreset[], mode: 'replace' | 'add'): BlockPreset[] {
  const unique = incoming.filter((p, i) => incoming.findIndex((o) => sameName(o.title, p.title)) === i)
  if (mode === 'replace') return unique
  const ids = new Set(mine.map((p) => p.id))
  const added = unique.filter((p) => !mine.some((m) => sameName(m.title, p.title))).map((p) => (ids.has(p.id) ? { ...p, id: `${p.id}:${crypto.randomUUID()}` } : p))
  return [...mine, ...added]
}

/** The ids of the presets in `incoming` that Add to mine would add: a name I don't have, the first of its name in the file. */
export function addedByAdd(mine: BlockPreset[], incoming: BlockPreset[]): Set<string> {
  return new Set(
    incoming.filter((p, i) => incoming.findIndex((o) => sameName(o.title, p.title)) === i && !mine.some((m) => sameName(m.title, p.title))).map((p) => p.id)
  )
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
 * The plan as it goes onto this PC: my presets stay, with the plan's new ones added: all (true), none (false) or
 * those whose ids are listed. Left out, the blocks of a preset don't come along, nor what was set on their classes.
 */
export function planWithMyPresets(plan: PlanFile, mine: BlockPreset[], add: boolean | string[]): PlanFile {
  const fresh = newPresets(plan, mine)
  const added = fresh.filter((p) => (typeof add === 'boolean' ? add : add.includes(p.id)))
  const left = fresh.filter((p) => !added.includes(p))
  if (left.length === 0) return { ...plan, calendar: { blocks: plan.calendar.blocks, presets: mergePresets(mine, added, 'add'), presetsReady: true } }
  const blocks = plan.calendar.blocks.filter((b) => !left.some((p) => sameName(p.title, b.title)))
  const kept = new Set(blocks.map((b) => b.id))
  const presets = added.length > 0 ? mergePresets(mine, added, 'add') : mine
  return { ...plan, calendar: { blocks, presets, presetsReady: true }, classes: plan.classes.filter((c) => kept.has(c.blockId)) }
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
  return presets.map((p) => ({ id: p.id, title: p.title.trim(), emoji: p.emoji ?? '', color: p.color, minutes: p.minutes, ...(p.countsAsLesson === false ? { countsAsLesson: false } : {}), ...(p.asBreak === true ? { asBreak: true } : {}) }))
}

/** Old name to new name of each of my presets renamed in Starter sets (`mineHere`: mine as they were, by the id they have there). */
export function renamedHere(chosen: BlockPreset[], mineHere: Map<string, BlockPreset>): Map<string, string> {
  const renamed = new Map<string, string>()
  for (const p of chosen) {
    const was = mineHere.get(p.id)
    if (was && was.title !== p.title) renamed.set(was.title, p.title)
  }
  return renamed
}
