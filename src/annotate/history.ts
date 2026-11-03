// Undo/redo for the marks of the open file: every change keeps the marks from before it.
import type { PageMarks } from './model'

/** Most steps kept; older ones are dropped. */
export const HISTORY_LIMIT = 200

export interface History {
  marks: PageMarks
  /** Marks before each earlier step, oldest first. */
  past: PageMarks[]
  /** Marks of the steps undone, the next one to redo last. */
  future: PageMarks[]
  /** Group of the last change; changes with the same group (one eraser drag) are one step. */
  group: string | null
}

export const emptyHistory: History = { marks: {}, past: [], future: [], group: null }

/** Records a change. A change that doesn't change anything adds no step. */
export function commit(h: History, marks: PageMarks, group: string | null = null): History {
  if (marks === h.marks) return h
  if (group !== null && group === h.group) return { ...h, marks }
  return { marks, past: [...h.past, h.marks].slice(-HISTORY_LIMIT), future: [], group }
}

export function undo(h: History): History {
  if (!h.past.length) return h
  return { marks: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [...h.future, h.marks], group: null }
}

export function redo(h: History): History {
  if (!h.future.length) return h
  return { marks: h.future[h.future.length - 1], past: [...h.past, h.marks], future: h.future.slice(0, -1), group: null }
}
