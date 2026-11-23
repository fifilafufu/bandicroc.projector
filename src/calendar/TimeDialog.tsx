import { useState } from 'react'
import { blockShades, blockVars } from '../../shared/colors'
import { minutesText, periodDates, stepPeriod, timeSpent, type TimePeriod } from '../../shared/timeSpent'
import type { BlockPreset, ClassRecord, TimeBlock } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { BackIcon, ForwardIcon } from '../components/icons'

const PERIODS: { period: TimePeriod; name: string }[] = [
  { period: 'day', name: 'Day' },
  { period: 'week', name: 'Week' },
  { period: 'month', name: 'Month' }
]

const asDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** "Friday, 20 November", "16 – 22 November", "November 2026". */
function periodLabel(period: TimePeriod, dates: string[]): string {
  const first = asDate(dates[0])
  if (period === 'day') return first.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  if (period === 'month') return first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const last = asDate(dates[dates.length - 1])
  const end = last.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
  return first.getMonth() === last.getMonth() ? `${first.getDate()} – ${end}` : `${first.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })} – ${end}`
}

/**
 * How much time each block takes: planned (every block that isn't cancelled, without its breaks) and, for tickable
 * ones, actual time from ticked started to ticked done. By day, week or month, with the daily average for longer periods.
 */
export function TimeDialog({ blocks, records, daysOff, presets, palette, beginsOn, today, onClose }: { blocks: TimeBlock[]; records: ClassRecord[]; daysOff: number[]; presets: BlockPreset[]; palette: string; beginsOn: string | null; today: string; onClose: () => void }) {
  const [period, setPeriod] = useState<TimePeriod>('day')
  const [anchor, setAnchor] = useState(today)
  const all = periodDates(period, anchor)
  const dates = all.filter((d) => !beginsOn || d >= beginsOn)
  const rows = timeSpent(blocks, records, daysOff, presets, dates)
  const days = all.length
  const planned = rows.reduce((sum, r) => sum + r.planned, 0)
  const actual = rows.reduce((sum, r) => sum + r.actual, 0)
  const anyTickable = rows.some((r) => r.tickable)
  const isNow = periodDates(period, today)[0] === all[0]
  const perDay = (minutes: number) => (period === 'day' ? null : <span className="time-avg">{minutesText(minutes / days)} a day</span>)

  return (
    <Dialog title="Time" onClose={onClose} className="dialog-time">
      <div className="time-head">
        <div className="segmented" role="group" aria-label="Period">
          {PERIODS.map((p) => (
            <button key={p.period} type="button" className={period === p.period ? 'active' : ''} aria-pressed={period === p.period} onClick={() => setPeriod(p.period)}>
              {p.name}
            </button>
          ))}
        </div>
        <div className="time-nav">
          <button className="icon-btn" onClick={() => setAnchor(stepPeriod(period, anchor, -1))} title={`Previous ${period}`} aria-label={`Previous ${period}`}>
            <BackIcon />
          </button>
          <span className="time-label">{periodLabel(period, all)}</span>
          <button className="icon-btn" onClick={() => setAnchor(stepPeriod(period, anchor, 1))} title={`Next ${period}`} aria-label={`Next ${period}`}>
            <ForwardIcon />
          </button>
          {!isNow && (
            <button className="btn btn-small" onClick={() => setAnchor(today)}>
              {period === 'day' ? 'Today' : `This ${period}`}
            </button>
          )}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="helper">No blocks in this {period}.</p>
      ) : (
        <div className="time-table" role="table" aria-label="Time per block">
          <div className="time-row time-header" role="row">
            <span role="columnheader">Block</span>
            <span role="columnheader">Planned</span>
            <span role="columnheader">Actual</span>
          </div>
          {/* The sum first, so it shows without scrolling. */}
          <div className="time-row time-total" role="row">
            <span role="cell">All blocks</span>
            <span className="time-num" role="cell">
              {minutesText(planned)}
              {perDay(planned)}
            </span>
            <span className="time-num" role="cell">
              {anyTickable ? minutesText(actual) : '—'}
              {anyTickable && perDay(actual)}
            </span>
          </div>
          {rows.map((r) => (
            <div key={r.title} className="time-row" role="row">
              <span className="time-name" role="cell">
                <span className="time-dot" style={blockVars(blockShades(r.color, palette))} aria-hidden="true" />
                {r.emoji && <span aria-hidden="true">{r.emoji}</span>}
                {r.title}
              </span>
              <span className="time-num" role="cell">
                {minutesText(r.planned)}
                {perDay(r.planned)}
              </span>
              <span className="time-num" role="cell">
                {r.tickable ? (
                  <>
                    {minutesText(r.actual)}
                    <span className="time-avg">
                      {r.done} of {r.count} done
                    </span>
                    {r.done > 0 && perDay(r.actual)}
                  </>
                ) : (
                  <span className="time-avg">no tick circle</span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="helper">Planned leaves out cancelled blocks and breaks. Actual counts blocks with a tick circle that were ticked done, from started to done (from the planned start when both were ticked at once), without breaks.</p>
    </Dialog>
  )
}
