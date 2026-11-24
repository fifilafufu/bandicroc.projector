import { useContext, useEffect, useRef, useState } from 'react'
import { withFullPaths } from '../../shared/folders'
import { followGoal } from '../../shared/goals'
import { dayKey } from '../../shared/lessons'
import type { CalendarBlocks, ClassRecord, Goal } from '../../shared/types'
import { emptyHistory, recordChange, redoStep, undoStep, type UndoHistory } from '../../shared/undo'
import { CalendarFiles, fillPinnedFolders } from './files'
import { clockNow } from '../../shared/clock'

/** Everything Ctrl+Z can take back. */
interface Snapshot {
  data: CalendarBlocks | null
  classes: ClassRecord[]
  goals: Goal[]
}

/**
 * The time blocks, saved presets, what was set on single classes, and the goals. Every change is saved straight away,
 * and can be undone and redone (Ctrl+Z, Ctrl+Y) while the Calendar is open.
 * On opening, and whenever something changes in the main folders while it's open, files added to pinned folders go on
 * the next free classes and files gone from them come off.
 */
export function useBlocks(daysOff: number[]) {
  const { mainFolders } = useContext(CalendarFiles)
  const [data, setData] = useState<CalendarBlocks | null>(null)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [failed, setFailed] = useState(false)
  // What is saved now, kept by hand so changes made one after another in one go build on each other.
  const current = useRef<Snapshot>({ data: null, classes: [], goals: [] })
  const history = useRef<UndoHistory<Snapshot>>(emptyHistory())
  /** Off while the calendar is first read, so tidying it up isn't a step to undo. */
  const recording = useRef(false)
  const [, setSteps] = useState(0)

  useEffect(() => {
    Promise.all([window.api.getBlocks(), window.api.getClasses(), window.api.getGoals()]).then(([blocks, saved, savedGoals]) => {
      setGoals(savedGoals)
      current.current = { ...current.current, goals: savedGoals }
      // Blocks saved before they followed the time of their goal catch up.
      const followed = savedGoals.reduce(followGoal, blocks.blocks)
      // Pinned folders and files saved from the one main folder on become full paths.
      const full = withFullPaths(followed, saved, mainFolders[0])
      setClasses(full.records)
      current.current = { ...current.current, classes: full.records }
      if (full.records !== saved) changeClasses(full.records)
      if (full.blocks !== followed) change({ ...blocks, blocks: full.blocks })
      else {
        setData({ ...blocks, blocks: followed })
        current.current = { ...current.current, data: { ...blocks, blocks: followed } }
      }
      fillPinnedFolders(full.blocks, full.records, daysOff, dayKey(clockNow()))
        .then((filled) => {
          if (filled !== full.records) changeClasses(filled)
        })
        .finally(() => (recording.current = true))
    })
  }, [])

  // Files added to or taken out of a pinned folder while the Calendar is open show on its blocks straight away.
  // That's the folder changing, not an edit, so it isn't a step to undo.
  useEffect(() => {
    let pending: ReturnType<typeof setTimeout> | undefined
    const refill = () => {
      clearTimeout(pending)
      pending = setTimeout(() => {
        const { data: now, classes: before } = current.current
        if (!now || !recording.current) return
        fillPinnedFolders(now.blocks, before, daysOff, dayKey(clockNow())).then((filled) => {
          // Skipped if the calendar was changed by hand while the folders were read.
          if (filled === before || current.current.classes !== before) return
          current.current = { ...current.current, classes: filled }
          setClasses(filled)
          saved(window.api.saveClasses(filled))
        })
      }, 300)
    }
    const stop = window.api.onFolderChanged(refill)
    return () => {
      clearTimeout(pending)
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [daysOff.join(',')])

  function remember() {
    if (!recording.current) return
    history.current = recordChange(history.current, current.current, Date.now())
    setSteps((n) => n + 1)
  }
  const saved = (save: Promise<unknown>) => save.then(() => setFailed(false), () => setFailed(true))

  function change(changed: CalendarBlocks) {
    remember()
    // Whether a starter set was picked stays, unless the change says otherwise.
    const next = { ...changed, presetsReady: changed.presetsReady ?? current.current.data?.presetsReady ?? false }
    current.current = { ...current.current, data: next }
    setData(next)
    saved(window.api.saveBlocks(next))
  }

  function changeClasses(next: ClassRecord[]) {
    remember()
    current.current = { ...current.current, classes: next }
    setClasses(next)
    saved(window.api.saveClasses(next))
  }

  function changeGoals(next: Goal[]) {
    remember()
    current.current = { ...current.current, goals: next }
    setGoals(next)
    saved(window.api.saveGoals(next))
  }

  /** Puts a snapshot back and saves what differs from now. */
  function show(snapshot: Snapshot) {
    const now = current.current
    current.current = snapshot
    if (snapshot.data && snapshot.data !== now.data) {
      setData(snapshot.data)
      saved(window.api.saveBlocks(snapshot.data))
    }
    if (snapshot.classes !== now.classes) {
      setClasses(snapshot.classes)
      saved(window.api.saveClasses(snapshot.classes))
    }
    if (snapshot.goals !== now.goals) {
      setGoals(snapshot.goals)
      saved(window.api.saveGoals(snapshot.goals))
    }
  }

  /** Takes back the last change. False when there was none. */
  function undo(): boolean {
    const step = undoStep(history.current, current.current)
    if (!step) return false
    history.current = step.history
    show(step.shown)
    setSteps((n) => n + 1)
    return true
  }

  /** Does the last undone change again. False when there was none. */
  function redo(): boolean {
    const step = redoStep(history.current, current.current)
    if (!step) return false
    history.current = step.history
    show(step.shown)
    setSteps((n) => n + 1)
    return true
  }

  const canUndo = history.current.past.length > 0
  const canRedo = history.current.future.length > 0
  return { data, change, classes, changeClasses, goals, changeGoals, failed, undo, redo, canUndo, canRedo }
}
