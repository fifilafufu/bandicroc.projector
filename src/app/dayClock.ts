import { useEffect, useState } from 'react'
import { sunClock } from '../../shared/sun'
import { clockNow, fromWall } from '../../shared/clock'

/**
 * Test time and Test date (dev mode only, never saved), shared by the Week and Zen views and the day themes.
 * The time moves "now" in the calendar; the date moves only the sun (shared/sun.ts), not the calendar's days.
 * Both are cleared when the Calendar closes.
 */
let testMinute: number | null = null
let testDate: Date | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())

let devMode = false

/** Dev mode on or off (from settings). Off also puts the clock back to the real time. */
export function setDevMode(on: boolean): void {
  if (on === devMode) return
  devMode = on
  if (!on) {
    testMinute = null
    testDate = null
  }
  tell()
}

/** Whether dev mode is on, kept up to date. */
export function useDevMode(): boolean {
  const [, setTick] = useState(0)
  useEffect(() => {
    const update = () => setTick((n) => n + 1)
    listeners.add(update)
    return () => void listeners.delete(update)
  }, [])
  return devMode
}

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
  const now = clockNow()
  return now.getHours() * 60 + now.getMinutes()
}

/**
 * The moment a tick is stamped with: now, or today at the Test time while one is set, so ticks made
 * in dev mode match the "now" the calendar shows.
 */
export function tickStamp(): string {
  if (testMinute === null) return new Date().toISOString()
  const wall = clockNow()
  wall.setHours(Math.floor(testMinute / 60), testMinute % 60, 0, 0)
  return new Date(fromWall(wall)).toISOString()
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
  return sunClock(latitude, minute ?? realMinute(), date ?? clockNow())
}

/** The time on the app's clock (its time zone, as a wall date), updated as each minute starts. */
export function useNow(): Date {
  const [now, setNow] = useState(clockNow)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wait = () => {
      timer = setTimeout(() => {
        setNow(clockNow())
        wait()
      }, 60000 - (Date.now() % 60000))
    }
    wait()
    return () => clearTimeout(timer)
  }, [])
  return now
}
