import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { EMPTY_CALENDAR, withLegacyPresets } from '../shared/blocks'
import { cleanThemes, type Theme } from '../shared/theme'
import { cleanToursSeen } from '../shared/tours'
import { DEFAULT_SETTINGS, ZEN_NIGHTS, ZEN_SCENES, type CalendarBlocks, type ClassRecord, type Goal, type Settings } from '../shared/types'

/** Where the app keeps its data. Running from the project, BANDICROC_DATA_DIR can point it at a test folder instead. */
export const dataDir = (): string => (!app.isPackaged && process.env.BANDICROC_DATA_DIR) || join(app.getPath('appData'), 'BandicrocProjector')
/** Data folder from before the app was renamed from Class Materials. */
const oldDataDir = (): string => join(app.getPath('appData'), 'ClassMaterials')

/** First start after the rename: if only the old data folder exists, move its settings.json into the new one. */
export async function migrateOldDataDir(): Promise<void> {
  const exists = (path: string) => fs.access(path).then(() => true, () => false)
  if ((await exists(dataDir())) || !(await exists(join(oldDataDir(), 'settings.json')))) return
  await fs.mkdir(dataDir(), { recursive: true })
  await fs.rename(join(oldDataDir(), 'settings.json'), join(dataDir(), 'settings.json'))
}

async function readJson<T>(name: string, fallback: T): Promise<T> {
  try {
    return JSON.parse(await fs.readFile(join(dataDir(), name), 'utf8')) as T
  } catch {
    // Missing or corrupt file: start from defaults instead of crashing.
    return fallback
  }
}

// Write to a temp file and rename, so a crash mid-write never leaves a half-written file.
async function writeJson(name: string, value: unknown): Promise<void> {
  await fs.mkdir(dataDir(), { recursive: true })
  const target = join(dataDir(), name)
  const temp = `${target}.tmp`
  await fs.writeFile(temp, JSON.stringify(value, null, 2), 'utf8')
  await fs.rename(temp, target)
}

interface NoteIndexEntry {
  originalPath: string
  copyPath: string
  /** ISO date and time of the last save. */
  lastEdited: string
}

/** Records a saved copy in notes-index.json, replacing its earlier entry. */
export async function recordNote(originalPath: string, copyPath: string): Promise<void> {
  const index = await readJson<NoteIndexEntry[]>('notes-index.json', [])
  const others = index.filter((e) => e.copyPath !== copyPath)
  await writeJson('notes-index.json', [...others, { originalPath, copyPath, lastEdited: new Date().toISOString() }])
}

// One write at a time: two at once would share the temp file.
let lastWrite: Promise<unknown> = Promise.resolve()

function writeInTurn(name: string, value: unknown): Promise<void> {
  const write = lastWrite.catch(() => undefined).then(() => writeJson(name, value))
  lastWrite = write
  return write
}

export async function loadBlocks(): Promise<CalendarBlocks> {
  const data = await readJson<CalendarBlocks>('blocks.json', EMPTY_CALENDAR)
  const blocks = Array.isArray(data?.blocks) ? data.blocks : []
  const presets = Array.isArray(data?.presets) ? data.presets : []
  if (typeof data?.presetsReady === 'boolean') return { blocks, presets, presetsReady: data.presetsReady }
  // A calendar from before starter sets keeps the presets that were built in then, as its own.
  if (blocks.length > 0 || presets.length > 0) return { blocks, presets: withLegacyPresets(presets), presetsReady: true }
  return { blocks, presets, presetsReady: false }
}

export function saveBlocks(data: CalendarBlocks): Promise<void> {
  return writeInTurn('blocks.json', data)
}

export async function loadClasses(): Promise<ClassRecord[]> {
  const classes = await readJson<ClassRecord[]>('classes.json', [])
  return Array.isArray(classes) ? classes : []
}

export function saveClasses(classes: ClassRecord[]): Promise<void> {
  return writeInTurn('classes.json', classes)
}

export async function loadGoals(): Promise<Goal[]> {
  const goals = await readJson<Goal[]>('goals.json', [])
  return Array.isArray(goals) ? goals : []
}

export function saveGoals(goals: Goal[]): Promise<void> {
  return writeInTurn('goals.json', goals)
}

export async function loadSettings(): Promise<Settings> {
  const saved = await readJson<Partial<Settings>>('settings.json', {})
  const settings = { ...DEFAULT_SETTINGS, ...saved }
  // A scene that was removed (Street) falls back to the default.
  if (!ZEN_SCENES.includes(settings.zenScene)) settings.zenScene = DEFAULT_SETTINGS.zenScene
  if (!ZEN_NIGHTS.includes(settings.zenNights)) settings.zenNights = DEFAULT_SETTINGS.zenNights
  if (typeof settings.zenFlip !== 'boolean') settings.zenFlip = DEFAULT_SETTINGS.zenFlip
  if (typeof settings.zenTheme !== 'boolean') settings.zenTheme = DEFAULT_SETTINGS.zenTheme
  settings.toursSeen = cleanToursSeen(saved.toursSeen, saved.mainFolder)
  // Create the file on first start so it's there to inspect.
  if (Object.keys(saved).length === 0) await writeJson('settings.json', settings)
  return settings
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await loadSettings()), ...patch }
  await writeJson('settings.json', next)
  return next
}

/** Saved themes: the user's own and edited built-ins (under the built-in's id). */
export async function loadThemes(): Promise<Theme[]> {
  return cleanThemes(await readJson<unknown>('themes.json', []))
}

export function saveThemes(themes: Theme[]): Promise<void> {
  return writeInTurn('themes.json', cleanThemes(themes))
}
