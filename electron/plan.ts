import { basename } from 'node:path'
import { numberedPath, pickJsonFile, saveJsonFile } from './exportFolder'
import { makePlan, readPlan, type PlanFile } from '../shared/plan'
import { makeGoalsFile, readGoalsFile } from '../shared/goals'
import { makePresetsFile, readPresetsFile } from '../shared/presets'
import type { BlockPreset, Goal, Settings } from '../shared/types'
import type { BrowserWindow } from 'electron'
import { loadSettings, updateSettings } from './store'
import { changeCalendar, getCalendar } from './calendarStore'
import { wholeCalendar } from '../shared/calendarPatch'

const PLAN_FILTERS = [{ name: 'Bandicroc plan', extensions: ['json'] }]
const PRESET_FILTERS = [{ name: 'Bandicroc presets', extensions: ['json'] }]
const GOAL_FILTERS = [{ name: 'Bandicroc key dates', extensions: ['json'] }]

const nameOf = (path: string | null) => path && basename(path)

/** Saves the calendar as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportPlan(win: BrowserWindow): Promise<string | null> {
  const [{ calendar, classes, goals }, settings] = await Promise.all([getCalendar(), loadSettings()])
  return nameOf(await saveJsonFile(win, 'plan', 'Export your plan', await numberedPath('plan', 'Bandicroc plan'), PLAN_FILTERS, makePlan(calendar, classes, goals, settings)))
}

/** Reads a plan file the user picks, without changing anything. Null if cancelled. */
export function pickPlan(win: BrowserWindow): Promise<PlanFile | 'unreadable' | null> {
  return pickJsonFile(win, 'plan', 'Import a plan', PLAN_FILTERS, readPlan)
}

/** Replaces the calendar on this PC with the plan. */
export async function applyPlan({ calendar, classes, goals, settings }: PlanFile): Promise<Settings> {
  await changeCalendar(wholeCalendar({ calendar: { ...calendar, presetsReady: true }, classes, goals }))
  return updateSettings(settings)
}

/** Saves the presets as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportPresets(win: BrowserWindow, presets: BlockPreset[]): Promise<string | null> {
  return nameOf(await saveJsonFile(win, 'presets', 'Export your presets', await numberedPath('presets', 'Bandicroc presets'), PRESET_FILTERS, makePresetsFile(presets)))
}

/** Reads a presets file the user picks, without changing anything. Null if cancelled. */
export function pickPresets(win: BrowserWindow): Promise<BlockPreset[] | 'unreadable' | null> {
  return pickJsonFile(win, 'presets', 'Import presets', PRESET_FILTERS, readPresetsFile)
}

/** Saves the goals as a file the user picks. Resolves to its name, or null if cancelled. */
export async function exportGoals(win: BrowserWindow, goals: Goal[]): Promise<string | null> {
  return nameOf(await saveJsonFile(win, 'goals', 'Export your key dates', await numberedPath('goals', 'Bandicroc key dates'), GOAL_FILTERS, makeGoalsFile(goals)))
}

/** Reads a goals file the user picks, without changing anything. Null if cancelled. */
export function pickGoals(win: BrowserWindow): Promise<Goal[] | 'unreadable' | null> {
  return pickJsonFile(win, 'goals', 'Import key dates', GOAL_FILTERS, readGoalsFile)
}
