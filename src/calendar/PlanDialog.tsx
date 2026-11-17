import { useState } from 'react'
import type { PlanFile } from '../../shared/plan'
import { newPresets, planWithMyPresets, sameName } from '../../shared/presets'
import { planGoals, type PlanGoalsMode } from '../../shared/goals'
import type { BlockPreset, Goal, Settings } from '../../shared/types'
import { Dialog } from '../components/Dialog'

const count = (n: number, name: string): string => (n === 1 ? `1 ${name}` : `${n} ${name}s`)

/** What the chosen goals option does, with the counts. */
function goalsText(mode: PlanGoalsMode, mine: Goal[], plan: PlanFile): string {
  if (mode === 'keep') return `Your ${count(mine.length, 'goal')} stay as they are; the plan’s goals are left out.`
  if (mode === 'replace') return `Your ${count(mine.length, 'goal')} go and the plan’s ${count(plan.goals.length, 'goal')} come in.`
  const added = planGoals([], plan.goals, mine, 'merge').goals.length - mine.length
  return `Your ${count(mine.length, 'goal')} stay and the plan adds ${count(added, 'goal')} you don’t have. A goal with the same name and date counts once.`
}

/** Takes the whole calendar to another PC, as a file. */
export function PlanDialog({ presets, goals, onImported, onClose }: { presets: BlockPreset[]; goals: Goal[]; onImported: (settings: Settings) => void; onClose: () => void }) {
  const [plan, setPlan] = useState<PlanFile | null>(null)
  // What happens to my goals: they stay unless I choose otherwise.
  const [goalsMode, setGoalsMode] = useState<PlanGoalsMode>('keep')
  /** Whether the plan's presets I don't have come along (with their blocks). */
  const [addPresets, setAddPresets] = useState(true)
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

  async function replace(addNew: boolean) {
    try {
      const incoming = planWithMyPresets(plan!, presets, addNew)
      const result = planGoals(incoming.calendar.blocks, plan!.goals, goals, goalsMode)
      onImported(await window.api.applyPlan({ ...incoming, goals: result.goals, calendar: { ...incoming.calendar, blocks: result.blocks } }))
    } catch {
      setPlan(null)
      setProblem('Couldn’t import the plan.')
    }
  }

  const fresh = plan ? newPresets(plan, presets) : []
  const used = plan ? plan.calendar.blocks.filter((b) => fresh.some((p) => sameName(p.title, b.title))).length : 0

  if (plan) {
    return (
      <Dialog title="Replace your calendar?" onClose={onClose}>
        <p className="helper">
          This plan has {count(plan.calendar.blocks.length, 'block')} and {count(plan.goals.length, 'goal')}. It replaces the blocks on this calendar, with their topics and done marks, and its colours, days off, time range and start date. Your presets stay{fresh.length > 0 ? `; below you choose whether to add the plan’s ${count(fresh.length, 'preset')} you don’t have` : ''}. This can’t be undone: to keep what’s here, cancel and export it first.
        </p>
        <div className="lesson-field">
          <span className="field-label">Goals</span>
          <div className="segmented" role="group" aria-label="Goals">
            {(
              [
                ['keep', 'Keep mine'],
                ['merge', 'Merge'],
                ['replace', 'Use the plan’s']
              ] as const
            ).map(([mode, label]) => (
              <button key={mode} type="button" className={goalsMode === mode ? 'active' : ''} aria-pressed={goalsMode === mode} onClick={() => setGoalsMode(mode)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="helper">{goalsText(goalsMode, goals, plan)}</p>
        {fresh.length > 0 && (
          <>
            <div className="lesson-field">
              <span className="field-label">Presets you don’t have</span>
              <div className="starter-preset-list">
                {fresh.map((p) => (
                  <span key={p.id} className="preset-chip">
                    {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
                    {p.title}
                  </span>
                ))}
              </div>
              <div className="segmented" role="group" aria-label="Presets you don’t have">
                {(
                  [
                    [true, 'Add them'],
                    [false, 'Leave them out']
                  ] as const
                ).map(([add, label]) => (
                  <button key={label} type="button" className={addPresets === add ? 'active' : ''} aria-pressed={addPresets === add} onClick={() => setAddPresets(add)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="helper">
              {addPresets
                ? `They go in your preset bar and their ${count(used, 'block')} on the calendar.`
                : `Your presets stay as they are, and their ${count(used, 'block')} don’t come along.`}
            </p>
          </>
        )}
        <div className="dialog-actions">
          <button className="btn" onClick={() => setPlan(null)}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => replace(fresh.length === 0 || addPresets)}>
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
