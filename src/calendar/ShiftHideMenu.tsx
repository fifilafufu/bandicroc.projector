import { useRef, useState } from 'react'
import { OnPage } from '../components/OnPage'
import { useDismiss } from '../app/useDismiss'

/** Where the right-click menu opens, or null while it's closed. */
export function useShiftHideMenu() {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null)
  /** Right-click on a part the second Shift can hide: the menu opens at the mouse, kept inside the window. */
  const onContextMenu = (e: React.MouseEvent) => {
    if ((e.target as Element).closest('input, textarea, .dialog-backdrop')) return
    e.preventDefault()
    e.stopPropagation()
    setAt({ left: Math.min(e.clientX, window.innerWidth - 228), top: Math.min(e.clientY, window.innerHeight - 170) })
  }
  return { at, onContextMenu, close: () => setAt(null) }
}

/** The Week and Zen right-click menu: what the second Shift press hides (shared/focus.ts). A popover, as on a block's circle. */
export function ShiftHideMenu<T extends string>({ at, choices, value, onChange, onClose }: { at: { left: number; top: number } | null; choices: { value: T; name: string }[]; value: T; onChange: (value: T) => void; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null)
  useDismiss(at !== null, [menu], onClose)
  if (!at) return null
  return (
    <OnPage>
      <div ref={menu} className="late-menu" role="menu" aria-label="Second Shift hides" style={at}>
        <p className="menu-label">Second Shift hides</p>
        {choices.map((choice) => (
          <button
            key={choice.value}
            type="button"
            role="menuitemradio"
            aria-checked={value === choice.value}
            autoFocus={value === choice.value}
            onClick={() => {
              onChange(choice.value)
              onClose()
            }}
          >
            <span className="menu-check" aria-hidden="true">
              {value === choice.value ? '✓' : ''}
            </span>
            {choice.name}
          </button>
        ))}
      </div>
    </OnPage>
  )
}
