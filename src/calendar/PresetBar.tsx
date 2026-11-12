import type { BlockPreset } from '../../shared/types'
import { CloseIcon, PlusIcon } from '../components/icons'

/** Drag a preset onto the calendar, or pick it and click the calendar, as often as you like. */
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
  onExport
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
}) {
  return (
    <section className="preset-bar" aria-label="Presets" data-tour="presets">
      <div className="preset-head">
        <h3 className="preset-title">Presets</h3>
        <div className="preset-actions">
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
      <div className="preset-list">
        {presets.map((preset) => (
          <span key={preset.id} className="preset-saved">
            <button
              className={`preset-chip${picked?.id === preset.id ? ' picked' : ''}`}
              onPointerDown={(e) => onPress(e, preset)}
              onClick={() => onPick(picked?.id === preset.id ? null : preset)}
              onDoubleClick={() => onEdit(preset)}
              aria-pressed={picked?.id === preset.id}
            >
              {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
              {preset.title}
            </button>
            <button className="preset-delete" onClick={() => onDelete(preset)} title="Delete this preset" aria-label={`Delete preset ${preset.title}`}>
              <CloseIcon />
            </button>
          </span>
        ))}
        <button className="preset-chip preset-add" onClick={onAdd} title="Add a preset" aria-label="Add a preset">
          <PlusIcon />
        </button>
      </div>
      <p className="helper">
        {picked ? `Click the calendar to place ${picked.title}. Click it again or press Esc to stop.` : presets.length === 0 ? 'No presets yet. Add one with +, or pick a starter set.' : 'Drag a preset onto the calendar. Click empty time for a new block, drag to select several, double-click a block or preset to edit it.'}
      </p>
    </section>
  )
}
