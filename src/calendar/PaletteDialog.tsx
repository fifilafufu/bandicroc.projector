import { BLOCK_PALETTES } from '../../shared/colors'
import { Dialog } from '../components/Dialog'

/** Which palette the calendar uses. Changes apply straight away. */
export function PaletteDialog({ palette, onChange, onClose }: { palette: string; onChange: (palette: string) => void; onClose: () => void }) {
  return (
    <Dialog title="Colours" onClose={onClose}>
      <div className="palette-list">
        {BLOCK_PALETTES.map(({ name, mids }) => (
          <button key={name} className={`palette-option${palette === name ? ' picked' : ''}`} onClick={() => onChange(name)} aria-pressed={palette === name}>
            <span>{name}</span>
            <span className="palette-swatches">
              {mids.map((color) => (
                <span key={color} className="palette-swatch" style={{ background: color }} />
              ))}
            </span>
          </button>
        ))}
      </div>
      <p className="helper">Every block keeps its colour and shade, such as mid purple, and takes this palette’s version of it.</p>
      <div className="dialog-actions">
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
