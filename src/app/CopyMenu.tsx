import { useEffect, useRef, useState } from 'react'
import { OnPage } from '../components/OnPage'
import { useDismiss } from './useDismiss'

/** The text selected where the right-click landed: in a text field, or on the page (PDF text, Word pages). */
function selectedText(target: EventTarget | null): string {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
    const { selectionStart: from, selectionEnd: to, value } = target
    return from !== null && to !== null && to > from ? value.slice(from, to) : ''
  }
  const selection = window.getSelection()
  if (!selection || selection.isCollapsed || !(target instanceof Node)) return ''
  // Only when the right-click is on the selection's own area, not somewhere else on the screen.
  for (let i = 0; i < selection.rangeCount; i++) {
    const root = selection.getRangeAt(i).commonAncestorContainer
    const box = root instanceof Element ? root : root.parentElement
    if (box?.contains(target)) return selection.toString()
  }
  return ''
}

/**
 * Right-click on selected text: a small menu with Copy. Places with their own right-click menu (they call
 * preventDefault) keep theirs.
 */
export function CopyMenu() {
  const [open, setOpen] = useState<{ text: string; at: { left: number; top: number } } | null>(null)
  const menu = useRef<HTMLDivElement>(null)
  useDismiss(open !== null, [menu], () => setOpen(null))

  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      if (e.defaultPrevented) return
      const text = selectedText(e.target)
      if (!text.trim()) return
      e.preventDefault()
      // Kept inside the window: the menu is about 140 × 40.
      setOpen({ text, at: { left: Math.min(e.clientX, window.innerWidth - 150), top: Math.min(e.clientY, window.innerHeight - 50) } })
    }
    window.addEventListener('contextmenu', onMenu)
    return () => window.removeEventListener('contextmenu', onMenu)
  }, [])

  if (!open) return null
  return (
    <OnPage>
      <div ref={menu} className="late-menu copy-menu" role="menu" aria-label="Selected text" style={open.at}>
        <button
          type="button"
          role="menuitem"
          autoFocus
          onClick={() => {
            void navigator.clipboard.writeText(open.text).catch(() => undefined)
            setOpen(null)
          }}
        >
          Copy
          <kbd className="menu-key">Ctrl+C</kbd>
        </button>
      </div>
    </OnPage>
  )
}
