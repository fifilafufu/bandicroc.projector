import { useEffect, useRef } from 'react'
import { usePane } from './pane'

/** The key went to a text field, a list or editable text, which keeps it for itself. */
export const isTyping = (e: KeyboardEvent): boolean => !!(e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable="true"]')

/** A dialog is open: keys meant for the screen under it wait. */
export const dialogOpen = (): boolean => document.querySelector('.dialog-backdrop') !== null

/**
 * Listens to keys pressed anywhere in the window while the component is on screen. The handler always sees the
 * latest props and state. `capture`: hears the key before the element it went to. `enabled`: off, it isn't listening.
 * Inside a viewer tab in the background, it isn't listening either.
 */
export function useWindowKeys(onKey: (e: KeyboardEvent) => void, { capture = false, enabled: wanted = true }: { capture?: boolean; enabled?: boolean } = {}): void {
  const pane = usePane()
  const enabled = wanted && pane.active
  const latest = useRef(onKey)
  latest.current = onKey
  useEffect(() => {
    if (!enabled) return
    const handler = (e: KeyboardEvent) => latest.current(e)
    window.addEventListener('keydown', handler, capture)
    return () => window.removeEventListener('keydown', handler, capture)
  }, [capture, enabled])
}

/**
 * Shift pressed and let go on its own: no other key and no click in between, so Shift+click and Ctrl+Shift+Z don't
 * count. Not while typing, or with a dialog or a tour open.
 */
export function useShiftTap(onTap: () => void, enabled = true): void {
  const latest = useRef(onTap)
  latest.current = onTap
  useEffect(() => {
    if (!enabled) return
    let armed = false
    const down = (e: KeyboardEvent) => {
      armed = e.key === 'Shift' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !isTyping(e) && !dialogOpen() && !document.querySelector('.tour')
    }
    const up = (e: KeyboardEvent) => {
      if (e.key !== 'Shift' || !armed) return
      armed = false
      latest.current()
    }
    const cancel = () => (armed = false)
    window.addEventListener('keydown', down, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('pointerdown', cancel, true)
    window.addEventListener('blur', cancel)
    return () => {
      window.removeEventListener('keydown', down, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('pointerdown', cancel, true)
      window.removeEventListener('blur', cancel)
    }
  }, [enabled])
}
