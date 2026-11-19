import { useEffect, useState } from 'react'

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

/** State for a toast: it goes back to null by itself TOAST_MS after it's set. */
export function useToast<T>(initial: T | null | (() => T | null) = null) {
  const [value, setValue] = useState<T | null>(initial)
  useEffect(() => {
    if (!value) return
    const timer = setTimeout(() => setValue(null), TOAST_MS)
    return () => clearTimeout(timer)
  }, [value])
  return [value, setValue] as const
}
