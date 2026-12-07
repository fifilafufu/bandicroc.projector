import { useEffect } from 'react'
import { tip } from '../app/shortcuts'
import { CloseIcon, CursorIcon, DockBottomIcon, DockLeftIcon, EraserIcon, EyeIcon, EyeOffIcon, HighlighterIcon, PenIcon, PencilIcon, RedoIcon, SaveIcon, SelectIcon, TextIcon, UndoIcon } from '../components/icons'
import { useIdle } from '../viewer/useIdle'
import type { Annotations, Selection, Steps } from './useAnnotations'
import type { NotesBarPlace } from '../../shared/types'
import { ERASER_SIZES, HIGHLIGHT_COLORS, HIGHLIGHT_SIZES, PEN_COLORS, PEN_SIZES, TEXT_SIZES, type Tool } from './model'
import { Tour } from '../tour/Tour'

const IDLE_MS = 3000
/** Size of the thin / medium / thick dots in the toolbar, and of the "A" for small / medium / large text. */
const DOT_PX = [4, 6, 10]
const LETTER_PX = [11, 14, 18]
/** Small / medium / large eraser rings. */
const RING_PX = [6, 11, 17]

/** Colour and size of one drawing tool; each tool remembers its own. */
export interface DrawSettings {
  color: string
  size: number
}

/** Where the notes-mode toolbar sits, and moving it; remembered in settings (`notesBar`). */
export interface NotesBar {
  place: NotesBarPlace
  onChange: (place: NotesBarPlace) => void
}

export interface ToolState {
  tool: Tool
  pen: DrawSettings
  highlighter: DrawSettings
  text: DrawSettings
  /** Only the size (radius) is used. */
  eraser: DrawSettings
  /** Only the size (how near a click must be) is used. */
  select: DrawSettings
}

interface Props {
  state: ToolState
  onChange: (state: ToolState) => void
  steps: Steps
  /** The mark picked with the Edit marks tool. */
  selection: Selection | null
  onRecolor: (color: string) => void
  onSave: () => void
  saving: boolean
  onClose: () => void
  bar?: NotesBar
}

/**
 * Floating notes-mode toolbar: along the bottom of the document above the viewer toolbar, or upright on the left
 * (the move button switches). Fades after a few seconds without mouse movement anywhere in the window, and comes
 * back on the next move.
 */
export function TestToolbar({ state, onChange, steps, selection, onRecolor, onSave, saving, onClose, bar }: Props) {
  const place = bar?.place ?? 'bottom'
  const [idle, wake] = useIdle(IDLE_MS)

  useEffect(() => {
    window.addEventListener('pointermove', wake)
    return () => window.removeEventListener('pointermove', wake)
  }, [wake])

  const toolButton = (tool: Tool, label: string, icon: React.ReactNode) => (
    <button className={`overlay-btn${state.tool === tool ? ' toggled' : ''}`} onClick={() => onChange({ ...state, tool })} title={label} aria-label={label} aria-pressed={state.tool === tool} data-tour="test-tools">
      {icon}
    </button>
  )

  const drawing = state.tool === 'hand' || state.tool === 'select' ? null : state.tool
  const current = drawing && state[drawing]
  const picked = selection?.mark
  const pickedIsHighlight = picked?.kind === 'marker' || picked?.kind === 'text-highlight'
  const set = (patch: Partial<DrawSettings>) => drawing && onChange({ ...state, [drawing]: { ...state[drawing], ...patch } })
  // The eraser has sizes but no colours.
  const colors = picked ? (pickedIsHighlight ? HIGHLIGHT_COLORS : PEN_COLORS) : !current || drawing === 'eraser' ? [] : drawing === 'highlighter' ? HIGHLIGHT_COLORS : PEN_COLORS
  const activeColor = picked ? picked.color : current?.color
  const pickColor = (color: string) => (picked ? onRecolor(color) : set({ color }))
  const sizes = drawing === 'highlighter' ? HIGHLIGHT_SIZES : drawing === 'text' ? TEXT_SIZES : drawing === 'eraser' ? ERASER_SIZES : PEN_SIZES
  const sizeTitle = (name: string) =>
    drawing === 'highlighter'
      ? `${name} (for drawing on images and scans)`
      : drawing === 'text'
        ? `${name} text`
        : drawing === 'eraser'
          ? `${name} eraser`
          : name

  return (
    <>
    <Tour id="testMode" />
    <div
      className={`test-toolbar overlay ${place}${idle ? ' idle' : ''}`}
      aria-orientation={place === 'left' ? 'vertical' : 'horizontal'}
      role="toolbar"
      aria-label="Notes mode"
      // Clicking the toolbar must not take the focus away from a text box being typed in.
      onPointerDown={(e) => e.preventDefault()}
    >
      {place === 'bottom' && (
        <>
          <span className="test-toolbar-label">Notes mode</span>
          <span className="overlay-sep" />
        </>
      )}
      {toolButton('hand', 'Scroll and select (no drawing)', <CursorIcon />)}
      {toolButton('pen', 'Pen (hold Space to move the page)', <PenIcon />)}
      {toolButton('highlighter', 'Highlighter: select text on a PDF, or draw on images and scans (hold Space to move the page)', <HighlighterIcon />)}
      {toolButton('text', 'Text box: click to place, drag to move, double-click to edit', <TextIcon />)}
      {toolButton('eraser', 'Eraser: click a mark to remove it, or drag to remove everything you pass over (hold Space to move the page)', <EraserIcon />)}
      {toolButton('select', 'Edit marks: click a mark, then pick a colour, drag to move it, press Delete to remove it, or double-click text to edit it', <SelectIcon />)}
      {colors.length > 0 && <span className="overlay-sep" />}
      {colors.map((c) => (
        <button
          key={c.value}
          className={`overlay-btn swatch-btn${activeColor === c.value ? ' toggled' : ''}`}
          onClick={() => pickColor(c.value)}
          title={c.name}
          aria-label={c.name}
          aria-pressed={activeColor === c.value}
          data-tour="test-style"
        >
          <span className="swatch" style={{ background: c.value }} />
        </button>
      ))}
      {current && (
        <>
          <span className="overlay-sep" />
          {sizes.map((s, i) => (
            <button
              key={s.value}
              className={`overlay-btn${current.size === s.value ? ' toggled' : ''}`}
              onClick={() => set({ size: s.value })}
              title={sizeTitle(s.name)}
              aria-label={s.name}
              aria-pressed={current.size === s.value}
              data-tour="test-style"
            >
              {drawing === 'text' ? (
                <span className="size-letter" style={{ fontSize: LETTER_PX[i] }}>
                  A
                </span>
              ) : drawing === 'eraser' ? (
                <span className="size-ring" style={{ width: RING_PX[i], height: RING_PX[i] }} />
              ) : (
                <span className="size-dot" style={{ width: DOT_PX[i], height: DOT_PX[i], background: current.color }} />
              )}
            </button>
          ))}
        </>
      )}
      <span className="overlay-sep" />
      <button className="overlay-btn" onClick={steps.undo} disabled={!steps.canUndo} title={tip('undo', 'Undo')} aria-label="Undo" data-tour="test-history">
        <UndoIcon />
      </button>
      <button className="overlay-btn" onClick={steps.redo} disabled={!steps.canRedo} title={tip('redo', 'Redo')} aria-label="Redo" data-tour="test-history">
        <RedoIcon />
      </button>
      <span className="overlay-sep" />
      <button className="overlay-btn" onClick={onSave} disabled={saving} title={tip('save', 'Save your notes')} aria-label="Save to My notes" data-tour="test-save">
        <SaveIcon />
      </button>
      <span className="overlay-sep" />
      {bar && (
        <button
          className="overlay-btn"
          onClick={() => bar.onChange(place === 'left' ? 'bottom' : 'left')}
          title={place === 'left' ? 'Move this toolbar to the bottom' : 'Move this toolbar to the left side'}
          aria-label={place === 'left' ? 'Move toolbar to the bottom' : 'Move toolbar to the left'}
        >
          {place === 'left' ? <DockBottomIcon /> : <DockLeftIcon />}
        </button>
      )}
      <button className="overlay-btn" onClick={onClose} title="Leave notes mode" aria-label="Leave notes mode" data-tour="test-leave">
        <CloseIcon />
      </button>
    </div>
    </>
  )
}

/** Hides or shows the notes on the page, from the viewer toolbar. Only there when the file has marks. */
export function NotesEyeButton({ a }: { a: Annotations }) {
  if (Object.keys(a.marks).length === 0) return null
  const label = a.marksHidden ? 'Show notes' : 'Hide notes'
  return (
    <button className={`overlay-btn${a.marksHidden ? ' toggled' : ''}`} onClick={() => a.setMarksHidden(!a.marksHidden)} title={label} aria-label={label} aria-pressed={a.marksHidden} data-tour="notes-eye">
      {a.marksHidden ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  )
}

/** Toggles test mode (annotation tools) from the viewer toolbar. */
export function TestModeButton({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      className={`overlay-btn${on ? ' toggled' : ''}`}
      onClick={() => onChange(!on)}
      title={on ? 'Leave notes mode' : 'Notes mode: draw and write on this file'}
      aria-label="Notes mode"
      aria-pressed={on}
      data-tour="test-mode"
    >
      <PencilIcon />
    </button>
  )
}
