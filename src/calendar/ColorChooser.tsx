import { BLOCK_PALETTES } from '../../shared/blocks'

/** Every palette, side by side. */
export function ColorChooser({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="palette-grid">
      {BLOCK_PALETTES.map(({ name, colors }) => (
        <div key={name} className="lesson-field">
          <span className="field-label">{name}</span>
          <div className="color-row">
            {colors.map((color) => (
              <button
                key={color}
                type="button"
                className={`color-btn${value === color ? ' picked' : ''}`}
                style={{ background: color }}
                onClick={() => onChange(color)}
                aria-label={`${name} colour ${color}`}
                aria-pressed={value === color}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
