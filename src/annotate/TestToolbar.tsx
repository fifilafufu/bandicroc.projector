import { useEffect } from 'react'
import { CloseIcon, PencilIcon } from '../components/icons'
import { useIdle } from '../viewer/useIdle'

const IDLE_MS = 3000

/**
 * Floating test-mode toolbar at the top of the document. Fades and slides away after a few seconds without mouse
 * movement anywhere in the window, and comes back on the next move. Tools are added to it step by step (PLAN.md 2.2+).
 */
export function TestToolbar({ onClose }: { onClose: () => void }) {
  const [idle, wake] = useIdle(IDLE_MS)

  useEffect(() => {
    window.addEventListener('pointermove', wake)
    return () => window.removeEventListener('pointermove', wake)
  }, [wake])

  return (
    <div className={`test-toolbar overlay${idle ? ' idle' : ''}`} role="toolbar" aria-label="Test mode">
      <span className="test-toolbar-label">Test mode</span>
      <span className="overlay-sep" />
      <button className="overlay-btn" onClick={onClose} title="Leave test mode" aria-label="Leave test mode">
        <CloseIcon />
      </button>
    </div>
  )
}

/** Toggles test mode (annotation tools) from the viewer toolbar. */
export function TestModeButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      className={`overlay-btn${on ? ' toggled' : ''}`}
      onClick={() => onChange(!on)}
      title={on ? 'Leave test mode' : 'Test mode: draw and write on this file'}
      aria-label="Test mode"
      aria-pressed={on}
    >
      <PencilIcon />
    </button>
  )
}
