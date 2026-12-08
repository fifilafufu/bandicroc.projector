import { useState } from 'react'
import { DEFAULT_BLOCK_COLOR, firstCharacter } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { ColorChooser } from './ColorChooser'
import { EmojiChooser } from './EmojiChooser'
import { LengthInput } from './LengthInput'
import { Help } from '../components/Help'


/** Makes a new preset of your own, such as Astronomy, or changes `preset`; with `starter`, one from a starter set before it is added. */
export function PresetDialog({ preset, palette, starter = false, onClose, onSave }: { preset?: BlockPreset; palette: string; starter?: boolean; onClose: () => void; onSave: (preset: BlockPreset) => void }) {
  const [title, setTitle] = useState(preset?.title ?? '')
  const [emoji, setEmoji] = useState(preset?.emoji ?? '')
  const [color, setColor] = useState(preset?.color ?? DEFAULT_BLOCK_COLOR)
  const [minutes, setMinutes] = useState(preset?.minutes ?? 60)
  const [counts, setCounts] = useState(preset?.countsAsLesson !== false)
  const [asBreak, setAsBreak] = useState(preset?.asBreak === true)
  const name = title.trim()

  return (
    <Dialog title={preset ? 'Edit preset' : 'New preset'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (name) onSave({ id: preset?.id ?? crypto.randomUUID(), title: name, emoji, color, minutes, countsAsLesson: counts, ...(asBreak ? { asBreak: true } : {}) })
        }}
      >
        <div className="block-fields">
          <label className="lesson-field block-emoji">
            <span className="field-label">Emoji</span>
            <input className="input" value={emoji} onChange={(e) => setEmoji(firstCharacter(e.target.value))} aria-label="Emoji" />
          </label>
          <label className="lesson-field lesson-field-title">
            <span className="field-label">
              Name
              {preset && (
                <Help>
                  {starter
                    ? 'Changes it here, and when you save, the blocks of one of your presets follow it. You can edit it again later in Presets.'
                    : `Blocks named ${preset.title} change with it, “Has a tick circle” too. The length only applies to blocks you place from now on; “Shows as a break” applies to all of them, except blocks where you set it yourself.`}
                </Help>
              )}
            </span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
          </label>
          <label className="lesson-field">
            <span className="field-label">Length</span>
            <LengthInput value={minutes} onChange={setMinutes} label="Length" />
          </label>
        </div>
        <EmojiChooser value={emoji} onChange={setEmoji} />
        <ColorChooser value={color} palette={palette} onChange={setColor} />
        <label className="check-row">
          <input type="checkbox" checked={counts} onChange={(e) => setCounts(e.target.checked)} />
          Has a tick circle
        </label>
        <label className="check-row">
          <input type="checkbox" checked={asBreak} onChange={(e) => setAsBreak(e.target.checked)} />
          Shows as a break inside a longer block
        </label>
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
