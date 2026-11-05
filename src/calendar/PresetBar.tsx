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
  onDelete
}: {
  presets: BlockPreset[]
  picked: BlockPreset | null
  onPick: (preset: BlockPreset | null) => void
  onPress: (e: React.PointerEvent, preset: BlockPreset) => void
  onAdd: () => void
  onEdit: (preset: BlockPreset) => void
  onDelete: (preset: BlockPreset) => void
}) {
  const chip = (preset: BlockPreset) => (
    <button
      key={preset.id}
      className={`preset-chip${picked?.id === preset.id ? ' picked' : ''}`}
      onPointerDown={(e) => onPress(e, preset)}
      onClick={() => onPick(picked?.id === preset.id ? null : preset)}
      onDoubleClick={() => onEdit(preset)}
      aria-pressed={picked?.id === preset.id}
    >
      {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
      {preset.title}
    </button>
  )

  return (
    <div className="preset-bar">
      <div className="preset-list">
        {presets.map((preset) =>
          preset.id.startsWith('built-in:') ? (
            chip(preset)
          ) : (
            <span key={preset.id} className="preset-saved">
              {chip(preset)}
              <button className="preset-delete" onClick={() => onDelete(preset)} title="Delete this preset" aria-label={`Delete preset ${preset.title}`}>
                <CloseIcon />
              </button>
            </span>
          )
        )}
        <button className="preset-chip preset-add" onClick={onAdd} title="Add a preset" aria-label="Add a preset">
          <PlusIcon />
        </button>
      </div>
      <p className="helper">
        {picked ? `Click the calendar to place ${picked.title}. Click it again or press Esc to stop.` : 'Drag a preset onto the calendar, or click it and then click the calendar. Click an empty spot to make your own block, or drag over blocks to select several. Click a block to select it, double-click to edit it. Double-click a preset to edit it.'}
      </p>
    </div>
  )
}
