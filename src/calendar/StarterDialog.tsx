import { useState } from 'react'
import { addedByAdd, renamedHere, sameName, STARTER_SETS, type StarterSet } from '../../shared/presets'
import type { BlockPreset } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { Help } from '../components/Help'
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

/** A preset made here, not from a set: shown in every set under "Your own". */
const OWN_GROUP = 'Your own'

/**
 * "I'm…": pick who you are, then tick the presets to start with, from that set and any other (the sets are listed on
 * the left; ticks stay as you switch), changing any of them, or making your own, before they are all added. Only the
 * set picked first comes with its suggested ones ticked, and only while I have no presets yet: once I have some, mine
 * are what is ticked (a set's preset with my name for it shows as mine, the rest under Your own).
 */
export function StarterDialog({ mine, palette, onApply, onClose }: { mine: BlockPreset[]; palette: string; onApply: (presets: BlockPreset[], mode: Mode, renamed: Map<string, string>) => void; onClose: () => void }) {
  const hasPresets = mine.length > 0
  const [start0] = useState(() => fromMine(mine))
  // My presets as they were when the dialog opened, by the id they have here, so a renamed one takes its blocks along.
  const [mineHere] = useState(() => new Map<string, BlockPreset>([...start0.changed, ...start0.own.map((p) => [p.id, p] as const)]))
  const [set, setSet] = useState<StarterSet | null>(null)
  // Presets as changed here, by id (the same preset in two sets is one), and the ones made here.
  const [changed, setChanged] = useState<Map<string, BlockPreset>>(start0.changed)
  const [own, setOwn] = useState<BlockPreset[]>(start0.own)
  const [ticked, setTicked] = useState<Set<string>>(start0.ticked)
  // With Select on, a click selects a chip instead of ticking it.
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<BlockPreset | null>(null)
  const [making, setMaking] = useState(false)
  const [changingMany, setChangingMany] = useState(false)

  /** The first set picked brings its suggested ones ticked (not when I have presets); later switches keep the ticks as they are. */
  function start(first: StarterSet) {
    setSet(first)
    if (!hasPresets) setTicked(new Set(first.choices.filter((c) => c.ticked).map((c) => c.preset.id)))
  }
  function show(next: StarterSet) {
    setSet(next)
    setSelected(new Set())
  }

  const flip = (before: Set<string>, id: string) => {
    const next = new Set(before)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  }

  /** Every preset on offer, as changed here: each set's (once each) and my own. */
  const asChanged = (preset: BlockPreset) => changed.get(preset.id) ?? preset
  const everyPreset = (): BlockPreset[] => {
    const seen = new Map<string, BlockPreset>()
    for (const s of STARTER_SETS) for (const c of s.choices) if (!seen.has(c.preset.id)) seen.set(c.preset.id, asChanged(c.preset))
    for (const p of own) seen.set(p.id, p)
    return [...seen.values()]
  }
  const update = (change: (preset: BlockPreset) => BlockPreset, ids: Set<string>) => {
    const all = everyPreset()
    setChanged((before) => {
      const next = new Map(before)
      for (const p of all) if (ids.has(p.id) && !own.some((o) => o.id === p.id)) next.set(p.id, change(p))
      return next
    })
    setOwn((before) => before.map((p) => (ids.has(p.id) ? change(p) : p)))
  }

  if (!set) {
    return (
      <Dialog title="I’m…" onClose={onClose} className="starter-dialog">
        <p className="helper">Pick what fits you best to get ready-made presets. Next to it you can add presets from the other sets too, and make your own. You can change, delete or add presets any time, and come back here with Starter sets.</p>
        <div className="starter-kinds">
          {STARTER_SETS.map((s) => (
            <button key={s.kind} className="starter-kind" onClick={() => start(s)}>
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

  const all = everyPreset()
  // Mine stay in my order, the newly ticked come after them.
  const myPlace = (p: BlockPreset) => {
    const i = mine.findIndex((m) => sameName(m.title, p.title))
    return i < 0 ? mine.length : i
  }
  const chosen = all.filter((p) => ticked.has(p.id)).sort((a, b) => myPlace(a) - myPlace(b))
  const count = chosen.length === 1 ? '1 preset' : `${chosen.length} presets`
  const choices = [...set.choices.map((c) => ({ ...c, preset: asChanged(c.preset) })), ...own.map((preset) => ({ preset, ticked: false, group: OWN_GROUP }))]
  const groups = [...new Set([...choices.map((c) => c.group), OWN_GROUP])]
  const selectedPresets = all.filter((p) => selected.has(p.id))
  const tickedIn = (s: StarterSet) => new Set(s.choices.filter((c) => ticked.has(c.preset.id)).map((c) => c.preset.id)).size

  return (
    <>
      <Dialog title="Starter sets" onClose={onClose} onBack={() => setSet(null)} className="dialog-bands starter-bands" steady>
        <div className="wide-body wide-body-side">
          <nav className="wide-col starter-side" aria-label="Sets">
            <h3 className="wide-label">I’m…</h3>
            {STARTER_SETS.map((s) => (
              <button key={s.kind} type="button" className={`starter-side-item${s.kind === set.kind ? ' active' : ''}`} aria-current={s.kind === set.kind} onClick={() => show(s)}>
                <span className="starter-side-emoji" aria-hidden="true">
                  {s.emoji}
                </span>
                <span className="starter-side-name">{s.title}</span>
                {tickedIn(s) > 0 && <span className="starter-side-count">{tickedIn(s)}</span>}
              </button>
            ))}
            {own.length > 0 && <p className="helper">{own.length === 1 ? '1 preset of your own' : `${own.length} presets of your own`}, in every set under Your own.</p>}
          </nav>
          <div className="wide-col">
            <section className="wide-section">
              <h3 className="wide-label wide-label-row">
                <span>
                  {set.emoji} {set.title}
                  <Help>
                    {set.text} {selecting ? 'Click chips to select them, then Change… gives them all the same settings.' : 'Click a chip to tick or untick it; double-click it to change it first. Ticks stay when you switch sets on the left, and everything ticked is added together.'}
                  </Help>
                </span>
                <span className="section-actions" data-tour="starter-select">
                  {selecting && (
                    <>
                      <button className="btn btn-small" onClick={() => setSelected(new Set(chosen.map((p) => p.id)))} disabled={chosen.length === 0}>
                        Select ticked
                      </button>
                      <button className="btn btn-small btn-primary" onClick={() => setChangingMany(true)} disabled={selected.size === 0}>
                        Change {selected.size || ''} selected…
                      </button>
                    </>
                  )}
                  <button className="btn btn-small" aria-pressed={selecting} onClick={() => (setSelecting(!selecting), setSelected(new Set()))}>
                    {selecting ? 'Done selecting' : 'Select'}
                  </button>
                </span>
              </h3>
              <div className={`starter-groups${selecting ? ' selecting' : ''}`} data-tour="starter-grid">
                {groups.map((name) => (
                  <section key={name} className="starter-group">
                    <h4 className="starter-group-name">{name}</h4>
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
                      {name === OWN_GROUP && !selecting && (
                        <button className="preset-chip preset-add" onClick={() => setMaking(true)}>
                          + New preset
                        </button>
                      )}
                    </div>
                  </section>
                ))}
              </div>
            </section>
          </div>
        </div>
        <div className="dialog-actions" data-tour="starter-apply">
          <span className="dialog-action-left starter-chosen">
            {chosen.length === 0 ? 'Nothing ticked yet' : `${count} ticked, from every set`}
            {hasPresets && <Help>Your presets come ticked. What is ticked when you save becomes your presets: tick more to add them, untick one to take it off. Blocks on the calendar stay either way, and follow a preset renamed here.</Help>}
          </span>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => onApply(chosen, 'replace', renamedHere(chosen, mineHere))}>
            {chosen.length === 0 ? (hasPresets ? 'Remove all presets' : 'Start empty') : hasPresets ? `Save ${count}` : `Use ${count}`}
          </button>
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
      {making && (
        <PresetDialog
          palette={palette}
          onClose={() => setMaking(false)}
          onSave={(made) => {
            setOwn((before) => [...before, made])
            setTicked((before) => new Set(before).add(made.id))
            setMaking(false)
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

/**
 * What the dialog starts with when I have presets: a set's preset I have by name is ticked and shows as mine (my
 * length, colour and emoji, under the set's id); my other presets are "Your own", ticked.
 */
function fromMine(mine: BlockPreset[]): { changed: Map<string, BlockPreset>; own: BlockPreset[]; ticked: Set<string> } {
  const changed = new Map<string, BlockPreset>()
  const own: BlockPreset[] = []
  const ticked = new Set<string>()
  const offered = new Map<string, BlockPreset>()
  for (const s of STARTER_SETS) for (const c of s.choices) if (!offered.has(c.preset.id)) offered.set(c.preset.id, c.preset)
  for (const m of mine) {
    const match = [...offered.values()].find((p) => sameName(p.title, m.title))
    if (match && !changed.has(match.id)) {
      changed.set(match.id, { ...m, id: match.id })
      ticked.add(match.id)
    } else if (!match) {
      own.push(m)
      ticked.add(m.id)
    }
  }
  return { changed, own, ticked }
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
