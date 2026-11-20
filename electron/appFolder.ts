import { app, dialog, shell, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { isInside, isSupportedFile } from './files'
import { APP_FOLDER, NOTES_FOLDER, NOTES_IO_FOLDER, SETTINGS_IO_FOLDER, notesNameFor, originalNameOf, rootsIn, type NotesRoots } from './notes'
import { loadSettings, rewriteNotesIndex, updateSettings } from './store'

/** The app folder: where I chose it, or Documents\Bandicroc Projector. */
export async function appFolder(): Promise<string> {
  const { appFolder: chosen } = await loadSettings()
  return chosen ?? join(app.getPath('documents'), APP_FOLDER)
}

/** A folder in the app folder, made if it isn't there yet. */
export async function appSubfolder(name: typeof NOTES_FOLDER | typeof NOTES_IO_FOLDER | typeof SETTINGS_IO_FOLDER): Promise<string> {
  const folder = join(await appFolder(), name)
  await fs.mkdir(folder, { recursive: true })
  return folder
}

const sameKey = (a: string, b: string) => resolve(a).toLowerCase() === resolve(b).toLowerCase()

// Names are given one at a time, so two main folders with the same name never get the same notes folder.
let naming: Promise<unknown> = Promise.resolve()

/**
 * The name of a main folder's own folders in My notes and Import-export notes, given once and kept. A main folder
 * that took the place of one no longer on Home (Change… on Home, after moving the materials) gets that one's name
 * back when it has the same folder name, so its notes are found again.
 */
export function notesName(mainFolder: string): Promise<string> {
  const run = naming.catch(() => undefined).then(async () => {
    const { notesNames, mainFolders } = await loadSettings()
    const known = Object.entries(notesNames).find(([path]) => sameKey(path, mainFolder))
    if (known) return known[1]
    const wanted = notesNameFor(mainFolder, [])
    const left = Object.entries(notesNames).find(([path, name]) => name.toLowerCase() === wanted.toLowerCase() && !mainFolders.some((m) => sameKey(m, path)))
    const kept = left ? Object.fromEntries(Object.entries(notesNames).filter(([path]) => path !== left[0])) : notesNames
    const name = left ? left[1] : notesNameFor(mainFolder, Object.values(notesNames))
    await updateSettings({ notesNames: { ...kept, [mainFolder]: name } })
    return name
  })
  naming = run
  return run
}

/** Where a main folder's notes go. */
export async function notesRoots(mainFolder: string): Promise<NotesRoots> {
  return rootsIn(await appFolder(), await notesName(mainFolder))
}

/** Why a folder can't hold the app folder, or null when it can: never inside or around a main folder. */
export function appFolderProblem(target: string, mainFolders: string[]): string | null {
  if (mainFolders.some((m) => isInside(m, target) || isInside(target, m))) return 'Pick a place outside your main folders, and not one that holds them.'
  return null
}

async function exists(path: string): Promise<boolean> {
  return fs.access(path).then(
    () => true,
    () => false
  )
}

/** Moves a file or folder, also to another drive (copy, then remove). */
async function move(from: string, to: string): Promise<void> {
  await fs.mkdir(dirname(to), { recursive: true })
  try {
    await fs.rename(from, to)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error
    await fs.cp(from, to, { recursive: true, errorOnExist: true, force: false })
    await fs.rm(from, { recursive: true, force: true })
  }
}

/**
 * Change… in Settings: picks where the app folder goes and moves it there with everything in it. The folder picked
 * becomes the app folder if it's called "Bandicroc Projector", else one is made in it. Resolves to the new place, or
 * null if cancelled.
 */
export async function chooseAppFolder(win: BrowserWindow | null): Promise<string | null> {
  const old = await appFolder()
  const options = { title: 'Choose where the Bandicroc Projector folder goes', defaultPath: dirname(old), properties: ['openDirectory' as const, 'createDirectory' as const] }
  const result = win ? await dialog.showOpenDialog(win, options) : await dialog.showOpenDialog(options)
  const picked = result.canceled ? undefined : result.filePaths[0]
  if (!picked) return null
  const target = basename(picked).toLowerCase() === APP_FOLDER.toLowerCase() ? resolve(picked) : join(resolve(picked), APP_FOLDER)
  if (sameKey(target, old)) return old
  const problem = appFolderProblem(target, (await loadSettings()).mainFolders)
  if (problem) throw new Error(problem)
  if (isInside(old, target)) throw new Error('Pick a place outside the Bandicroc Projector folder itself.')
  if (await exists(old)) {
    if (await exists(target)) {
      if ((await fs.readdir(target)).length > 0) throw new Error('There is already a Bandicroc Projector folder with files there. Pick another place.')
      await fs.rmdir(target)
    }
    await move(old, target)
  }
  await rewriteNotesIndex((path) => (isInside(old, path) ? join(target, relative(old, path)) : path))
  // The remembered export places inside the old folder move with it.
  const { exportFolders, notesExportFolder } = await loadSettings()
  const moved = (p: string | null) => (p && isInside(old, p) ? join(target, relative(old, p)) : p)
  const movedExports = Object.fromEntries(Object.entries(exportFolders).map(([kind, p]) => [kind, moved(p)]))
  await updateSettings({ appFolder: target, exportFolders: movedExports, notesExportFolder: moved(notesExportFolder) })
  return target
}

/** Opens the app folder in Explorer. */
export async function openAppFolder(): Promise<void> {
  const folder = await appFolder()
  await fs.mkdir(folder, { recursive: true })
  await shell.openPath(folder)
}

/** Files with notes merged in, kept next to their marks before there were import/export folders: "<file>" with "<file>.marks.json". */
async function exportedCopies(folder: string): Promise<string[]> {
  const found: string[] = []
  const walk = async (dir: string) => {
    const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
    const names = new Set(entries.map((e) => e.name.toLowerCase()))
    for (const e of entries) {
      const path = join(dir, e.name)
      if (e.isDirectory()) await walk(path)
      else if (isSupportedFile(path) && names.has(`${e.name.toLowerCase()}.marks.json`)) found.push(path)
    }
  }
  await walk(folder)
  return found
}

/**
 * Moves the notes from before the app folder in: the old "My notes" next to each main folder. What mirrors that main
 * folder (its folders and files by name) goes to its folder in My notes, exported copies on to Import-export notes,
 * and the notes index follows. The old folder is removed once empty; anything left (from a main folder no longer on
 * Home) stays where it is. Never touches a main folder.
 */
export async function moveOldNotesIn(): Promise<void> {
  const { mainFolders } = await loadSettings()
  const moves: [string, string][] = []
  try {
    await moveEach(mainFolders, moves)
  } finally {
    // Each index entry follows the move of the file itself, or of a folder it was in, also when a later move failed.
    if (moves.length > 0)
      await rewriteNotesIndex((path) => {
        for (const [from, to] of moves) if (sameKey(path, from) || isInside(from, path)) return join(to, relative(from, path))
        return path
      })
  }
}

async function moveEach(mainFolders: string[], moves: [string, string][]): Promise<void> {
  for (const mainFolder of mainFolders) {
    const main = resolve(mainFolder)
    if (dirname(main) === main) continue
    const old = join(dirname(main), NOTES_FOLDER)
    if (!(await exists(old)) || mainFolders.some((m) => isInside(old, m) || isInside(m, old))) continue
    const roots = await notesRoots(mainFolder)
    const mine = new Set((await fs.readdir(main).catch(() => [] as string[])).map((n) => n.toLowerCase()))
    for (const entry of await fs.readdir(old)) {
      if (!mine.has(entry.toLowerCase()) && !mine.has(originalNameOf(entry))) continue
      const to = join(roots.notes, entry)
      if (await exists(to)) continue
      await move(join(old, entry), to)
      moves.push([join(old, entry), to])
    }
    for (const copy of await exportedCopies(roots.notes)) {
      const to = join(roots.exports, relative(roots.notes, copy))
      if (await exists(to)) continue
      await move(copy, to)
      moves.push([copy, to])
    }
    if ((await fs.readdir(old).catch(() => ['?'])).length === 0) await fs.rmdir(old).catch(() => {})
  }
}
