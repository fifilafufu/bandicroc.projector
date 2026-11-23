import { useState } from 'react'
import { addedByAdd, STARTER_SETS, type StarterChoice, type StarterSet } from '../../shared/presets'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { Tour } from '../tour/Tour'
import { applyChange, BulkPresetDialog } from './BulkPresetDialog'
import { PresetDialog } from './PresetDialog'

type Mode = 'replace' | 'add'

/** 45m, 1h 30m, 8h */
export function shortLength(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

/** "I'm…": pick who you are, then tick the presets to start with, changing any of them before they are added. */
export function StarterDialog({ hasPresets, palette, onApply, onClose }: { hasPresets: boolean; palette: string; onApply: (presets: BlockPreset[], mode: Mode) => void; onClose: () => void }) {
  const [set, setSet] = useState<StarterSet | null>(null)
  // The set's presets as changed here so far.
  const [choices, setChoices] = useState<StarterChoice[]>([])
  const [ticked, setTicked] = useState<Set<string>>(new Set())
  // With Select on, a click selects a chip instead of ticking it.
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<BlockPreset | null>(null)
  const [changingMany, setChangingMany] = useState(false)

  function open(next: StarterSet) {
    setSet(next)
    setChoices(next.choices)
    setTicked(new Set(next.choices.filter((c) => c.ticked).map((c) => c.preset.id)))
    setSelecting(false)
    setSelected(new Set())
  }

  const flip = (before: Set<string>, id: string) => {
    const next = new Set(before)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  }

  const update = (change: (preset: BlockPreset) => BlockPreset, ids: Set<string>) => setChoices((before) => before.map((c) => (ids.has(c.preset.id) ? { ...c, preset: change(c.preset) } : c)))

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

  const chosen = choices.filter((c) => ticked.has(c.preset.id)).map((c) => c.preset)
  const count = chosen.length === 1 ? '1 preset' : `${chosen.length} presets`
  const groups = [...new Set(choices.map((c) => c.group))]
  const selectedPresets = choices.filter((c) => selected.has(c.preset.id)).map((c) => c.preset)

  return (
    <>
      <Dialog title={`${set.emoji} I’m ${set.title}`} onClose={onClose} onBack={() => setSet(null)} className="starter-dialog">
      <p className="helper">
        {set.text} {selecting ? 'Click chips to select them, then Change… gives them all the same settings.' : 'Click a chip to tick or untick it; double-click it to change it first.'}
      </p>
      <div className="starter-tools" data-tour="starter-select">
        <button className="btn btn-small" aria-pressed={selecting} onClick={() => setSelecting(!selecting)}>
          {selecting ? 'Done selecting' : 'Select'}
        </button>
        {selecting && (
          <>
            <button className="btn btn-small" onClick={() => setSelected(new Set(chosen.map((p) => p.id)))} disabled={chosen.length === 0}>
              Select ticked
            </button>
            <button className="btn btn-small" onClick={() => setSelected(new Set())} disabled={selected.size === 0}>
              Clear
            </button>
            <button className="btn btn-small btn-primary" onClick={() => setChangingMany(true)} disabled={selected.size === 0}>
              Change {selected.size || ''} selected…
            </button>
          </>
        )}
      </div>
      <div className={`starter-groups${selecting ? ' selecting' : ''}`} data-tour="starter-grid">
        {groups.map((name) => (
          <section key={name} className="starter-group">
            {groups.length > 1 && <h4 className="starter-group-name">{name}</h4>}
            <div className="starter-grid">
              {choices
                .filter((c) => c.group === name)
                .map(({ preset }) => {
                  const on = selecting ? selected.has(preset.id) : ticked.has(preset.id)
                  return (
                    <button
                      key={preset.id}
                      className={`preset-chip${selecting && ticked.has(preset.id) ? ' ticked' : ''}`}
                      aria-pressed={on}
                      title={selecting ? 'Click to select' : 'Double-click to change'}
                      onClick={() => (selecting ? setSelected((before) => flip(before, preset.id)) : setTicked((before) => flip(before, preset.id)))}
                      onDoubleClick={() => !selecting && setEditing(preset)}
                    >
                      {on && (
                        <span className="starter-tick" aria-hidden="true">
                          ✓
                        </span>
                      )}
                      {preset.emoji && <span aria-hidden="true">{preset.emoji}</span>}
                      {preset.title}
                      <span className="preset-length">{shortLength(preset.minutes)}</span>
                    </button>
                  )
                })}
            </div>
          </section>
        ))}
      </div>
      {hasPresets && <p className="helper">Replace swaps your presets for these {chosen.length}; Add keeps yours and adds the ones you don’t have. Blocks on the calendar stay either way.</p>}
      <div className="dialog-actions" data-tour="starter-apply">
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
      <Tour id="starter" inDialog />
      </Dialog>
      {editing && (
        <PresetDialog
          preset={editing}
          palette={palette}
          starter
          onClose={() => setEditing(null)}
          onSave={(saved) => {
            update(() => saved, new Set([saved.id]))
            setTicked((before) => new Set(before).add(saved.id))
            setEditing(null)
          }}
        />
      )}
      {changingMany && (
        <BulkPresetDialog
          presets={selectedPresets}
          palette={palette}
          starter
          onClose={() => setChangingMany(false)}
          onSave={(change) => {
            update((p) => applyChange(p, change), selected)
            setChangingMany(false)
          }}
        />
      )}
    </>
  )
}

/** Presets read from a file, put in place of yours or added to them. */
export function ImportPresetsDialog({ presets, mine, onApply, onClose }: { presets: BlockPreset[]; mine: BlockPreset[]; onApply: (mode: Mode) => void; onClose: () => void }) {
  const hasPresets = mine.length > 0
  const count = presets.length === 1 ? '1 preset' : `${presets.length} presets`
  // Framed: the ones Add to mine adds, by name.
  const added = hasPresets ? addedByAdd(mine, presets) : new Set<string>()
  const addedCount = added.size === 1 ? '1 preset' : `${added.size} presets`
  return (
    <Dialog title="Import presets" onClose={onClose}>
      <p className="helper">This file has {count}:</p>
      <div className="starter-preset-list">
        {presets.map((p) => (
          <span key={p.id} className={`preset-chip${added.has(p.id) ? ' preset-new' : ''}`} title={added.has(p.id) ? 'New to you: Add to mine adds this one' : hasPresets ? 'You have a preset with this name already' : undefined}>
            {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
            {p.title}
          </span>
        ))}
      </div>
      {hasPresets && (
        <p className="helper">
          {added.size === 0 ? 'You have a preset with each of these names already, so Add to mine adds none.' : `The ${addedCount} with a frame are new to you; Add to mine adds only those.`} Replace swaps your presets for all of these. Blocks on the calendar stay either way.
        </p>
      )}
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
