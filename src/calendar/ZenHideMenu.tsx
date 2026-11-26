import { useRef, useState } from 'react'
import type { ZenShiftHides } from '../../shared/focus'
import { OnPage } from '../components/OnPage'
import { useDismiss } from '../app/useDismiss'

const CHOICES: { hides: ZenShiftHides; name: string }[] = [
  { hides: 'clock', name: 'The clock card' },
  { hides: 'panel', name: 'The day panel' },
  { hides: 'both', name: 'Both' }
]

/** Where the right-click menu opens, or null while it's closed. */
export function useZenHideMenu() {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  /** Right-click on the clock card or the day panel: the menu opens at the mouse, kept inside the window. */
  const onContextMenu = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('input, textarea, .dialog-backdrop')) return
    e.preventDefault()
    setAt({ left: Math.min(e.clientX, window.innerWidth - 228), top: Math.min(e.clientY, window.innerHeight - 140) })
  }
  return { at, onContextMenu, close: () => setAt(null) }
}

/** The zen view's right-click menu: what the second Shift press hides (shared/focus.ts). A popover, as on a block's circle. */
export function ZenHideMenu({ at, value, onChange, onClose }: { at: { left: number; top: number } | null; value: ZenShiftHides; onChange: (hides: ZenShiftHides) => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null)
  useDismiss(at !== null, [menu], onClose)
  if (!at) return null
  return (
    <OnPage>
      <div ref={menu} className="late-menu" role="menu" aria-label="Second Shift hides" style={at}>
        <p className="menu-label">Second Shift hides</p>
        {CHOICES.map(({ hides, name }) => (
          <button
            key={hides}
            type="button"
            role="menuitemradio"
            aria-checked={value === hides}
            autoFocus={value === hides}
            onClick={() => {
              onChange(hides)
              onClose()
            }}
          >
            <span className="menu-check" aria-hidden="true">
              {value === hides ? '✓' : ''}
            </span>
            {name}
          </button>
        ))}
      </div>
    </OnPage>
  )
}
