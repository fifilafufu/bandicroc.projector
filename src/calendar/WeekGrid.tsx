import { dayKey } from '../../shared/lessons'
import { hourLabel, hourMarks, weekDays, weekLabel } from '../../shared/week'

const ALL_HOURS = hourMarks(0, 24)

export interface TimeRange {
  start: number
  end: number
}

/** The week with today in it, one row per hour of `range`. Empty time is free time. */
export function WeekGrid({ range, onRangeChange }: { range: TimeRange; onRangeChange: (range: TimeRange) => void }) {
  const now = new Date()
  const days = weekDays(now)
  const today = dayKey(now)
  const hours = hourMarks(range.start, range.end)

  return (
    <section className="card">
      <div className="week-head">
        <div>
          <h2>This week</h2>
          <p className="helper">{weekLabel(days)}</p>
        </div>
        <div className="week-range">
          <label className="lesson-field">
            <span className="field-label">From</span>
            <HourSelect value={range.start} hours={ALL_HOURS.filter((h) => h < range.end)} onChange={(start) => onRangeChange({ ...range, start })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">To</span>
            <HourSelect value={range.end} hours={ALL_HOURS.filter((h) => h > range.start)} onChange={(end) => onRangeChange({ ...range, end })} />
          </label>
        </div>
      </div>
      <div className="week-scroll">
        <div className="week" style={{ '--week-hours': hours.length - 1 } as React.CSSProperties}>
          <span />
          {days.map((day) => (
            <div key={dayKey(day)} className={`week-day${dayKey(day) === today ? ' today' : ''}`}>
              <span className="week-day-name">{day.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
              <span className="week-day-number">{day.getDate()}</span>
            </div>
          ))}
          <div className="week-hours">
            {hours.map((hour, i) => (
              <span key={hour} className="week-hour" style={{ '--week-row': i } as React.CSSProperties}>
                {hourLabel(hour)}
              </span>
            ))}
          </div>
          {days.map((day) => (
            <div key={dayKey(day)} className={`week-column${dayKey(day) === today ? ' today' : ''}`} />
          ))}
        </div>
      </div>
    </section>
  )
}

function HourSelect({ value, hours, onChange }: { value: number; hours: number[]; onChange: (hour: number) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {hours.map((hour) => (
        <option key={hour} value={hour}>
          {hourLabel(hour)}
        </option>
      ))}
    </select>
  )
}
