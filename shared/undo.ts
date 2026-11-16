/**
 * Undo and redo over whole snapshots. Changes made close together (one action that saves blocks, then classes,
 * then files put on classes a moment later) are one step.
 */
export interface UndoHistory<T> {
  past: T[]
  future: T[]
  /** When the last step was taken, to join changes made close together. */
  at: number
}

export const MAX_UNDO = 100
/** Changes this close after the last one join its step. */
export const JOIN_MS = 400

export const emptyHistory = <T>(): UndoHistory<T> => ({ past: [], future: [], at: -Infinity })

/** `before` is how things were just before a change made at `now`. A new change drops what could be redone. */
export function recordChange<T>(history: UndoHistory<T>, before: T, now: number): UndoHistory<T> {
  if (now - history.at < JOIN_MS) return { ...history, future: [], at: now }
  return { past: [...history.past, before].slice(-MAX_UNDO), future: [], at: now }
}

/** Goes one step back from `current`: the snapshot to show, and the history after. Null when there's nothing to undo. */
export function undoStep<T>(history: UndoHistory<T>, current: T): { shown: T; history: UndoHistory<T> } | null {
  const shown = history.past[history.past.length - 1]
  if (shown === undefined) return null
  return { shown, history: { past: history.past.slice(0, -1), future: [current, ...history.future], at: -Infinity } }
}

/** Goes one step forward again. Null when there's nothing to redo. */
export function redoStep<T>(history: UndoHistory<T>, current: T): { shown: T; history: UndoHistory<T> } | null {
  const [shown, ...rest] = history.future
  if (shown === undefined) return null
  return { shown, history: { past: [...history.past, current].slice(-MAX_UNDO), future: rest, at: -Infinity } }
}
