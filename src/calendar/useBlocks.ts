import { useContext, useEffect, useRef, useState } from 'react'
import { withFullPaths } from '../../shared/folders'
import { followGoal } from '../../shared/goals'
import { dayKey } from '../../shared/lessons'
import type { CalendarBlocks, ClassRecord, Goal } from '../../shared/types'
import { emptyHistory, recordChange, redoStep, undoStep, type UndoHistory } from '../../shared/undo'
import { CalendarFiles, fillPinnedFolders } from './files'
import { clockNow } from '../../shared/clock'
import { applyCalendar, diffCalendar, type CalendarPatch, type CalendarState } from '../../shared/calendarPatch'

/** Everything Ctrl+Z can take back. */
interface Snapshot {
  data: CalendarBlocks | null
  classes: ClassRecord[]
  goals: Goal[]
}

/** A snapshot with another window's change applied, so taking a step back never takes that change back too. */
function withPatch(snapshot: Snapshot, patch: CalendarPatch): Snapshot {
  if (!snapshot.data) return snapshot
  const { calendar, classes, goals } = applyCalendar({ calendar: snapshot.data, classes: snapshot.classes, goals: snapshot.goals }, patch)
  return { data: calendar, classes, goals }
}

let nextSource = 0

/**
 * The time blocks, saved presets, what was set on single classes, and the goals. Every change is sent straight away
 * to the main process as the records that changed (it keeps and saves the one copy), and can be undone and redone
 * (Ctrl+Z, Ctrl+Y) while the Calendar is open. Changes made in other windows, or by the Week and Zen side by side,
 * come in and show at once.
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
  /** Who this calendar is, so the change it sent doesn't come back to it. */
  const source = useRef(`${Date.now().toString(36)}-${++nextSource}`)
  /** The calendar as the main process has it, as far as this one knows: what each change is worked out from. */
  const synced = useRef<CalendarState | null>(null)
  /** Changes from elsewhere that came in before the calendar was first read. */
  const early = useRef<CalendarPatch[]>([])

  // Changes from other windows (or the other calendar in this one) show here, and in the steps Ctrl+Z goes back through.
  useEffect(
    () =>
      window.api.onCalendarChanged((patch, from) => {
        if (from === source.current) return
        if (!synced.current) {
          early.current.push(patch)
          return
        }
        synced.current = applyCalendar(synced.current, patch)
        const now = withPatch(current.current, patch)
        const h = history.current
        history.current = { ...h, past: h.past.map((s) => withPatch(s, patch)), future: h.future.map((s) => withPatch(s, patch)) }
        if (now.data !== current.current.data) setData(now.data)
        if (now.classes !== current.current.classes) setClasses(now.classes)
        if (now.goals !== current.current.goals) setGoals(now.goals)
        current.current = now
      }),
    []
  )

  useEffect(() => {
    Promise.all([window.api.getBlocks(), window.api.getClasses(), window.api.getGoals()]).then(([read, readClasses, readGoals]) => {
      // Changes that came in while the calendar was read go on top of it.
      const start = early.current.reduce(applyCalendar, { calendar: read, classes: readClasses, goals: readGoals })
      early.current = []
      synced.current = start
      const { calendar: blocks, classes: saved, goals: savedGoals } = start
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
          send()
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
  /** Sends what changed from the main process's copy to `current`, as one patch. */
  function send() {
    const was = synced.current
    const now = current.current
    if (!was) return
    const next: CalendarState = { calendar: now.data ?? was.calendar, classes: now.classes, goals: now.goals }
    const patch = diffCalendar(was, next)
    synced.current = next
    if (patch) window.api.changeCalendar(patch, source.current).then(() => setFailed(false), () => setFailed(true))
  }

  function change(changed: CalendarBlocks) {
    remember()
    // Whether a starter set was picked stays, unless the change says otherwise.
    const next = { ...changed, presetsReady: changed.presetsReady ?? current.current.data?.presetsReady ?? false }
    current.current = { ...current.current, data: next }
    setData(next)
    send()
  }

  function changeClasses(next: ClassRecord[]) {
    remember()
    current.current = { ...current.current, classes: next }
    setClasses(next)
    send()
  }

  function changeGoals(next: Goal[]) {
    remember()
    current.current = { ...current.current, goals: next }
    setGoals(next)
    send()
  }

  /** Puts a snapshot back and sends what differs from now. */
  function show(snapshot: Snapshot) {
    const now = current.current
    current.current = snapshot
    if (snapshot.data && snapshot.data !== now.data) setData(snapshot.data)
    if (snapshot.classes !== now.classes) setClasses(snapshot.classes)
    if (snapshot.goals !== now.goals) setGoals(snapshot.goals)
    send()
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
