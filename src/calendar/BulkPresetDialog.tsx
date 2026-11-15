import { useState } from 'react'
import { DEFAULT_BLOCK_COLOR } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { ColorChooser } from './ColorChooser'
import { LENGTHS, lengthLabel } from './PresetDialog'

/** What changes on every selected preset; a field left out stays as each one has it. */
export interface PresetChange {
  minutes?: number
  color?: string
  countsAsLesson?: boolean
}

export function applyChange(preset: BlockPreset, change: PresetChange): BlockPreset {
  return { ...preset, ...change }
}

/** Gives several presets the same length, colour or tickable setting at once. */
export function BulkPresetDialog({ presets, palette, starter = false, onClose, onSave }: { presets: BlockPreset[]; palette: string; starter?: boolean; onClose: () => void; onSave: (change: PresetChange) => void }) {
  const lengths = new Set(presets.map((p) => p.minutes))
  const colors = new Set(presets.map((p) => p.color))
  const counts = new Set(presets.map((p) => p.countsAsLesson !== false))
  const [minutes, setMinutes] = useState<number | null>(lengths.size === 1 ? presets[0].minutes : null)
  const [color, setColor] = useState<string | null>(colors.size === 1 ? presets[0].color : null)
  const [lesson, setLesson] = useState<boolean | null>(counts.size === 1 ? [...counts][0] : null)

  // Only what differs from how they all are now.
  const change: PresetChange = {}
  if (minutes !== null && !(lengths.size === 1 && lengths.has(minutes))) change.minutes = minutes
  if (color !== null && !(colors.size === 1 && colors.has(color))) change.color = color
  if (lesson !== null && !(counts.size === 1 && counts.has(lesson))) change.countsAsLesson = lesson
  const changed = Object.keys(change).length > 0

  return (
    <Dialog title={presets.length === 1 ? `Change ${presets[0].title}` : `Change ${presets.length} presets`} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (changed) onSave(change)
        }}
      >
        <div className="starter-preset-list">
          {presets.map((p) => (
            <span key={p.id} className="preset-chip">
              {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
              {p.title}
            </span>
          ))}
        </div>
        <div className="block-fields">
          <label className="lesson-field">
            <span className="field-label">Length</span>
            <select className="input" value={minutes ?? ''} onChange={(e) => setMinutes(e.target.value === '' ? null : Number(e.target.value))}>
              <option value="">Keep each one’s</option>
              {[...new Set([...LENGTHS, ...lengths])].sort((a, b) => a - b).map((length) => (
                <option key={length} value={length}>
                  {lengthLabel(length)}
                </option>
              ))}
            </select>
          </label>
          <label className="lesson-field">
            <span className="field-label">Counts as tickable</span>
            <select className="input" value={lesson === null ? '' : lesson ? 'yes' : 'no'} onChange={(e) => setLesson(e.target.value === '' ? null : e.target.value === 'yes')}>
              <option value="">Keep each one’s</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
        </div>
        <label className="check-row">
          <input type="checkbox" checked={color !== null} onChange={(e) => setColor(e.target.checked ? ([...colors][0] ?? DEFAULT_BLOCK_COLOR) : null)} />
          Same colour for all
        </label>
        {color !== null && <ColorChooser value={color} palette={palette} onChange={setColor} />}
        <p className="helper">{starter ? 'Only changes them here, before they are added. You can edit them again later in Presets.' : 'Blocks of these presets take the new colour. The length and “Counts as tickable” only apply to blocks you place from now on.'}</p>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!changed}>
            Apply to {presets.length}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
