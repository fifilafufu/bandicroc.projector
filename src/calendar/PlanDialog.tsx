import { useState } from 'react'
import type { PlanFile } from '../../shared/plan'
import { newPresets, planWithMyPresets, sameName } from '../../shared/presets'
import { planGoals, type PlanGoalsMode } from '../../shared/goals'
import type { BlockPreset, Goal, Settings } from '../../shared/types'
import { Dialog } from '../components/Dialog'

type PresetsMode = 'all' | 'none' | 'pick'

const count = (n: number, name: string): string => (n === 1 ? `1 ${name}` : `${n} ${name}s`)
const KEY_DATE = 'key date'

/** What the chosen goals option does, with the counts. */
function goalsText(mode: PlanGoalsMode, mine: Goal[], plan: PlanFile): string {
  if (mode === 'keep') return `Your ${count(mine.length, KEY_DATE)} stay as they are; the plan’s key dates are left out.`
  if (mode === 'replace') return `Your ${count(mine.length, KEY_DATE)} go and the plan’s ${count(plan.goals.length, KEY_DATE)} come in.`
  const added = planGoals([], plan.goals, mine, 'merge').goals.length - mine.length
  return `Your ${count(mine.length, KEY_DATE)} stay and the plan adds ${count(added, KEY_DATE)} you don’t have. A key date with the same name and date counts once.`
}

/** Takes the whole calendar to another PC, as a file. */
export function PlanDialog({ presets, goals, onImported, onClose }: { presets: BlockPreset[]; goals: Goal[]; onImported: (settings: Settings) => void; onClose: () => void }) {
  const [plan, setPlan] = useState<PlanFile | null>(null)
  // What happens to my goals: they stay unless I choose otherwise.
  const [goalsMode, setGoalsMode] = useState<PlanGoalsMode>('keep')
  /** Which of the plan's presets I don't have come along (with their blocks): all, none, or the ones I pick. */
  const [addPresets, setAddPresets] = useState<PresetsMode>('all')
  /** In Pick: the ids of the plan's new presets I leave out. */
  const [leftOut, setLeftOut] = useState<string[]>([])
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
      const add = addPresets === 'all' ? true : addPresets === 'none' ? false : picked.map((p) => p.id)
      const incoming = planWithMyPresets(plan!, presets, add)
      const result = planGoals(incoming.calendar.blocks, plan!.goals, goals, goalsMode)
      onImported(await window.api.applyPlan({ ...incoming, goals: result.goals, calendar: { ...incoming.calendar, blocks: result.blocks } }))
    } catch {
      setPlan(null)
      setProblem('Couldn’t import the plan.')
    }
  }

  const fresh = plan ? newPresets(plan, presets) : []
  const blocksOf = (some: BlockPreset[]) => (plan ? plan.calendar.blocks.filter((b) => some.some((p) => sameName(p.title, b.title))).length : 0)
  const used = blocksOf(fresh)
  const picked = fresh.filter((p) => !leftOut.includes(p.id))
  const toggle = (id: string) => setLeftOut(leftOut.includes(id) ? leftOut.filter((x) => x !== id) : [...leftOut, id])

  if (plan) {
    return (
      <Dialog title="Replace your calendar?" onClose={onClose}>
        <p className="helper">
          This plan has {count(plan.calendar.blocks.length, 'block')} and {count(plan.goals.length, KEY_DATE)}. It replaces the blocks on this calendar, with their topics and done marks, and its colours, days off, time range and start date. Your presets stay{fresh.length > 0 ? `; below you choose whether to add the plan’s ${count(fresh.length, 'preset')} you don’t have` : ''}. This can’t be undone: to keep what’s here, cancel and export it first.
        </p>
        <div className="lesson-field">
          <span className="field-label">Key dates</span>
          <div className="segmented" role="group" aria-label="Key dates">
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
              <div className={`starter-preset-list${addPresets === 'pick' ? ' starter-grid' : ''}`}>
                {fresh.map((p) =>
                  addPresets === 'pick' ? (
                    <button key={p.id} type="button" className="preset-chip" aria-pressed={!leftOut.includes(p.id)} onClick={() => toggle(p.id)}>
                      {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
                      {p.title}
                    </button>
                  ) : (
                    <span key={p.id} className="preset-chip">
                      {p.emoji && <span aria-hidden="true">{p.emoji}</span>}
                      {p.title}
                    </span>
                  )
                )}
              </div>
              <div className="segmented" role="group" aria-label="Presets you don’t have">
                {(
                  [
                    ['all', 'Add them'],
                    ['pick', 'Pick'],
                    ['none', 'Leave them out']
                  ] as const
                ).map(([mode, label]) => (
                  <button key={mode} type="button" className={addPresets === mode ? 'active' : ''} aria-pressed={addPresets === mode} onClick={() => setAddPresets(mode)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <p className="helper">
              {addPresets === 'all'
                ? `They go in your preset bar and their ${count(used, 'block')} on the calendar.`
                : addPresets === 'none'
                  ? `Your presets stay as they are, and their ${count(used, 'block')} don’t come along.`
                  : `Click a preset to leave it out. ${count(picked.length, 'preset')} with ${count(blocksOf(picked), 'block')} come in; the ones left out and their ${count(used - blocksOf(picked), 'block')} don’t.`}
            </p>
          </>
        )}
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
