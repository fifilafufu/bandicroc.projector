import { BUILT_IN_PRESETS } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'
import { CloseIcon, PlusIcon } from '../components/icons'

/** Drag a preset onto the calendar, or pick it and click the calendar, as often as you like. */
export function PresetBar({
  saved,
  picked,
  onPick,
  onPress,
  onAdd,
  onDelete
}: {
  saved: BlockPreset[]
  picked: BlockPreset | null
  onPick: (preset: BlockPreset | null) => void
  onPress: (e: React.PointerEvent, preset: BlockPreset) => void
  onAdd: () => void
  onDelete: (preset: BlockPreset) => void
}) {
  const chip = (preset: BlockPreset) => (
    <button
      key={preset.id}
      className={`preset-chip${picked?.id === preset.id ? ' picked' : ''}`}
      onPointerDown={(e) => onPress(e, preset)}
      onClick={() => onPick(picked?.id === preset.id ? null : preset)}
      aria-pressed={picked?.id === preset.id}
    >
      {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
      {preset.title}
    </button>
  )

  return (
    <div className="preset-bar">
      <div className="preset-list">
        {BUILT_IN_PRESETS.map(chip)}
        {saved.map((preset) => (
          <span key={preset.id} className="preset-saved">
            {chip(preset)}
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
        {picked ? `Click the calendar to place ${picked.title}. Click it again or press Esc to stop.` : 'Drag a preset onto the calendar, or click it and then click the calendar. Drag on an empty spot to make your own block. Click a block to select it, double-click to edit it.'}
      </p>
    </div>
  )
}
