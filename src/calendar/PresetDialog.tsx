import { useState } from 'react'
import { DEFAULT_BLOCK_COLOR, firstCharacter } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { ColorChooser } from './ColorChooser'
import { EmojiChooser } from './EmojiChooser'

export const LENGTHS = [15, 30, 45, 60, 90, 120, 150, 180, 240, 480]

export function lengthLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  if (hours === 0) return `${minutes} minutes`
  if (minutes % 60 !== 0) return `${hours}h ${minutes % 60} minutes`
  return hours === 1 ? '1 hour' : `${hours} hours`
}

/** Makes a new preset of your own, such as Astronomy, or changes `preset`; with `starter`, one from a starter set before it is added. */
export function PresetDialog({ preset, palette, starter = false, onClose, onSave }: { preset?: BlockPreset; palette: string; starter?: boolean; onClose: () => void; onSave: (preset: BlockPreset) => void }) {
  const [title, setTitle] = useState(preset?.title ?? '')
  const [emoji, setEmoji] = useState(preset?.emoji ?? '')
  const [color, setColor] = useState(preset?.color ?? DEFAULT_BLOCK_COLOR)
  const [minutes, setMinutes] = useState(preset?.minutes ?? 60)
  const [counts, setCounts] = useState(preset?.countsAsLesson !== false)
  const name = title.trim()

  return (
    <Dialog title={preset ? 'Edit preset' : 'New preset'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (name) onSave({ id: preset?.id ?? crypto.randomUUID(), title: name, emoji, color, minutes, countsAsLesson: counts })
        }}
      >
        <div className="block-fields">
          <label className="lesson-field block-emoji">
            <span className="field-label">Emoji</span>
            <input className="input" value={emoji} onChange={(e) => setEmoji(firstCharacter(e.target.value))} aria-label="Emoji" />
          </label>
          <label className="lesson-field lesson-field-title">
            <span className="field-label">Name</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </label>
          <label className="lesson-field">
            <span className="field-label">Length</span>
            <select className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
              {[...new Set([...LENGTHS, minutes])].sort((a, b) => a - b).map((length) => (
                <option key={length} value={length}>
                  {lengthLabel(length)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <EmojiChooser value={emoji} onChange={setEmoji} />
        <ColorChooser value={color} palette={palette} onChange={setColor} />
        <label className="check-row">
          <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
          Counts as tickable
        </label>
        {preset && starter && <p className="helper">Only changes it here, before it is added. You can edit it again later in Presets.</p>}
        {preset && !starter && <p className="helper">Blocks named {preset.title} change with it. The length and “Counts as tickable” only apply to blocks you place from now on.</p>}
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!name}>
            {preset ? 'Save' : 'Add preset'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
