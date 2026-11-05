import { blockColor, colorTag, HUES, SHADES, tagOf } from '../../shared/colors'

/** Every colour as a tag, in light, mid and dark, as the palette in use shows it. */
export function ColorChooser({ value, palette, onChange }: { value: string; palette: string; onChange: (tag: string) => void }) {
  const picked = tagOf(value)
  return (
    <div className="lesson-field">
      <span className="field-label">Colour</span>
      <div className="shade-grid">
        {SHADES.map((shade) => (
          <div key={shade} className="shade-row">
            <span className="shade-name">{shade}</span>
            {HUES.map((hue) => {
              const tag = colorTag(hue, shade)
              return (
                <button
                  key={tag}
                  type="button"
                  className={`color-btn${picked === tag ? ' picked' : ''}`}
                  style={{ background: blockColor(tag, palette) }}
                  onClick={() => onChange(tag)}
                  title={`${shade} ${hue}`}
                  aria-label={`${shade} ${hue}`}
                  aria-pressed={picked === tag}
                />
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
