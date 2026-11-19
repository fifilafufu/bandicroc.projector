import type { BrowserWindow } from 'electron'
import { join } from 'node:path'
import { exportFolder, pickJsonFile, saveJsonFile } from './exportFolder'
import { makeThemeFile, readThemeFile, type Theme } from '../shared/theme'

const FILTERS = [{ name: 'Bandicroc theme', extensions: ['json'] }]

/** Saves the theme as a file the user picks. Resolves to its path, or null if cancelled. */
export async function exportTheme(win: BrowserWindow, theme: Theme): Promise<string | null> {
  const safe = theme.name.replace(/[\/:*?"<>|]/g, '').trim() || 'Theme'
  return saveJsonFile(win, 'Export theme', join(await exportFolder(), `${safe} theme.json`), FILTERS, makeThemeFile(theme))
}

/** Reads a theme file the user picks, changing nothing. Null if cancelled. */
export function importTheme(win: BrowserWindow): Promise<Theme | 'unreadable' | null> {
  return pickJsonFile(win, 'Import theme', FILTERS, readThemeFile)
}
