import { dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { nextNumberedName } from '../shared/exportNames'
import type { ExportKind } from '../shared/types'
import { appSubfolder } from './appFolder'
import { SETTINGS_IO_FOLDER } from './notes'
import { loadSettings, updateSettings } from './store'

/** Each kind's own folder in Import-export settings. */
export const EXPORT_SUBFOLDERS: Record<ExportKind, string> = { plan: 'Plans', presets: 'Presets', goals: 'Key dates', themes: 'Themes', backup: 'All settings' }

/**
 * Where a kind of file starts: the folder one was last saved to, or its own folder in Import-export settings (made if
 * missing) until then, or when that one is gone. Importing from somewhere doesn't change it.
 */
export async function exportFolder(kind: ExportKind): Promise<string> {
  const saved = (await loadSettings()).exportFolders[kind]
  if (saved && (await fs.stat(saved).then((s) => s.isDirectory()).catch(() => false))) return saved
  const folder = join(await appSubfolder(SETTINGS_IO_FOLDER), EXPORT_SUBFOLDERS[kind])
  await fs.mkdir(folder, { recursive: true })
  return folder
}

/** Remembers the folder of a file just exported, for the next file dialog of that kind. */
async function rememberFolderOf(kind: ExportKind, path: string): Promise<unknown> {
  const { exportFolders } = await loadSettings()
  return updateSettings({ exportFolders: { ...exportFolders, [kind]: dirname(path) } })
}

/** "<base> N.json" in the kind's folder, N the first number no file there has. */
export async function numberedPath(kind: ExportKind, base: string): Promise<string> {
  const folder = await exportFolder(kind)
  const names = await fs.readdir(folder).catch(() => [] as string[])
  return join(folder, nextNumberedName(base, names))
}

type Filters = Electron.FileFilter[]

/** Writes `data` as JSON to a file the user picks, starting at `defaultPath`. Resolves to the path, or null if cancelled. */
export async function saveJsonFile(win: BrowserWindow, kind: ExportKind, title: string, defaultPath: string, filters: Filters, data: unknown): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title, defaultPath, filters })
  if (canceled || !filePath) return null
  await rememberFolderOf(kind, filePath)
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8')
  return filePath
}

/** Reads a JSON file the user picks with `read`, changing nothing. Null if cancelled, 'unreadable' if `read` can't make sense of it. */
export async function pickJsonFile<T>(win: BrowserWindow, kind: ExportKind, title: string, filters: Filters, read: (text: string) => T | null): Promise<T | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title, defaultPath: await exportFolder(kind), properties: ['openFile'], filters })
  if (canceled || !filePaths[0]) return null
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return read(text) ?? 'unreadable'
}
