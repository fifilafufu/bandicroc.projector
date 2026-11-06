import { app, dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, join } from 'node:path'
import { dayKey } from '../shared/lessons'
import { makePlan, readPlan, type PlanFile } from '../shared/plan'
import type { Settings } from '../shared/types'
import { loadBlocks, loadClasses, loadGoals, loadSettings, saveBlocks, saveClasses, saveGoals, updateSettings } from './store'

const FILTERS = [{ name: 'Bandicroc plan', extensions: ['json'] }]

/** Saves the calendar as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportPlan(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export your plan',
    defaultPath: join(app.getPath('documents'), `Bandicroc plan ${dayKey(new Date())}.json`),
    filters: FILTERS
  })
  if (canceled || !filePath) return null
  const [calendar, classes, goals, settings] = await Promise.all([loadBlocks(), loadClasses(), loadGoals(), loadSettings()])
  await fs.writeFile(filePath, JSON.stringify(makePlan(calendar, classes, goals, settings), null, 2), 'utf8')
  return basename(filePath)
}

/** Reads a plan file the user picks, without changing anything. Null if cancelled. */
export async function pickPlan(win: BrowserWindow): Promise<PlanFile | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import a plan', properties: ['openFile'], filters: FILTERS })
  if (canceled || !filePaths[0]) return null
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readPlan(text) ?? 'unreadable'
}

/** Replaces the calendar on this PC with the plan. */
export async function applyPlan({ calendar, classes, goals, settings }: PlanFile): Promise<Settings> {
  await Promise.all([saveBlocks(calendar), saveClasses(classes), saveGoals(goals)])
  return updateSettings(settings)
}
