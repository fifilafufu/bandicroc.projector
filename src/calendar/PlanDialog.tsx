import { useState } from 'react'
import type { PlanFile } from '../../shared/plan'
import type { Settings } from '../../shared/types'
import { Dialog } from '../components/Dialog'

const count = (n: number, name: string): string => (n === 1 ? `1 ${name}` : `${n} ${name}s`)

/** Takes the whole calendar to another PC, as a file. */
export function PlanDialog({ onImported, onClose }: { onImported: (settings: Settings) => void; onClose: () => void }) {
  const [plan, setPlan] = useState<PlanFile | null>(null)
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

  async function replace() {
    try {
      onImported(await window.api.applyPlan(plan!))
    } catch {
      setPlan(null)
      setProblem('Couldn’t import the plan.')
    }
  }

  if (plan) {
    return (
      <Dialog title="Replace your calendar?" onClose={onClose}>
        <p className="helper">
          This plan has {count(plan.calendar.blocks.length, 'block')} and {count(plan.goals.length, 'goal')}. It replaces everything on this calendar, and this can’t be undone. To keep what’s here, cancel and export it first.
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setPlan(null)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={replace}>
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
