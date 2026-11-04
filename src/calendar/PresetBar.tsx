import { BUILT_IN_PRESETS } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'
import { CloseIcon } from '../components/icons'

/** Pick a preset, then click the calendar to place it, as often as you like. */
export function PresetBar({
  saved,
  picked,
  onPick,
  onDelete
}: {
  saved: BlockPreset[]
  picked: BlockPreset | null
  onPick: (preset: BlockPreset | null) => void
  onDelete: (preset: BlockPreset) => void
}) {
  const chip = (preset: BlockPreset) => (
    <button key={preset.id} className={`preset-chip${picked?.id === preset.id ? ' picked' : ''}`} onClick={() => onPick(picked?.id === preset.id ? null : preset)} aria-pressed={picked?.id === preset.id}>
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
      </div>
      <p className="helper">
        {picked ? `Click the calendar to place ${picked.title}. Click it again or press Esc to stop.` : 'Pick a preset, then click the calendar. Or drag on the calendar to make your own block.'}
      </p>
    </div>
  )
}
