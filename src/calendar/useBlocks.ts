import { useEffect, useState } from 'react'
import type { CalendarBlocks, ClassRecord } from '../../shared/types'

/** The time blocks, saved presets and what was set on single classes. Every change is saved straight away. */
export function useBlocks() {
  const [data, setData] = useState<CalendarBlocks | null>(null)
  const [classes, setClasses] = useState<ClassRecord[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    Promise.all([window.api.getBlocks(), window.api.getClasses()]).then(([blocks, saved]) => {
      setClasses(saved)
      setData(blocks)
    })
  }, [])

  function change(next: CalendarBlocks) {
    setData(next)
    window.api.saveBlocks(next).then(() => setFailed(false), () => setFailed(true))
  }

  function changeClasses(next: ClassRecord[]) {
    setClasses(next)
    window.api.saveClasses(next).then(() => setFailed(false), () => setFailed(true))
  }

  return { data, change, classes, changeClasses, failed }
}
