import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import type { DocColors } from '../../shared/docTheme'

/** Names the open file's colours before they are kept as one of my own themes ("Theme follows the document"). */
export function SaveDocThemeDialog({ colors, fileName, onSave, onClose }: { colors: DocColors; fileName: string; onSave: (name: string) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState(fileName.replace(/\.[^.]+$/, '').slice(0, 40))
  const [saving, setSaving] = useState(false)
  const swatches: [string, string][] = [
    ['Background', colors.bg],
    ['Panels', colors.panel],
    ['Text', colors.text],
    ['Accent', colors.accent]
  ]

  return (
    <Dialog title="Save colours as a theme" onClose={onClose}>
      <p className="helper">
        Keeps these colours from the file as one of your own themes, with the fonts, roundness and finish of the theme you use now. It becomes your theme and shows in
        Appearance, where you can edit, export or delete it.
      </p>
      <div className="doc-theme-swatches">
        {swatches.map(([label, color]) => (
          <span key={label} className="doc-theme-swatch">
            <span className="theme-dot" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
      <form
        className="dialog-actions"
        onSubmit={(e) => {
          e.preventDefault()
          setSaving(true)
          void onSave(name).finally(() => setSaving(false))
        }}
      >
        <input className="input dialog-action-left" autoFocus value={name} maxLength={40} placeholder="Name of the new theme" aria-label="Name of the new theme" onChange={(e) => setName(e.target.value)} />
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={!name.trim() || saving}>
          Save theme
        </button>
      </form>
    </Dialog>
  )
}
