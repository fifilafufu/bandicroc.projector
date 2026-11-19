import { useEffect, useRef } from 'react'

/** The key went to a text field, a list or editable text, which keeps it for itself. */
export const isTyping = (e: KeyboardEvent): boolean => !!(e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"]')

/** A dialog is open: keys meant for the screen under it wait. */
export const dialogOpen = (): boolean => document.querySelector('.dialog-backdrop') !== null

/**
 * Listens to keys pressed anywhere in the window while the component is on screen. The handler always sees the
 * latest props and state. `capture`: hears the key before the element it went to. `enabled`: off, it isn't listening.
 */
export function useWindowKeys(onKey: (e: KeyboardEvent) => void, { capture = false, enabled = true }: { capture?: boolean; enabled?: boolean } = {}): void {
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    if (!enabled) return
    const handler = (e: KeyboardEvent) => latest.current(e)
    window.addEventListener('keydown', handler, capture)
    return () => window.removeEventListener('keydown', handler, capture)
  }, [capture, enabled])
}
