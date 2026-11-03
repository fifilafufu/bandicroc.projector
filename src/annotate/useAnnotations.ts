import { useEffect, useMemo, useState } from 'react'
import {
  addMark,
  ERASER_RADIUS,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_SIZES,
  PEN_COLORS,
  PEN_SIZES,
  removeMark,
  TEXT_SIZES,
  updateMark,
  type Mark,
  type PageMarks,
  type Pen
} from './model'
import type { ToolState } from './TestToolbar'

export interface Annotations {
  testMode: boolean
  setTestMode: (on: boolean) => void
  tools: ToolState
  setTools: (tools: ToolState) => void
  marks: PageMarks
  /** Stable, so memoised pages don't re-render when it's passed down. */
  edits: MarkEdits
  /** Space is held in test mode: drag moves the page instead of drawing. */
  spaceHeld: boolean
  /** The pen, highlighter, text or eraser tool in use right now, or null (test mode off, the hand tool picked, or Space held). */
  pen: Pen | null
}

/** Ways to change the marks of a page. */
export interface MarkEdits {
  add: (page: number, mark: Mark) => void
  update: (page: number, id: string, patch: Partial<Mark>) => void
  remove: (page: number, id: string) => void
}

/** Test mode, the picked tool and the marks of the open file. */
export function useAnnotations(): Annotations {
  const [testMode, setTestMode] = useState(false)
  const [tools, setTools] = useState<ToolState>({
    tool: 'pen',
    pen: { color: PEN_COLORS[0].value, size: PEN_SIZES[0].value },
    highlighter: { color: HIGHLIGHT_COLORS[0].value, size: HIGHLIGHT_SIZES[1].value },
    text: { color: PEN_COLORS[1].value, size: TEXT_SIZES[1].value }
  })
  const [marks, setMarks] = useState<PageMarks>({})
  const edits = useMemo<MarkEdits>(
    () => ({
      add: (page, mark) => setMarks((m) => addMark(m, page, mark)),
      update: (page, id, patch) => setMarks((m) => updateMark(m, page, id, patch)),
      remove: (page, id) => setMarks((m) => removeMark(m, page, id))
    }),
    []
  )
  const spaceHeld = useSpaceHeld(testMode)
  const pen = useMemo<Pen | null>(() => {
    if (!testMode || spaceHeld || tools.tool === 'hand') return null
    if (tools.tool === 'eraser') return { kind: 'eraser', color: '', size: ERASER_RADIUS }
    return { kind: tools.tool, ...tools[tools.tool] }
  }, [testMode, spaceHeld, tools])
  return { testMode, setTestMode, tools, setTools, marks, edits, spaceHeld, pen }
}

/** True while Space is held down (only listened for while `enabled`); Space then no longer scrolls or presses buttons. */
function useSpaceHeld(enabled: boolean): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const typing = (e: KeyboardEvent) => (e.target as Element).closest?.('input, textarea, [contenteditable="true"]')
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e)) return
      e.preventDefault()
      setHeld(true)
    }
    const up = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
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
