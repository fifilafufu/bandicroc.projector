import { useEffect, useState } from 'react'
import type { CalendarBlocks } from '../../shared/types'

/** The time blocks and saved presets. Every change is saved straight away. */
export function useBlocks() {
  const [data, setData] = useState<CalendarBlocks | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    window.api.getBlocks().then(setData)
  }, [])

  function change(next: CalendarBlocks) {
    setData(next)
    window.api.saveBlocks(next).then(() => setFailed(false), () => setFailed(true))
  }

  return { data, change, failed }
}
