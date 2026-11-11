import { dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { makeThemeFile, readThemeFile, type Theme } from '../shared/theme'

const FILTERS = [{ name: 'Bandicroc theme', extensions: ['json'] }]

/** Saves the theme as a file the user picks. Resolves to its path, or null if cancelled. */
export async function exportTheme(win: BrowserWindow, theme: Theme, folder: string): Promise<string | null> {
  const safe = theme.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'Theme'
  const { canceled, filePath } = await dialog.showSaveDialog(win, { title: 'Export theme', defaultPath: join(folder, `${safe} theme.json`), filters: FILTERS })
  if (canceled || !filePath) return null
  await fs.writeFile(filePath, JSON.stringify(makeThemeFile(theme), null, 2), 'utf8')
  return filePath
}

/** Reads a theme file the user picks, changing nothing. Null if cancelled. */
export async function importTheme(win: BrowserWindow): Promise<Theme | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import theme', properties: ['openFile'], filters: FILTERS })
  if (canceled || !filePaths[0]) return null
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readThemeFile(text) ?? 'unreadable'
}
