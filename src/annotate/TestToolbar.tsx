import { useEffect } from 'react'
import { CloseIcon, CursorIcon, PenIcon, PencilIcon } from '../components/icons'
import { useIdle } from '../viewer/useIdle'
import { PEN_COLORS, PEN_SIZES, type Tool } from './model'

const IDLE_MS = 3000

/**
 * Floating test-mode toolbar at the top of the document. Fades and slides away after a few seconds without mouse
 * movement anywhere in the window, and comes back on the next move. Tools are added to it step by step (PLAN.md 2.2+).
 */
export interface ToolState {
  tool: Tool
  color: string
  size: number
}

interface Props {
  state: ToolState
  onChange: (state: ToolState) => void
  onClose: () => void
}

export function TestToolbar({ state, onChange, onClose }: Props) {
  const [idle, wake] = useIdle(IDLE_MS)

  useEffect(() => {
    window.addEventListener('pointermove', wake)
    return () => window.removeEventListener('pointermove', wake)
  }, [wake])

  const set = (patch: Partial<ToolState>) => onChange({ ...state, ...patch })
  const toolButton = (tool: Tool, label: string, icon: React.ReactNode) => (
    <button className={`overlay-btn${state.tool === tool ? ' toggled' : ''}`} onClick={() => set({ tool })} title={label} aria-label={label} aria-pressed={state.tool === tool}>
      {icon}
    </button>
  )

  return (
    <div className={`test-toolbar overlay${idle ? ' idle' : ''}`} role="toolbar" aria-label="Test mode">
      <span className="test-toolbar-label">Test mode</span>
      <span className="overlay-sep" />
      {toolButton('hand', 'Scroll and select (no drawing)', <CursorIcon />)}
      {toolButton('pen', 'Pen (hold Space to move the page)', <PenIcon />)}
      {state.tool === 'pen' && (
        <>
          <span className="overlay-sep" />
          {PEN_COLORS.map((c) => (
            <button
              key={c.value}
              className={`overlay-btn swatch-btn${state.color === c.value ? ' toggled' : ''}`}
              onClick={() => set({ color: c.value })}
              title={c.name}
              aria-label={c.name}
              aria-pressed={state.color === c.value}
            >
              <span className="swatch" style={{ background: c.value }} />
            </button>
          ))}
          <span className="overlay-sep" />
          {PEN_SIZES.map((s) => (
            <button
              key={s.value}
              className={`overlay-btn${state.size === s.value ? ' toggled' : ''}`}
              onClick={() => set({ size: s.value })}
              title={s.name}
              aria-label={s.name}
              aria-pressed={state.size === s.value}
            >
              <span className="size-dot" style={{ width: s.value + 2, height: s.value + 2, background: state.color }} />
            </button>
          ))}
        </>
      )}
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
