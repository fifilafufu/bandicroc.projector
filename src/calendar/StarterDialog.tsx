import { useState } from 'react'
import { STARTER_SETS, type StarterSet } from '../../shared/presets'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'

type Mode = 'replace' | 'add'

/** "I'm a…": pick who you are, then tick the presets to start with. */
export function StarterDialog({ hasPresets, onApply, onClose }: { hasPresets: boolean; onApply: (presets: BlockPreset[], mode: Mode) => void; onClose: () => void }) {
  const [set, setSet] = useState<StarterSet | null>(null)
  const [ticked, setTicked] = useState<Set<string>>(new Set())

  function open(next: StarterSet) {
    setSet(next)
    setTicked(new Set(next.choices.filter((c) => c.ticked).map((c) => c.preset.id)))
  }

  function toggle(id: string) {
    setTicked((before) => {
      const next = new Set(before)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  if (!set) {
    return (
      <Dialog title="I’m…" onClose={onClose} className="starter-dialog">
        <p className="helper">Pick what fits you best to get ready-made presets. You can change, delete or add presets any time, and come back here with Starter sets.</p>
        <div className="starter-kinds">
          {STARTER_SETS.map((s) => (
            <button key={s.kind} className="starter-kind" onClick={() => open(s)}>
              <span className="starter-kind-emoji" aria-hidden="true">
                {s.emoji}
              </span>
              <span className="starter-kind-name">{s.title}</span>
              <span className="helper">{s.text}</span>
            </button>
          ))}
        </div>
      </Dialog>
    )
  }

  const chosen = set.choices.filter((c) => ticked.has(c.preset.id)).map((c) => c.preset)
  const count = chosen.length === 1 ? '1 preset' : `${chosen.length} presets`

  return (
    <Dialog title={`${set.emoji} I’m ${set.title}`} onClose={onClose} className="starter-dialog">
      <p className="helper">{set.text} Click a chip to tick or untick it.</p>
      <div className="starter-grid">
        {set.choices.map(({ preset }) => (
          <button key={preset.id} className="preset-chip" aria-pressed={ticked.has(preset.id)} onClick={() => toggle(preset.id)}>
            {ticked.has(preset.id) && (
              <span className="starter-tick" aria-hidden="true">
                ✓
              </span>
            )}
            {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
            {preset.title}
          </button>
        ))}
      </div>
      {hasPresets && <p className="helper">Replace swaps your presets for these {chosen.length}; Add keeps yours and adds the ones you don’t have. Blocks on the calendar stay either way.</p>}
      <div className="dialog-actions">
        <button className="btn" onClick={() => setSet(null)}>
          Back
        </button>
        {hasPresets ? (
          <>
            <button className="btn" onClick={() => onApply(chosen, 'replace')}>
              Replace mine
            </button>
            <button className="btn btn-primary" onClick={() => onApply(chosen, 'add')} disabled={chosen.length === 0}>
              Add to mine
            </button>
          </>
        ) : (
          <button className="btn btn-primary" onClick={() => onApply(chosen, 'replace')}>
            {chosen.length === 0 ? 'Start empty' : `Use ${count}`}
          </button>
        )}
      </div>
    </Dialog>
  )
}

/** Presets read from a file, put in place of yours or added to them. */
export function ImportPresetsDialog({ presets, hasPresets, onApply, onClose }: { presets: BlockPreset[]; hasPresets: boolean; onApply: (mode: Mode) => void; onClose: () => void }) {
  const count = presets.length === 1 ? '1 preset' : `${presets.length} presets`
  return (
    <Dialog title="Import presets" onClose={onClose}>
      <p className="helper">This file has {count}:</p>
      <div className="starter-preset-list">
        {presets.map((p) => (
          <span key={p.id} className="preset-chip">
            {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
            {p.title}
          </span>
        ))}
      </div>
      {hasPresets && <p className="helper">Replace swaps your presets for these; Add keeps yours and adds the ones you don’t have. Blocks on the calendar stay either way.</p>}
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        {hasPresets && (
          <button className="btn" onClick={() => onApply('replace')}>
            Replace mine
          </button>
        )}
        <button className="btn btn-primary" onClick={() => onApply('add')}>
          {hasPresets ? 'Add to mine' : 'Import'}
        </button>
      </div>
    </Dialog>
  )
}
