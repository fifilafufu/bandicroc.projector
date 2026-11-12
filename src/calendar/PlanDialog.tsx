import { useState } from 'react'
import type { PlanFile } from '../../shared/plan'
import { newPresets, planWithMyPresets } from '../../shared/presets'
import type { BlockPreset, Settings } from '../../shared/types'
import { Dialog } from '../components/Dialog'

const count = (n: number, name: string): string => (n === 1 ? `1 ${name}` : `${n} ${name}s`)

/** Takes the whole calendar to another PC, as a file. */
export function PlanDialog({ presets, onImported, onClose }: { presets: BlockPreset[]; onImported: (settings: Settings) => void; onClose: () => void }) {
  const [plan, setPlan] = useState<PlanFile | null>(null)
  /** Replacing was confirmed; the plan has presets I don't have, so it asks about them. */
  const [askingPresets, setAskingPresets] = useState(false)
  const [saved, setSaved] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function exportPlan() {
    setProblem(null)
    setSaved(null)
    try {
      setSaved(await window.api.exportPlan())
    } catch {
      setProblem('Couldn’t save the file. Try another place.')
    }
  }

  async function pickPlan() {
    setProblem(null)
    setSaved(null)
    const picked = await window.api.pickPlan()
    if (picked === 'unreadable') setProblem('That file isn’t a Bandicroc plan. Nothing was changed.')
    else setPlan(picked)
  }

  async function replace(addNew = true) {
    try {
      onImported(await window.api.applyPlan(planWithMyPresets(plan!, presets, addNew)))
    } catch {
      setPlan(null)
      setAskingPresets(false)
      setProblem('Couldn’t import the plan.')
    }
  }

  const fresh = plan ? newPresets(plan, presets) : []

  if (plan && askingPresets) {
    const used = plan.calendar.blocks.filter((b) => fresh.some((p) => p.title === b.title)).length
    return (
      <Dialog title="Add this plan’s presets?" onClose={onClose}>
        <p className="helper">This plan has {count(fresh.length, 'preset')} you don’t have:</p>
        <div className="starter-preset-list">
          {fresh.map((p) => (
            <span key={p.id} className="preset-chip">
              {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
              {p.title}
            </span>
          ))}
        </div>
        <p className="helper">
          Add puts them in your preset bar and their {count(used, 'block')} on the calendar. Leave out keeps your presets as they are, and those blocks don’t come along.
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => replace(false)}>
            Leave them out
          </button>
          <button className="btn btn-primary" onClick={() => replace(true)}>
            Add them
          </button>
        </div>
      </Dialog>
    )
  }

  if (plan) {
    return (
      <Dialog title="Replace your calendar?" onClose={onClose}>
        <p className="helper">
          This plan has {count(plan.calendar.blocks.length, 'block')} and {count(plan.goals.length, 'goal')}. It replaces everything on this calendar except your presets, and this can’t be undone. To keep what’s here, cancel and export it first.
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setPlan(null)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => (fresh.length > 0 ? setAskingPresets(true) : replace())}>
            Replace my calendar
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="Plan file" onClose={onClose}>
      <p className="helper">Export saves your whole calendar as one file: blocks, presets, topics, done marks, goals, colours, days off, time range and start date. Import that file on your other PC to get the same calendar there. Your notes on files aren’t in it.</p>
      {saved && <p className="helper">Saved as {saved}.</p>}
      {problem && <p className="helper error">{problem}</p>}
      <div className="dialog-actions">
        <button className="btn" onClick={pickPlan}>
          Import…
        </button>
        <button className="btn btn-primary" onClick={exportPlan}>
          Export…
        </button>
      </div>
    </Dialog>
  )
}
