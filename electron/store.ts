import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { EMPTY_CALENDAR } from '../shared/blocks'
import { DEFAULT_SETTINGS, type CalendarBlocks, type ClassRecord, type Lesson, type Settings } from '../shared/types'

export const dataDir = (): string => join(app.getPath('appData'), 'BandicrocProjector')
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

export async function loadLessons(): Promise<Lesson[]> {
  const lessons = await readJson<Lesson[]>('lessons.json', [])
  return Array.isArray(lessons) ? lessons : []
}

// One write at a time: two at once would share the temp file.
let lastWrite: Promise<unknown> = Promise.resolve()

function writeInTurn(name: string, value: unknown): Promise<void> {
  const write = lastWrite.catch(() => undefined).then(() => writeJson(name, value))
  lastWrite = write
  return write
}

export function saveLessons(lessons: Lesson[]): Promise<void> {
  return writeInTurn('lessons.json', lessons)
}

export async function loadBlocks(): Promise<CalendarBlocks> {
  const data = await readJson<CalendarBlocks>('blocks.json', EMPTY_CALENDAR)
  return { blocks: Array.isArray(data?.blocks) ? data.blocks : [], presets: Array.isArray(data?.presets) ? data.presets : [] }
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

export async function loadSettings(): Promise<Settings> {
  const saved = await readJson<Partial<Settings>>('settings.json', {})
  const settings = { ...DEFAULT_SETTINGS, ...saved }
  // Create the file on first start so it's there to inspect.
  if (Object.keys(saved).length === 0) await writeJson('settings.json', settings)
  return settings
}

export async function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await loadSettings()), ...patch }
  await writeJson('settings.json', next)
  return next
}
