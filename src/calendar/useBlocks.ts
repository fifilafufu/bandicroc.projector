import { useContext, useEffect, useState } from 'react'
import { followGoal } from '../../shared/goals'
import { dayKey } from '../../shared/lessons'
import type { CalendarBlocks, ClassRecord, Goal } from '../../shared/types'
import { CalendarFiles, fillPinnedFolders } from './files'

/**
 * The time blocks, saved presets, what was set on single classes, and the goals. Every change is saved straight away.
 * On opening, files added to pinned folders go on the next free classes.
 */
export function useBlocks(daysOff: number[]) {
  const { mainFolder } = useContext(CalendarFiles)
  const [data, setData] = useState<CalendarBlocks | null>(null)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [goals, setGoals] = useState<Goal[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([window.api.getBlocks(), window.api.getClasses(), window.api.getGoals()]).then(([blocks, saved, savedGoals]) => {
      setClasses(saved)
      setGoals(savedGoals)
      // Blocks saved before they followed the time of their goal catch up.
      const shown = savedGoals.reduce(followGoal, blocks.blocks)
      setData({ ...blocks, blocks: shown })
      fillPinnedFolders(mainFolder, shown, saved, daysOff, dayKey(new Date())).then((filled) => {
        if (filled !== saved) changeClasses(filled)
      })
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
