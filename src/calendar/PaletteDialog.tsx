import { useState } from 'react'
import { BLOCK_PALETTES, blockColor } from '../../shared/colors'
import { Dialog } from '../components/Dialog'
import { ColorChooser } from './ColorChooser'

/** Something with a colour of its own: a preset, or the blocks of one name that have no preset. */
export interface ColorTag {
  title: string
  emoji: string
  color: string
}

const GROUPS = [
  { label: 'All colours', family: false },
  { label: 'One colour family', family: true }
]

/** The palette of the calendar and the colour of every tag. Changes apply straight away. */
export function PaletteDialog({
  palette,
  tags,
  onChange,
  onTagColor,
  onClose
}: {
  palette: string
  tags: ColorTag[]
  onChange: (palette: string) => void
  onTagColor: (tag: ColorTag, color: string) => void
  onClose: () => void
}) {
  const [title, setTitle] = useState<string | null>(null)
  const chosen = tags.find((t) => t.title === title)

  return (
    <Dialog title="Colours" onClose={onClose}>
      {GROUPS.map(({ label, family }) => (
        <div key={label} className="lesson-field">
          <span className="field-label">{label}</span>
          <div className="palette-list">
            {BLOCK_PALETTES.filter((p) => !p.family === !family).map(({ name, mids }) => (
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
        </div>
      ))}
      <div className="lesson-field">
        <span className="field-label">Tags: click one to change its colour</span>
        <div className="preset-list">
          {tags.map((tag) => (
            <button key={tag.title} className={`color-tag${tag.title === title ? ' picked' : ''}`} onClick={() => setTitle(tag.title === title ? null : tag.title)} aria-pressed={tag.title === title}>
              <span className="palette-swatch" style={{ background: blockColor(tag.color, palette) }} />
              {tag.emoji} {tag.title}
            </button>
          ))}
        </div>
      </div>
      {chosen && <ColorChooser value={chosen.color} palette={palette} onChange={(color) => onTagColor(chosen, color)} />}
      <div className="dialog-actions">
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}
