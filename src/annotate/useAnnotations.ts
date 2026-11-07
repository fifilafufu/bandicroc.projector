import { useCallback, useEffect, useMemo, useState } from 'react'
import { pressed, released } from '../app/shortcuts'
import {
  addMark,
  ERASER_SIZES,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_SIZES,
  PEN_COLORS,
  PEN_SIZES,
  removeMark,
  SELECT_RADIUS,
  TEXT_SIZES,
  updateMark,
  type Mark,
  type PageMarks,
  type Pen
} from './model'
import { commit, emptyHistory, redo, undo, type History } from './history'
import type { ToolState } from './TestToolbar'

export interface Annotations {
  testMode: boolean
  setTestMode: (on: boolean) => void
  tools: ToolState
  setTools: (tools: ToolState) => void
  marks: PageMarks
  /** The marks to draw: none while they're hidden. */
  shownMarks: PageMarks
  marksHidden: boolean
  setMarksHidden: (hidden: boolean) => void
  /** The mark picked with the Edit marks tool. */
  selection: Selection | null
  /** The marks differ from the ones last saved or loaded. */
  unsaved: boolean
  markSaved: (marks: PageMarks) => void
  /** Stable, so memoised pages don't re-render when it's passed down. */
  edits: MarkEdits
  steps: Steps
  /** Space is held in test mode: drag moves the page instead of drawing. */
  spaceHeld: boolean
  /** The pen, highlighter, text or eraser tool in use right now, or null (test mode off, the hand tool picked, or Space held). */
  pen: Pen | null
}

/** Ways to change the marks of a page. */
export interface MarkEdits {
  add: (page: number, mark: Mark) => void
  /** Updates with the same `group` (one drag) are undone together. */
  update: (page: number, id: string, patch: Partial<Mark>, group?: string) => void
  /** Removals with the same `group` (one eraser drag) are undone together. */
  remove: (page: number, id: string, group?: string) => void
  /** Selects a mark for the Edit marks tool; null clears the selection. */
  select: (page: number, id: string | null) => void
}

export interface Selection {
  page: number
  mark: Mark
}

/** Undo and redo of mark changes. */
export interface Steps {
  canUndo: boolean
  canRedo: boolean
  undo: () => void
  redo: () => void
}

/** Test mode, the picked tool and the marks of the open file, starting from `initialMarks`. */
export function useAnnotations(initialMarks: PageMarks = emptyHistory.marks): Annotations {
  const [testMode, setTestModeOn] = useState(false)
  const [marksHidden, setMarksHidden] = useState(false)
  const [tools, setTools] = useState<ToolState>({
    tool: 'pen',
    pen: { color: PEN_COLORS[0].value, size: PEN_SIZES[0].value },
    highlighter: { color: HIGHLIGHT_COLORS[0].value, size: HIGHLIGHT_SIZES[1].value },
    text: { color: PEN_COLORS[1].value, size: TEXT_SIZES[1].value },
    eraser: { color: '', size: ERASER_SIZES[1].value },
    select: { color: '', size: SELECT_RADIUS }
  })
  const [selected, setSelected] = useState<{ page: number; id: string } | null>(null)
  const [history, setHistory] = useState<History>({ ...emptyHistory, marks: initialMarks })
  // The marks as last saved or loaded; undoing back to them leaves nothing unsaved.
  const [savedMarks, markSaved] = useState(initialMarks)
  const edits = useMemo<MarkEdits>(
    () => ({
      add: (page, mark) => setHistory((h) => commit(h, addMark(h.marks, page, mark))),
      update: (page, id, patch, group) => setHistory((h) => commit(h, updateMark(h.marks, page, id, patch), group)),
      remove: (page, id, group) => setHistory((h) => commit(h, removeMark(h.marks, page, id), group)),
      select: (page, id) => setSelected(id ? { page, id } : null)
    }),
    []
  )
  const steps = useMemo<Steps>(
    () => ({
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
      undo: () => setHistory(undo),
      redo: () => setHistory(redo)
    }),
    [history.past.length, history.future.length]
  )
  useUndoKeys(steps)
  // Starting test mode shows the notes, so you never draw on a page that looks clean.
  const setTestMode = useCallback((on: boolean) => {
    setTestModeOn(on)
    if (on) setMarksHidden(false)
  }, [])
  // Only while the tool is picked; a mark that's gone (erased, or undone) is no longer selected.
  const mark = testMode && !marksHidden && tools.tool === 'select' && selected ? history.marks[selected.page]?.find((m) => m.id === selected.id) : undefined
  const selection = useMemo(() => (mark ? { page: selected!.page, mark } : null), [mark, selected])
  useDeleteKey(selection, edits)
  const spaceHeld = useSpaceHeld(testMode)
  const pen = useMemo(
    () => (testMode && !marksHidden && !spaceHeld && tools.tool !== 'hand' ? { kind: tools.tool, ...tools[tools.tool] } : null),
    [testMode, marksHidden, spaceHeld, tools]
  )
  return { testMode, setTestMode, tools, setTools, marks: history.marks, shownMarks: marksHidden ? emptyHistory.marks : history.marks, marksHidden, setMarksHidden, selection, unsaved: history.marks !== savedMarks, markSaved, edits, steps, spaceHeld, pen }
}

/** Delete or Backspace removes the selected mark. */
function useDeleteKey(selection: Selection | null, edits: MarkEdits) {
  useEffect(() => {
    if (!selection) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== 'Delete' && e.key !== 'Backspace') || (e.target as Element).closest?.('input, textarea')) return
      e.preventDefault()
      edits.remove(selection.page, selection.mark.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selection, edits])
}

/** The undo and redo keys from Settings (Ctrl+Z, and Ctrl+Y or Ctrl+Shift+Z). Inside a text box they undo the typing instead. */
function useUndoKeys(steps: Steps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, textarea, [contenteditable="true"]')) return
      const redoKey = pressed(e, 'redo')
      if (!redoKey && !pressed(e, 'undo')) return
      e.preventDefault()
      if (redoKey) steps.redo()
      else steps.undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [steps])
}

/** True while the move-the-page key (Space unless changed) is held down, only listened for while `enabled`. It then no longer scrolls or presses buttons. */
function useSpaceHeld(enabled: boolean): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const typing = (e: KeyboardEvent) => (e.target as Element).closest?.('input, textarea, [contenteditable="true"]')
    const down = (e: KeyboardEvent) => {
      if (!pressed(e, 'pan') || typing(e)) return
      e.preventDefault()
      setHeld(true)
    }
    const up = (e: KeyboardEvent) => {
      if (!released(e, 'pan')) return
      if (!typing(e)) e.preventDefault()
      setHeld(false)
    }
    const release = () => setHeld(false)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', release)
      setHeld(false)
    }
  }, [enabled])
  return held
}
