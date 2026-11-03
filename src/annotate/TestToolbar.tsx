import { useEffect } from 'react'
import { CloseIcon, CursorIcon, HighlighterIcon, PenIcon, PencilIcon } from '../components/icons'
import { useIdle } from '../viewer/useIdle'
import { HIGHLIGHT_COLORS, HIGHLIGHT_SIZES, PEN_COLORS, PEN_SIZES, type Tool } from './model'

const IDLE_MS = 3000
/** Size of the thin / medium / thick dots in the toolbar. */
const DOT_PX = [4, 6, 10]

/** Colour and size of one drawing tool; each tool remembers its own. */
export interface DrawSettings {
  color: string
  size: number
}

/**
 * Floating test-mode toolbar at the top of the document. Fades and slides away after a few seconds without mouse
 * movement anywhere in the window, and comes back on the next move. Tools are added to it step by step (PLAN.md 2.2+).
 */
export interface ToolState {
  tool: Tool
  pen: DrawSettings
  highlighter: DrawSettings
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

  const toolButton = (tool: Tool, label: string, icon: React.ReactNode) => (
    <button className={`overlay-btn${state.tool === tool ? ' toggled' : ''}`} onClick={() => onChange({ ...state, tool })} title={label} aria-label={label} aria-pressed={state.tool === tool}>
      {icon}
    </button>
  )

  const drawing = state.tool === 'hand' ? null : state.tool
  const current = drawing && state[drawing]
  const set = (patch: Partial<DrawSettings>) => drawing && onChange({ ...state, [drawing]: { ...state[drawing], ...patch } })
  const colors = drawing === 'highlighter' ? HIGHLIGHT_COLORS : PEN_COLORS
  const sizes = drawing === 'highlighter' ? HIGHLIGHT_SIZES : PEN_SIZES

  return (
    <div className={`test-toolbar overlay${idle ? ' idle' : ''}`} role="toolbar" aria-label="Test mode">
      <span className="test-toolbar-label">Test mode</span>
      <span className="overlay-sep" />
      {toolButton('hand', 'Scroll and select (no drawing)', <CursorIcon />)}
      {toolButton('pen', 'Pen (hold Space to move the page)', <PenIcon />)}
      {toolButton('highlighter', 'Highlighter: select text on a PDF, or draw on images and scans (hold Space to move the page)', <HighlighterIcon />)}
      {current && (
        <>
          <span className="overlay-sep" />
          {colors.map((c) => (
            <button
              key={c.value}
              className={`overlay-btn swatch-btn${current.color === c.value ? ' toggled' : ''}`}
              onClick={() => set({ color: c.value })}
              title={c.name}
              aria-label={c.name}
              aria-pressed={current.color === c.value}
            >
              <span className="swatch" style={{ background: c.value }} />
            </button>
          ))}
          <span className="overlay-sep" />
          {sizes.map((s, i) => (
            <button
              key={s.value}
              className={`overlay-btn${current.size === s.value ? ' toggled' : ''}`}
              onClick={() => set({ size: s.value })}
              title={drawing === 'highlighter' ? `${s.name} (for drawing on images and scans)` : s.name}
              aria-label={s.name}
              aria-pressed={current.size === s.value}
            >
              <span className="size-dot" style={{ width: DOT_PX[i], height: DOT_PX[i], background: current.color }} />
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
