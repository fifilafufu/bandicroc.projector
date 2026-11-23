import { timeLabel } from '../../shared/blocks'
import { moonSky } from '../../shared/moon'
import { sunTimes } from '../../shared/sun'
import { setTestDate, setTestMinute, useDevMode, useTestClock } from '../app/dayClock'

/** Day of the year, 1 to 365, and back to a date this year (at noon, so summer time is that day's). */
const dayOfYear = (date: Date): number => Math.min(365, Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime() - new Date(date.getFullYear(), 0, 0, 12).getTime()) / 86_400_000))
const dateOfDay = (day: number): Date => new Date(new Date().getFullYear(), 0, day, 12)

/**
 * Test time and Test date, only in dev mode (typed in Settings: DEV.MODE.NOW, and DEV.MODE.GONE to hide it). The
 * time moves "now"; the date moves only the sun (scenes and day themes). Never saved.
 */
export function TestClock({ now, latitude }: { now: Date; latitude: number }) {
  const dev = useDevMode()
  const { testMinute, testDate } = useTestClock()
  if (!dev) return null
  const minute = testMinute ?? now.getHours() * 60 + now.getMinutes()
  const date = testDate ?? now
  const sun = sunTimes(date, latitude)
  const moon = moonSky(date, minute, latitude)
  return (
    <div className="zen-dev" title="Dev mode: type DEV.MODE.GONE in Settings to hide this. Not saved.">
      <label className="zen-dev-row">
        <span className="field-label">Test time</span>
        <input type="range" min={0} max={1439} step={5} value={minute} onChange={(e) => setTestMinute(Number(e.target.value))} />
        <strong>{timeLabel(minute)}</strong>
      </label>
      <label className="zen-dev-row">
        <span className="field-label">Test date</span>
        <input type="range" min={1} max={365} step={1} value={dayOfYear(date)} onChange={(e) => setTestDate(dateOfDay(Number(e.target.value)))} />
        <strong>{date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</strong>
      </label>
      <div className="zen-dev-row">
        <span className="helper">
          Sunrise {timeLabel(sun.sunrise)} · sunset {timeLabel(sun.sunset)} · moon {Math.round(moon.lit * 100)}% {moon.waxing ? 'waxing' : 'waning'}, {moon.up ? 'up' : 'down'}
        </span>
        <button className="btn btn-small" onClick={() => (setTestMinute(null), setTestDate(null))} disabled={testMinute === null && testDate === null}>
          Real time
        </button>
      </div>
    </div>
  )
}
