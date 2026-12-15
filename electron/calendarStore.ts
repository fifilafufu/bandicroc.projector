import { BrowserWindow } from 'electron'
import { applyCalendar, type CalendarPatch, type CalendarState } from '../shared/calendarPatch'
import type { CalendarBlocks, ClassRecord, Goal } from '../shared/types'
import { loadBlocks, loadClasses, loadGoals, saveBlocks, saveClasses, saveGoals } from './store'

/**
 * The one true copy of the calendar: blocks and presets, classes and goals. Windows read it from here and change it
 * only by sending patches of the records they changed; each patch is applied here, saved, and sent on to every
 * window, so two windows (or the Week and Zen in one) never save over each other's changes.
 */
let state: Promise<CalendarState> | null = null
/** Patches are applied one at a time, each on top of the one before. */
let lastChange: Promise<unknown> = Promise.resolve()

function loadState(): Promise<CalendarState> {
  state ??= Promise.all([loadBlocks(), loadClasses(), loadGoals()])
    .then(([calendar, classes, goals]) => ({ calendar, classes, goals }))
    .catch((error) => {
      state = null
      throw error
    })
  return state
}

/** A copy, so a caller changing it never changes the kept one. */
export const getCalendar = async (): Promise<CalendarState> => structuredClone(await loadState())
export const getBlocks = async (): Promise<CalendarBlocks> => (await getCalendar()).calendar
export const getClasses = async (): Promise<ClassRecord[]> => (await getCalendar()).classes
export const getGoals = async (): Promise<Goal[]> => (await getCalendar()).goals

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const hasId = (x: unknown) => isObject(x) && typeof x.id === 'string' && x.id !== ''
const isClass = (x: unknown) => isObject(x) && typeof x.blockId === 'string' && typeof x.date === 'string'

/** Leaves out records without the keys they are found by, so a bad patch can't put a nameless record in. */
function cleanPatch(patch: CalendarPatch): CalendarPatch {
  const clean = <T>(list: CalendarPatch[keyof CalendarPatch] & object, ok: (x: unknown) => boolean) => {
    const l = list as { put?: T[]; replace?: T[] }
    return { ...l, ...(l.put ? { put: l.put.filter(ok) } : {}), ...(l.replace ? { replace: l.replace.filter(ok) } : {}) }
  }
  return {
    ...patch,
    ...(patch.blocks ? { blocks: clean(patch.blocks, hasId) } : {}),
    ...(patch.presets ? { presets: clean(patch.presets, hasId) } : {}),
    ...(patch.goals ? { goals: clean(patch.goals, hasId) } : {}),
    ...(patch.classes ? { classes: clean(patch.classes, isClass) } : {})
  } as CalendarPatch
}

/**
 * Applies a patch to the calendar, saves the files it touched and tells every window. `from` names who sent it, so
 * that one doesn't apply it twice.
 */
export function changeCalendar(patch: CalendarPatch, from: string | null = null): Promise<void> {
  const run = lastChange
    .catch(() => undefined)
    .then(async () => {
      const before = await loadState()
      const clean = cleanPatch(patch)
      const after = applyCalendar(before, clean)
      state = Promise.resolve(after)
      for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send('calendar:changed', clean, from)
      const saves: Promise<void>[] = []
      if (after.calendar !== before.calendar) saves.push(saveBlocks(after.calendar))
      if (after.classes !== before.classes) saves.push(saveClasses(after.classes))
      if (after.goals !== before.goals) saves.push(saveGoals(after.goals))
      await Promise.all(saves)
    })
  lastChange = run
  return run
}

/** Resolves when every change sent so far has been applied and saved. */
export const calendarSettled = (): Promise<void> => lastChange.then(() => undefined, () => undefined)

/** Forgets the kept copy, after the data files were removed (Reset everything), so the next read starts fresh. */
export function forgetCalendar(): void {
  state = null
}
