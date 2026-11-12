import { useEffect, useState } from 'react'
import { followGoal } from '../../shared/goals'
import type { CalendarBlocks, ClassRecord, Goal } from '../../shared/types'

/** The time blocks, saved presets, what was set on single classes, and the goals. Every change is saved straight away. */
export function useBlocks() {
  const [data, setData] = useState<CalendarBlocks | null>(null)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([window.api.getBlocks(), window.api.getClasses(), window.api.getGoals()]).then(([blocks, saved, savedGoals]) => {
      setClasses(saved)
      setGoals(savedGoals)
      // Blocks saved before they followed the time of their goal catch up.
      setData({ ...blocks, blocks: savedGoals.reduce(followGoal, blocks.blocks) })
    })
  }, [])

  function change(changed: CalendarBlocks) {
    // Whether a starter set was picked stays, unless the change says otherwise.
    const next = { ...changed, presetsReady: changed.presetsReady ?? data?.presetsReady ?? false }
    setData(next)
    window.api.saveBlocks(next).then(() => setFailed(false), () => setFailed(true))
  }

  function changeClasses(next: ClassRecord[]) {
    setClasses(next)
    window.api.saveClasses(next).then(() => setFailed(false), () => setFailed(true))
  }

  function changeGoals(next: Goal[]) {
    setGoals(next)
    window.api.saveGoals(next).then(() => setFailed(false), () => setFailed(true))
  }

  return { data, change, classes, changeClasses, goals, changeGoals, failed }
}
