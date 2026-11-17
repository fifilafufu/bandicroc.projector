import { dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { exportFolder, rememberFolderOf } from './exportFolder'
import { makeThemeFile, readThemeFile, type Theme } from '../shared/theme'

const FILTERS = [{ name: 'Bandicroc theme', extensions: ['json'] }]

/** Saves the theme as a file the user picks. Resolves to its path, or null if cancelled. */
export async function exportTheme(win: BrowserWindow, theme: Theme): Promise<string | null> {
  const folder = await exportFolder()
  const safe = theme.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'Theme'
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title: 'Export theme', defaultPath: join(folder, `${safe} theme.json`), filters: FILTERS })
  if (canceled || !filePath) return null
  await rememberFolderOf(filePath)
  await fs.writeFile(filePath, JSON.stringify(makeThemeFile(theme), null, 2), 'utf8')
  return filePath
}

/** Reads a theme file the user picks, changing nothing. Null if cancelled. */
export async function importTheme(win: BrowserWindow): Promise<Theme | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import theme', defaultPath: await exportFolder(), properties: ['openFile'], filters: FILTERS })
  if (canceled || !filePaths[0]) return null
  await rememberFolderOf(filePaths[0])
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readThemeFile(text) ?? 'unreadable'
}
