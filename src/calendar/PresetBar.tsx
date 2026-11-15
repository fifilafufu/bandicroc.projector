import { useState } from 'react'
import type { BlockPreset } from '../../shared/types'
import { CloseIcon, PlusIcon } from '../components/icons'

/** Drag a preset onto the calendar, or pick it and click the calendar, as often as you like. Select gives several the same settings. */
export function PresetBar({
  presets,
  picked,
  onPick,
  onPress,
  onAdd,
  onEdit,
  onDelete,
  onStarter,
  onImport,
  onExport,
  onChangeMany,
  onDeleteMany
}: {
  presets: BlockPreset[]
  picked: BlockPreset | null
  onPick: (preset: BlockPreset | null) => void
  onPress: (e: React.PointerEvent, preset: BlockPreset) => void
  onAdd: () => void
  onEdit: (preset: BlockPreset) => void
  onDelete: (preset: BlockPreset) => void
  onStarter: () => void
  onImport: () => void
  onExport: () => void
  onChangeMany: (presets: BlockPreset[]) => void
  onDeleteMany: (presets: BlockPreset[]) => void
}) {
  // With Select on, a click selects a preset instead of picking it.
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const select = (id: string) => setSelected((before) => (before.includes(id) ? before.filter((s) => s !== id) : [...before, id]))
  const stopSelecting = () => {
    setSelecting(false)
    setSelected([])
  }
  const shown = selected.filter((id) => presets.some((p) => p.id === id))
  return (
    <section className="preset-bar" aria-label="Presets" data-tour="presets">
      <div className="preset-head">
        <h3 className="preset-title">Presets</h3>
        <div className="preset-actions">
          <button className="btn btn-small" aria-pressed={selecting} onClick={() => (selecting ? stopSelecting() : (onPick(null), setSelecting(true)))} disabled={!selecting && presets.length < 2} title="Select several presets to give them the same length, colour or tickable setting" data-tour="preset-select">
            {selecting ? 'Done selecting' : 'Select'}
          </button>
          {selecting && (
            <button className="btn btn-small btn-primary" onClick={() => onChangeMany(presets.filter((p) => shown.includes(p.id)))} disabled={shown.length === 0}>
              Change {shown.length || ''} selected…
            </button>
          )}
          {selecting && (
            <button className="btn btn-small btn-danger" onClick={() => onDeleteMany(presets.filter((p) => shown.includes(p.id)))} disabled={shown.length === 0}>
              Delete {shown.length || ''} selected…
            </button>
          )}
          <button className="btn btn-small" onClick={onStarter} title="Start from a set for a job, school or free time">
            Starter sets
          </button>
          <button className="btn btn-small" onClick={onImport}>
            Import…
          </button>
          <button className="btn btn-small" onClick={onExport} disabled={presets.length === 0}>
            Export…
          </button>
        </div>
      </div>
      <div className={`preset-list${selecting ? ' selecting' : ''}`}>
        {presets.map((preset) => (
          <span key={preset.id} className="preset-saved">
            <button
              className={`preset-chip${picked?.id === preset.id ? ' picked' : ''}`}
              onPointerDown={(e) => !selecting && onPress(e, preset)}
              onClick={() => (selecting ? select(preset.id) : onPick(picked?.id === preset.id ? null : preset))}
              onDoubleClick={() => !selecting && onEdit(preset)}
              aria-pressed={selecting ? shown.includes(preset.id) : picked?.id === preset.id}
            >
              {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
              {preset.title}
            </button>
            <button hidden={selecting} className="preset-delete" onClick={() => onDelete(preset)} title="Delete this preset" aria-label={`Delete preset ${preset.title}`}>
              <CloseIcon />
            </button>
          </span>
        ))}
        <button hidden={selecting} className="preset-chip preset-add" onClick={onAdd} title="Add a preset" aria-label="Add a preset">
          <PlusIcon />
        </button>
      </div>
      <p className="helper">
        {selecting ? 'Click presets to select them, then Change… gives them all the same length, colour or tickable setting, or Delete… removes them.' : picked ? `Click the calendar to place ${picked.title}. Click it again or press Esc to stop.` : presets.length === 0 ? 'No presets yet. Add one with +, or pick a starter set.' : 'Drag a preset onto the calendar. Click empty time for a new block, drag to select several, double-click a block or preset to edit it.'}
      </p>
    </section>
  )
}
