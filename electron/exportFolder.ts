import { dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { nextNumberedName } from '../shared/exportNames'
import { appSubfolder } from './appFolder'
import { SETTINGS_IO_FOLDER } from './notes'
import { loadSettings, updateSettings } from './store'

/** The folder plan, presets, goals and theme files were last exported to or imported from; Import-export settings in the app folder until then, or when it's gone. */
export async function exportFolder(): Promise<string> {
  const { exportFolder: saved } = await loadSettings()
  if (saved && (await fs.stat(saved).then((s) => s.isDirectory()).catch(() => false))) return saved
  return appSubfolder(SETTINGS_IO_FOLDER)
}

/** Remembers the folder of a file just exported or imported, for the next file dialog. */
export function rememberFolderOf(path: string): Promise<unknown> {
  return updateSettings({ exportFolder: dirname(path) })
}

/** "<base> N.json" in the remembered folder, N the first number no file there has. */
export async function numberedPath(base: string): Promise<string> {
  const folder = await exportFolder()
  const names = await fs.readdir(folder).catch(() => [] as string[])
  return join(folder, nextNumberedName(base, names))
}

type Filters = Electron.FileFilter[]

/** Writes `data` as JSON to a file the user picks, starting at `defaultPath`. Resolves to the path, or null if cancelled. */
export async function saveJsonFile(win: BrowserWindow, title: string, defaultPath: string, filters: Filters, data: unknown): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title, defaultPath, filters })
  if (canceled || !filePath) return null
  await rememberFolderOf(filePath)
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8')
  return filePath
}

/** Reads a JSON file the user picks with `read`, changing nothing. Null if cancelled, 'unreadable' if `read` can't make sense of it. */
export async function pickJsonFile<T>(win: BrowserWindow, title: string, filters: Filters, read: (text: string) => T | null): Promise<T | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title, defaultPath: await exportFolder(), properties: ['openFile'], filters })
  if (canceled || !filePaths[0]) return null
  await rememberFolderOf(filePaths[0])
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return read(text) ?? 'unreadable'
}
