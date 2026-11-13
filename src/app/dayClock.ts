import { useEffect, useState } from 'react'
import { sunClock } from '../../shared/sun'

/**
 * Test time and Test date (dev only, never saved), shared by the Week and Zen views and the day themes.
 * The time moves "now" in the calendar; the date moves only the sun (shared/sun.ts), not the calendar's days.
 * Both are cleared when the Calendar closes.
 */
let testMinute: number | null = null
let testDate: Date | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())

export function setTestMinute(minute: number | null): void {
  if (minute === testMinute) return
  testMinute = minute
  tell()
}

export function setTestDate(date: Date | null): void {
  if (date?.getTime() === testDate?.getTime()) return
  testDate = date
  tell()
}

const realMinute = (): number => {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

/** The test values as they change, and a tick every 15 seconds for the real time. */
export function useTestClock(): { testMinute: number | null; testDate: Date | null } {
  const [, setTick] = useState(0)
  useEffect(() => {
    const update = () => setTick((n) => n + 1)
    listeners.add(update)
    const timer = setInterval(update, 15_000)
    return () => {
      listeners.delete(update)
      clearInterval(timer)
    }
  }, [])
  return { testMinute, testDate }
}

/** The minute day themes follow: on the sun clock of the (test) date at `latitude`. */
export function useDayMinute(latitude: number): number {
  const { testMinute: minute, testDate: date } = useTestClock()
  return sunClock(latitude, minute ?? realMinute(), date ?? new Date())
}

/** The time, updated as each minute starts. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wait = () => {
      timer = setTimeout(() => {
        setNow(new Date())
        wait()
      }, 60000 - (Date.now() % 60000))
    }
    wait()
    return () => clearTimeout(timer)
  }, [])
  return now
}
