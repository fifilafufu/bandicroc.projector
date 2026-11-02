import { useCallback, useEffect, useRef, useState } from 'react'

/** True after `ms` without a call to `wake` — used to fade the floating viewer toolbar. */
export function useIdle(ms: number): [idle: boolean, wake: () => void] {
  const [idle, setIdle] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const wake = useCallback(() => {
    setIdle(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setIdle(true), ms)
  }, [ms])
  useEffect(() => {
    wake()
    return () => clearTimeout(timer.current)
  }, [wake])
  return [idle, wake]
}
