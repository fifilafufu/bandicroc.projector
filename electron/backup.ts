import { app, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { basename } from 'node:path'
import { backupChanges, makeBackup, readBackup, type BackupFile, type BackupPart } from '../shared/backup'
import { isInside } from './files'
import { numberedPath, pickJsonFile, saveJsonFile } from './exportFolder'
import { loadBlocks, loadClasses, loadGoals, loadSettings, loadThemes, saveBlocks, saveClasses, saveGoals, saveThemes, updateSettings } from './store'

const FILTERS = [{ name: 'Bandicroc all settings', extensions: ['json'] }]

const isFolder = (path: string) => fs.stat(path).then((s) => s.isDirectory(), () => false)

/** Saves everything the app keeps as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportBackup(win: BrowserWindow): Promise<string | null> {
  const [settings, themes, calendar, classes, goals] = await Promise.all([loadSettings(), loadThemes(), loadBlocks(), loadClasses(), loadGoals()])
  const path = await saveJsonFile(win, 'backup', 'Export all settings', await numberedPath('backup', 'Bandicroc all settings'), FILTERS, makeBackup(settings, themes, calendar, classes, goals))
  return path && basename(path)
}

/** Reads an all-settings file the user picks, changing nothing. Null if cancelled. */
export function pickBackup(win: BrowserWindow): Promise<BackupFile | 'unreadable' | null> {
  return pickJsonFile(win, 'backup', 'Import all settings', FILTERS, readBackup)
}

/**
 * Brings in the ticked parts, then restarts the app so every screen starts from them. Main folders that aren't on
 * this PC are left out, and so is an app folder that isn't there or sits in or around a main folder.
 */
export async function applyBackup(file: BackupFile, parts: BackupPart[]): Promise<void> {
  const [calendar, goals] = await Promise.all([loadBlocks(), loadGoals()])
  const changes = backupChanges(file, parts, { calendar, goals })
  const { settings } = changes
  if (settings.mainFolders) {
    const there = await Promise.all(settings.mainFolders.map(isFolder))
    settings.mainFolders = settings.mainFolders.filter((_, i) => there[i])
  }
  if (settings.appFolder) {
    const mains = settings.mainFolders ?? (await loadSettings()).mainFolders
    const ok = (await isFolder(settings.appFolder)) && !mains.some((m) => isInside(m, settings.appFolder!) || isInside(settings.appFolder!, m))
    if (!ok) delete settings.appFolder
  }
  if (settings.screenshotFolder) {
    const mains = settings.mainFolders ?? (await loadSettings()).mainFolders
    const ok = (await isFolder(settings.screenshotFolder)) && !mains.some((m) => isInside(m, settings.screenshotFolder!) || isInside(settings.screenshotFolder!, m))
    if (!ok) delete settings.screenshotFolder
  }
  if (changes.themes) await saveThemes(changes.themes)
  if (changes.calendar) await saveBlocks(changes.calendar)
  if (changes.classes) await saveClasses(changes.classes)
  if (changes.goals) await saveGoals(changes.goals)
  await updateSettings(settings)
  app.relaunch()
  app.exit(0)
}
