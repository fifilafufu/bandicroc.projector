import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { EMPTY_CALENDAR, withLegacyPresets } from '../shared/blocks'
import { withFileLists } from '../shared/folders'
import { cleanOwnerName } from '../shared/docx'
import { cleanPartWord } from '../shared/answerSheet'
import { cleanThemes, type Theme } from '../shared/theme'
import { cleanToursSeen } from '../shared/tours'
import { dayKey } from '../shared/lessons'
import { DEFAULT_SETTINGS, FILE_SORTS, NOTES_BAR_PLACES, ZEN_NIGHTS, ZEN_SCENES, EXPORT_KINDS, type CalendarBlocks, type ClassRecord, type ExportKind, type Goal, type OpenTab, type Popout, type Rotation, ROTATIONS, type SavedScreen, type Settings } from '../shared/types'
import { WEEK_SHIFT_HIDES, ZEN_SHIFT_HIDES } from '../shared/focus'
import { cleanWindowState } from '../shared/windowState'
import { isTimeZone, TIME_FORMATS, WEEK_STARTS } from '../shared/clock'

/** Running from the project, BANDICROC_DATA_DIR can point the app at a test data folder. */
export const testDataDir = (): string | undefined => (!app.isPackaged && process.env.BANDICROC_DATA_DIR) || undefined
/** Where the app keeps its data. */
export const dataDir = (): string => testDataDir() || join(app.getPath('appData'), 'BandicrocProjector')
/** Data folder from before the app was renamed from Class Materials. A test data folder has none, so a test never touches the real one. */
const oldDataDir = (): string | null => (testDataDir() ? null : join(app.getPath('appData'), 'ClassMaterials'))

/** First start after the rename: if only the old data folder exists, move its settings.json into the new one. */
export async function migrateOldDataDir(): Promise<void> {
  const old = oldDataDir()
  const exists = (path: string) => fs.access(path).then(() => true, () => false)
  if (!old || (await exists(dataDir())) || !(await exists(join(old, 'settings.json')))) return
  await fs.mkdir(dataDir(), { recursive: true })
  await fs.rename(join(old, 'settings.json'), join(dataDir(), 'settings.json'))
}

/** For a hard reset: the old data folder's settings.json goes, so it can't come back as the settings; the folder too, if that leaves it empty. */
export async function forgetOldDataDir(): Promise<void> {
  const old = oldDataDir()
  if (!old) return
  await fs.rm(join(old, 'settings.json'), { force: true })
  await fs.rmdir(old).catch(() => {})
}

async function readJson<T>(name: string, fallback: T): Promise<T> {
  const path = join(dataDir(), name)
  let text: string
  try {
    text = await fs.readFile(path, 'utf8')
  } catch {
    // Missing file: start from defaults.
    return fallback
  }
  try {
    return JSON.parse(text) as T
  } catch {
    // Corrupt file: start from defaults instead of crashing, but keep it first ("<name>.broken-<time>"), as the next
    // save writes over it and it may be the only copy of my plan.
    await fs.copyFile(path, `${path}.broken-${new Date().toISOString().replace(/[:.]/g, '-')}`).catch(() => undefined)
    return fallback
  }
}

/** Set by a hard reset: from then on nothing is written, so a late save (the window position when it closes, a change still in flight) can't bring the old data back. */
let wiped = false

/** For a hard reset: waits for the saves in flight, then stops all saving and forgets the kept settings. Call before deleting the data folder. */
export async function stopSaving(): Promise<void> {
  await lastWrite.catch(() => undefined)
  wiped = true
  settingsNow = null
}

// Write to a temp file and rename, so a crash mid-write never leaves a half-written file.
async function writeJson(name: string, value: unknown): Promise<void> {
  if (wiped) return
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

/** The saved copies in notes-index.json; entries that aren't whole are left out. */
export async function loadNotesIndex(): Promise<NoteIndexEntry[]> {
  const index = await readJson<unknown>('notes-index.json', [])
  if (!Array.isArray(index)) return []
  return index.filter((e): e is NoteIndexEntry => typeof e?.originalPath === 'string' && typeof e?.copyPath === 'string')
}

// One write at a time: two at once would share the temp file, and a read-change-write could lose the other's change.
let lastWrite: Promise<unknown> = Promise.resolve()

function inTurn<T>(task: () => Promise<T>): Promise<T> {
  const run = lastWrite.catch(() => undefined).then(task)
  lastWrite = run
  return run
}

const writeInTurn = (name: string, value: unknown): Promise<void> => inTurn(() => writeJson(name, value))

/** Records a saved copy in notes-index.json, replacing its earlier entry. */
export function recordNote(originalPath: string, copyPath: string): Promise<void> {
  return inTurn(async () => {
    const index = await loadNotesIndex()
    const others = index.filter((e) => e.copyPath !== copyPath)
    await writeJson('notes-index.json', [...others, { originalPath, copyPath, lastEdited: new Date().toISOString() }])
  })
}

/** Changes the copy paths in the notes index, after notes were moved. */
export function rewriteNotesIndex(moved: (copyPath: string) => string): Promise<void> {
  return inTurn(async () => {
    const index = await loadNotesIndex()
    await writeJson('notes-index.json', index.map((e) => ({ ...e, copyPath: moved(e.copyPath) })))
  })
}

/** Takes a copy that was deleted out of the notes index. */
export function forgetNote(copyPath: string): Promise<void> {
  return inTurn(async () => {
    const index = await loadNotesIndex()
    await writeJson('notes-index.json', index.filter((e) => e.copyPath.toLowerCase() !== copyPath.toLowerCase()))
  })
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
  return Array.isArray(classes) ? withFileLists(classes) : []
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

async function readSettings(): Promise<Settings> {
  const saved = await readJson<Partial<Settings> & { mainFolder?: unknown; lastOpen?: unknown }>('settings.json', {})
  const { mainFolder: oldMainFolder, exportFolder: _oldExportFolder, lastOpen: _oldLastOpen, ...rest } = saved as typeof saved & { exportFolder?: unknown }
  const settings: Settings = { ...DEFAULT_SETTINGS, ...rest }
  // Settings from before there could be several main folders had one.
  if (!Array.isArray(saved.mainFolders)) settings.mainFolders = typeof oldMainFolder === 'string' && oldMainFolder ? [oldMainFolder] : []
  settings.mainFolders = settings.mainFolders.filter((f) => typeof f === 'string' && f !== '')
  if (typeof settings.folderNames !== 'object' || settings.folderNames === null || Array.isArray(settings.folderNames)) settings.folderNames = {}
  if (typeof settings.mainFolderNames !== 'object' || settings.mainFolderNames === null || Array.isArray(settings.mainFolderNames)) settings.mainFolderNames = {}
  if (!Array.isArray(settings.hiddenNames)) settings.hiddenNames = []
  if (typeof settings.hideDaysOff !== 'boolean') settings.hideDaysOff = false
  if (typeof settings.notificationSound !== 'boolean') settings.notificationSound = DEFAULT_SETTINGS.notificationSound
  if (typeof settings.toursOn !== 'boolean') settings.toursOn = DEFAULT_SETTINGS.toursOn
  if (!TIME_FORMATS.includes(settings.timeFormat)) settings.timeFormat = DEFAULT_SETTINGS.timeFormat
  if (!isTimeZone(settings.timeZone)) settings.timeZone = null
  if (!WEEK_STARTS.includes(settings.weekStart)) settings.weekStart = DEFAULT_SETTINGS.weekStart
  const sort = settings.fileSort as Partial<Settings['fileSort']> | null
  if (!sort || !FILE_SORTS.includes(sort.by!) || typeof sort.desc !== 'boolean') settings.fileSort = DEFAULT_SETTINGS.fileSort
  if (typeof settings.fillGrows !== 'boolean') settings.fillGrows = DEFAULT_SETTINGS.fillGrows
  if (typeof settings.pdfOnePage !== 'boolean') settings.pdfOnePage = DEFAULT_SETTINGS.pdfOnePage
  if (!NOTES_BAR_PLACES.includes(settings.notesBar)) settings.notesBar = DEFAULT_SETTINGS.notesBar
  settings.answerWord = cleanPartWord(settings.answerWord)
  if (typeof settings.devMode !== 'boolean') settings.devMode = DEFAULT_SETTINGS.devMode
  if (typeof settings.docTheme !== 'boolean') settings.docTheme = DEFAULT_SETTINGS.docTheme
  if (typeof settings.blockTextPanel !== 'boolean') settings.blockTextPanel = DEFAULT_SETTINGS.blockTextPanel
  if (typeof settings.aeroGloss !== 'boolean') settings.aeroGloss = DEFAULT_SETTINGS.aeroGloss
  if (typeof settings.aeroZen !== 'boolean') settings.aeroZen = DEFAULT_SETTINGS.aeroZen
  settings.openTabs = cleanOpenTabs(saved.openTabs, saved.lastOpen)
  settings.lastScreen = cleanScreen(saved.lastScreen)
  settings.popouts = Array.isArray(saved.popouts) ? saved.popouts.filter(isPopout) : []
  settings.imageRotation = cleanRotations(saved.imageRotation)
  settings.doneFiles = cleanDoneFiles(saved.doneFiles)
  // A scene that was removed (Street) falls back to the default.
  if (!ZEN_SCENES.includes(settings.zenScene)) settings.zenScene = DEFAULT_SETTINGS.zenScene
  if (!ZEN_NIGHTS.includes(settings.zenNights)) settings.zenNights = DEFAULT_SETTINGS.zenNights
  if (typeof settings.zenFlip !== 'boolean') settings.zenFlip = DEFAULT_SETTINGS.zenFlip
  if (!ZEN_SHIFT_HIDES.includes(settings.zenShiftHides)) settings.zenShiftHides = DEFAULT_SETTINGS.zenShiftHides
  if (!WEEK_SHIFT_HIDES.includes(settings.weekShiftHides)) settings.weekShiftHides = DEFAULT_SETTINGS.weekShiftHides
  if (typeof settings.zenTheme !== 'boolean') settings.zenTheme = DEFAULT_SETTINGS.zenTheme
  settings.ownerName = cleanOwnerName(saved.ownerName)
  if (typeof settings.signWork !== 'boolean') settings.signWork = DEFAULT_SETTINGS.signWork
  settings.windowState = cleanWindowState(saved.windowState)
  const folders = typeof settings.exportFolders === 'object' && settings.exportFolders !== null && !Array.isArray(settings.exportFolders) ? settings.exportFolders : {}
  settings.exportFolders = Object.fromEntries(Object.entries(folders).filter(([kind, path]) => EXPORT_KINDS.includes(kind as ExportKind) && typeof path === 'string' && path !== ''))
  if (typeof settings.notesExportFolder !== 'string' || settings.notesExportFolder === '') settings.notesExportFolder = null
  if (typeof settings.appFolder !== 'string' || settings.appFolder === '') settings.appFolder = null
  if (typeof settings.screenshotFolder !== 'string' || settings.screenshotFolder === '') settings.screenshotFolder = null
  if (typeof settings.notesNames !== 'object' || settings.notesNames === null || Array.isArray(settings.notesNames)) settings.notesNames = {}
  settings.toursSeen = cleanToursSeen(saved.toursSeen, oldMainFolder ?? settings.mainFolders[0])
  // First start (a new install, or after Reset everything): the calendar starts on this day, and the file is created
  // so it's there to inspect.
  if (Object.keys(saved).length === 0) {
    settings.calendarBeginsOn = dayKey(new Date())
    await writeJson('settings.json', settings)
  }
  return settings
}

// Settings are read from disk once and kept here: every file the UI shows checks them.
let settingsNow: Promise<Settings> | null = null

/** A copy of the settings, so a caller changing it never changes the kept ones. */
export async function loadSettings(): Promise<Settings> {
  settingsNow ??= readSettings().catch((error) => {
    settingsNow = null
    throw error
  })
  return structuredClone(await settingsNow)
}

/** Changes go one at a time, each on top of the one before, so two quick changes never undo each other. */
export function updateSettings(patch: Partial<Settings>): Promise<Settings> {
  return inTurn(async () => {
    const next = { ...(await loadSettings()), ...patch }
    await writeJson('settings.json', next)
    settingsNow = Promise.resolve(next)
    return structuredClone(next)
  })
}

/** Saved themes: the user's own and edited built-ins (under the built-in's id). */
/** Keeps the last 10 reports of drags that would have lost a block, to find out why. */
export function saveMoveReport(report: unknown): Promise<void> {
  return inTurn(async () => {
    const saved = await readJson<unknown>('move-problem.json', [])
    const list = Array.isArray(saved) ? saved : []
    await writeJson('move-problem.json', [...list, report].slice(-10))
  })
}

export async function loadThemes(): Promise<Theme[]> {
  return cleanThemes(await readJson<unknown>('themes.json', []))
}

export function saveThemes(themes: Theme[]): Promise<void> {
  return writeInTurn('themes.json', cleanThemes(themes))
}

/** The open viewer tabs as saved, without broken ones. An older settings file kept one file as `lastOpen`: it becomes the one tab. */
const ok = (t: unknown): t is OpenTab => {
  const tab = t as Partial<OpenTab> | null
  return !!tab && typeof tab.path === 'string' && typeof tab.notes === 'boolean' && ['home', 'calendar', 'folder'].includes(tab.from as string) && typeof tab.at === 'number'
}

function isPopout(value: unknown): value is Popout {
  if (!ok(value)) return false
  const p = value as Partial<Popout>
  if (typeof p.id !== 'string' || typeof p.pinned !== 'boolean') return false
  const b = p.bounds
  return b === undefined || (!!b && [b.x, b.y, b.width, b.height].every((n) => Number.isFinite(n)))
}

function cleanScreen(value: unknown): SavedScreen {
  const s = value as Partial<{ name: string; path: unknown; folder: unknown }> | null
  if (s?.name === 'calendar' || s?.name === 'empty') return { name: s.name }
  if (s?.name === 'category' && typeof s.path === 'string') return typeof s.folder === 'string' ? { name: 'category', path: s.path, folder: s.folder } : { name: 'category', path: s.path }
  return { name: 'home' }
}

function cleanOpenTabs(value: unknown, lastOpen: unknown): Settings['openTabs'] {
  const saved = value as Partial<Settings['openTabs']> | null | undefined
  if (!saved || !Array.isArray(saved.tabs)) return ok(lastOpen) ? { tabs: [lastOpen], active: 0 } : { tabs: [], active: null }
  const tabs = saved.tabs.filter(ok)
  const active = typeof saved.active === 'number' && saved.tabs[saved.active] && ok(saved.tabs[saved.active]) ? tabs.indexOf(saved.tabs[saved.active] as OpenTab) : null
  return { tabs, active }
}

/** Turned images as saved: only paths with a quarter turn, half turn or three quarters. */
function cleanRotations(value: unknown): Record<string, Rotation> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, Rotation> = {}
  for (const [path, turn] of Object.entries(value)) if (ROTATIONS.includes(turn as Rotation) && turn !== 0) out[path] = turn as Rotation
  return out
}

/** Files marked done as saved: path to a day, nothing else. */
function cleanDoneFiles(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const out: Record<string, string> = {}
  for (const [path, day] of Object.entries(value)) if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)) out[path] = day
  return out
}
