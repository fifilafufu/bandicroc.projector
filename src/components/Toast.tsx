import { useEffect, useState } from 'react'
import { OnPage } from './OnPage'

/** How long a toast stays on screen. */
export const TOAST_MS = 3500

/** Short message floating over the bottom of the viewer (VISUALS.md: fully rounded, dark translucent). */
export function Toast({ text, error }: { text: string; error?: boolean }) {
  return (
    <div className={`toast${error ? ' error' : ''}`} role="status" aria-live="polite">
      {text}
    </div>
  )
}

/** How long a toast with Undo stays: long enough to notice and reach for it. */
export const UNDO_TOAST_MS = 8000

/**
 * A toast that says what just changed, with Undo, over the bottom of the window. Drawn on the page itself, so a glass
 * panel around it can't move it (see `OnPage`).
 */
export function UndoToast({ text, onUndo }: { text: string; onUndo: () => void }) {
  return (
    <OnPage>
      <div className="toast toast-window" role="status" aria-live="polite">
        {text}
        <button type="button" className="toast-action" onClick={onUndo}>
          Undo
        </button>
      </div>
    </OnPage>
  )
}

/** State for a toast: it goes back to null by itself `ms` (TOAST_MS) after it's set. */
export function useToast<T>(initial: T | null | (() => T | null) = null, ms = TOAST_MS) {
  const [value, setValue] = useState<T | null>(initial)
  useEffect(() => {
    if (!value) return
    const timer = setTimeout(() => setValue(null), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return [value, setValue] as const
}
