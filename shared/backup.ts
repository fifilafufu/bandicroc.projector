import { planGoals } from './goals'
import { makePlan, readPlan, type PlanFile } from './plan'
import { cleanThemes, type Theme } from './theme'
import { DEFAULT_SETTINGS, type CalendarBlocks, type ClassRecord, type Goal, ROTATIONS, type Settings } from './types'

const KIND = 'bandicroc-backup'
const VERSION = 1

/** The parts of an all-settings file that can be brought in on their own. */
export type BackupPart = 'appearance' | 'shortcuts' | 'calendar' | 'goals' | 'folders' | 'other'

export const BACKUP_PARTS: { part: BackupPart; name: string; holds: string }[] = [
  { part: 'appearance', name: 'Appearance', holds: 'theme, your own themes, interface size, zen, latitude, time format, time zone, first day of the week and views' },
  { part: 'shortcuts', name: 'Keyboard shortcuts', holds: 'your own keys' },
  { part: 'calendar', name: 'Calendar', holds: 'blocks, presets, topics, links, done marks, colours, days off and time range' },
  { part: 'goals', name: 'Key dates', holds: 'every key date with its date and file' },
  { part: 'folders', name: 'Folders', holds: 'main folders and their names, tile names and eyes, files marked done, turned images, where the app folder is' },
  { part: 'other', name: 'Other', holds: 'my name, notifications and the tours already seen' }
]

/** The settings each part carries. The calendar's own settings travel in its plan. */
const PART_SETTINGS: Record<Exclude<BackupPart, 'calendar' | 'goals'>, (keyof Settings)[]> = {
  appearance: ['themeMode', 'themeId', 'uiScale', 'categoryView', 'fileSort', 'pdfSidebar', 'pdfOnePage', 'notesBar', 'fillGrows', 'answerWord', 'calendarView', 'zenScene', 'zenZoom', 'zenNights', 'zenFlip', 'zenShiftHides', 'weekShiftHides', 'zenTheme', 'docTheme', 'blockTextPanel', 'aeroGloss', 'aeroZen', 'breath', 'latitude', 'hideDaysOff', 'timeFormat', 'timeZone', 'weekStart'],
  shortcuts: ['shortcuts'],
  folders: ['mainFolders', 'mainFolderNames', 'folderNames', 'hiddenNames', 'doneFiles', 'imageRotation', 'appFolder', 'screenshotFolder', 'notesNames'],
  other: ['ownerName', 'signWork', 'notifications', 'breakNotifications', 'notificationSound', 'toursSeen', 'toursOn']
}
const SAVED_KEYS = Object.values(PART_SETTINGS).flat()

/** Everything the app keeps, in one file: settings (without the window place and the last export folders), own themes and the whole plan with goals. */
export interface BackupFile {
  kind: typeof KIND
  version: typeof VERSION
  settings: Partial<Settings>
  themes: Theme[]
  plan: PlanFile
}

export function makeBackup(settings: Settings, themes: Theme[], calendar: CalendarBlocks, classes: ClassRecord[], goals: Goal[]): BackupFile {
  const kept = Object.fromEntries(SAVED_KEYS.map((key) => [key, settings[key]])) as Partial<Settings>
  return { kind: KIND, version: VERSION, settings: kept, themes, plan: makePlan(calendar, classes, goals, settings) }
}

const isFields = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/** A saved setting only when it has the same shape as its default; the app cleans the values further on start. */
function sameShape(key: keyof Settings, value: unknown): boolean {
  const fallback = DEFAULT_SETTINGS[key]
  if (fallback === null) return value === null || typeof value === 'string'
  if (Array.isArray(fallback)) return Array.isArray(value)
  if (isFields(fallback)) return isFields(value)
  return typeof value === typeof fallback
}

/** The backup in a file's text. Null if it isn't one, so a wrong file never touches anything. */
export function readBackup(text: string): BackupFile | null {
  let file: unknown
  try {
    file = JSON.parse(text)
  } catch {
    return null
  }
  if (!isFields(file) || file.kind !== KIND || file.version !== VERSION || !isFields(file.settings)) return null
  const plan = readPlan(JSON.stringify(file.plan))
  if (!plan) return null
  const raw = file.settings
  const settings = Object.fromEntries(SAVED_KEYS.filter((key) => key in raw && sameShape(key, raw[key])).map((key) => [key, raw[key]])) as Partial<Settings>
  // Files marked done: a path and the day it was done, nothing else.
  if (settings.doneFiles) settings.doneFiles = Object.fromEntries(Object.entries(settings.doneFiles).filter(([, day]) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)))
  // Turned images: a path and a quarter turn, nothing else.
  if (settings.imageRotation) settings.imageRotation = Object.fromEntries(Object.entries(settings.imageRotation).filter(([, turn]) => ROTATIONS.includes(turn)))
  return { kind: KIND, version: VERSION, settings, themes: cleanThemes(file.themes), plan }
}

/** What bringing in these parts writes: a settings patch, and the themes, calendar, classes and goals when they change. */
export interface BackupChanges {
  settings: Partial<Settings>
  themes?: Theme[]
  calendar?: CalendarBlocks
  classes?: ClassRecord[]
  goals?: Goal[]
}

/**
 * The changes for the ticked parts. Calendar without Goals keeps my goals (blocks ending at a goal of the file keep
 * their date); Goals without Calendar puts the file's goals on my blocks the same way.
 */
export function backupChanges(file: BackupFile, parts: BackupPart[], mine: { calendar: CalendarBlocks; goals: Goal[] }): BackupChanges {
  const has = (part: BackupPart) => parts.includes(part)
  const settings: Partial<Settings> = {}
  for (const part of Object.keys(PART_SETTINGS) as (keyof typeof PART_SETTINGS)[]) {
    if (!has(part)) continue
    for (const key of PART_SETTINGS[part]) if (key in file.settings) Object.assign(settings, { [key]: file.settings[key] })
  }
  const changes: BackupChanges = { settings }
  if (has('appearance')) changes.themes = file.themes
  const { plan } = file
  if (has('calendar')) {
    Object.assign(settings, plan.settings)
    const result = planGoals(plan.calendar.blocks, plan.goals, mine.goals, has('goals') ? 'replace' : 'keep')
    changes.calendar = { ...plan.calendar, blocks: result.blocks, presetsReady: true }
    changes.classes = plan.classes
    if (has('goals')) changes.goals = result.goals
  } else if (has('goals')) {
    // My blocks, with my goals swapped for the file's: same name and date carries over, the rest keep their date.
    const result = planGoals(mine.calendar.blocks, mine.goals, plan.goals, 'keep')
    changes.goals = result.goals
    changes.calendar = { ...mine.calendar, blocks: result.blocks }
  }
  return changes
}
