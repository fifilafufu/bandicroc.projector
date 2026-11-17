import { dialog, type BrowserWindow } from 'electron'
import { promises as fs } from 'node:fs'
import { basename } from 'node:path'
import { exportFolder, numberedPath, rememberFolderOf } from './exportFolder'
import { makePlan, readPlan, type PlanFile } from '../shared/plan'
import { makeGoalsFile, readGoalsFile } from '../shared/goals'
import { makePresetsFile, readPresetsFile } from '../shared/presets'
import type { BlockPreset, Goal, Settings } from '../shared/types'
import { loadBlocks, loadClasses, loadGoals, loadSettings, saveBlocks, saveClasses, saveGoals, updateSettings } from './store'

const FILTERS = [{ name: 'Bandicroc plan', extensions: ['json'] }]

/** Saves the calendar as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportPlan(win: BrowserWindow): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export your plan',
    defaultPath: await numberedPath('Bandicroc plan'),
    filters: FILTERS
  })
  if (canceled || !filePath) return null
  await rememberFolderOf(filePath)
  const [calendar, classes, goals, settings] = await Promise.all([loadBlocks(), loadClasses(), loadGoals(), loadSettings()])
  await fs.writeFile(filePath, JSON.stringify(makePlan(calendar, classes, goals, settings), null, 2), 'utf8')
  return basename(filePath)
}

/** Reads a plan file the user picks, without changing anything. Null if cancelled. */
export async function pickPlan(win: BrowserWindow): Promise<PlanFile | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import a plan', defaultPath: await exportFolder(), properties: ['openFile'], filters: FILTERS })
  if (canceled || !filePaths[0]) return null
  await rememberFolderOf(filePaths[0])
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readPlan(text) ?? 'unreadable'
}

/** Replaces the calendar on this PC with the plan. */
export async function applyPlan({ calendar, classes, goals, settings }: PlanFile): Promise<Settings> {
  await Promise.all([saveBlocks({ ...calendar, presetsReady: true }), saveClasses(classes), saveGoals(goals)])
  return updateSettings(settings)
}

const PRESET_FILTERS = [{ name: 'Bandicroc presets', extensions: ['json'] }]

/** Saves the presets as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportPresets(win: BrowserWindow, presets: BlockPreset[]): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export your presets',
    defaultPath: await numberedPath('Bandicroc presets'),
    filters: PRESET_FILTERS
  })
  if (canceled || !filePath) return null
  await rememberFolderOf(filePath)
  await fs.writeFile(filePath, JSON.stringify(makePresetsFile(presets), null, 2), 'utf8')
  return basename(filePath)
}

/** Reads a presets file the user picks, without changing anything. Null if cancelled. */
export async function pickPresets(win: BrowserWindow): Promise<BlockPreset[] | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import presets', defaultPath: await exportFolder(), properties: ['openFile'], filters: PRESET_FILTERS })
  if (canceled || !filePaths[0]) return null
  await rememberFolderOf(filePaths[0])
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readPresetsFile(text) ?? 'unreadable'
}

const GOAL_FILTERS = [{ name: 'Bandicroc goals', extensions: ['json'] }]

/** Saves the goals as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportGoals(win: BrowserWindow, goals: Goal[]): Promise<string | null> {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'Export your goals',
    defaultPath: await numberedPath('Bandicroc goals'),
    filters: GOAL_FILTERS
  })
  if (canceled || !filePath) return null
  await rememberFolderOf(filePath)
  await fs.writeFile(filePath, JSON.stringify(makeGoalsFile(goals), null, 2), 'utf8')
  return basename(filePath)
}

/** Reads a goals file the user picks, without changing anything. Null if cancelled. */
export async function pickGoals(win: BrowserWindow): Promise<Goal[] | 'unreadable' | null> {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Import goals', defaultPath: await exportFolder(), properties: ['openFile'], filters: GOAL_FILTERS })
  if (canceled || !filePaths[0]) return null
  await rememberFolderOf(filePaths[0])
  const text = await fs.readFile(filePaths[0], 'utf8').catch(() => '')
  return readGoalsFile(text) ?? 'unreadable'
}
