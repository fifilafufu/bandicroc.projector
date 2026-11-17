import { app } from 'electron'
import { promises as fs } from 'node:fs'
import { dirname, join } from 'node:path'
import { nextNumberedName } from '../shared/exportNames'
import { loadSettings, updateSettings } from './store'

/** The folder plan, presets, goals and theme files were last exported to or imported from; Documents until then, or when it's gone. */
export async function exportFolder(): Promise<string> {
  const { exportFolder: saved } = await loadSettings()
  if (saved && (await fs.stat(saved).then((s) => s.isDirectory()).catch(() => false))) return saved
  return app.getPath('documents')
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
