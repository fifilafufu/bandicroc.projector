import { useState } from 'react'
import { blockShades, blockVars } from '../../shared/colors'
import { minutesText, periodDates, stepPeriod, timeSpent, type TimePeriod, type TimeRow } from '../../shared/timeSpent'
import type { BlockPreset, ClassRecord, TimeBlock } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { Help } from '../components/Help'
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

/** The Time dialog stays where one this tall (a month with three rows of cards) is centred, so it never moves. */
const CENTRED_FOR = 700

/** Past this many tickable blocks in a period, a card says "N of M done" instead of a dot per block. */
const MOST_DOTS = 33

/** "6 of 23 done", with ", 1 started" when some are started but not yet done. */
const doneText = (r: TimeRow): string => `${r.done} of ${r.count} done${r.started ? `, ${r.started} started` : ''}`

/**
 * How much time went to each block, done first: tiles for time done, blocks done and planned (all blocks, or only the
 * tickable ones), then a card per tickable block with its time done and a dot per block (filled when done), then the
 * blocks without a tick circle on one quiet Routine line. By day, week or month, with the daily average for longer periods.
 */
export function TimeDialog({ blocks, records, daysOff, presets, palette, beginsOn, today, onClose }: { blocks: TimeBlock[]; records: ClassRecord[]; daysOff: number[]; presets: BlockPreset[]; palette: string; beginsOn: string | null; today: string; onClose: () => void }) {
  const [period, setPeriod] = useState<TimePeriod>('day')
  const [anchor, setAnchor] = useState(today)
  const [plannedOf, setPlannedOf] = useState<'all' | 'tickable'>('tickable')
  const all = periodDates(period, anchor)
  const dates = all.filter((d) => !beginsOn || d >= beginsOn)
  const rows = timeSpent(blocks, records, daysOff, presets, dates)
  const tickable = rows.filter((r) => r.tickable).sort((a, b) => b.actual - a.actual || b.planned - a.planned || a.title.localeCompare(b.title))
  const routine = rows.filter((r) => !r.tickable)
  const days = all.length
  const planned = (plannedOf === 'all' ? rows : tickable).reduce((sum, r) => sum + r.planned, 0)
  const actual = tickable.reduce((sum, r) => sum + r.actual, 0)
  const done = tickable.reduce((sum, r) => sum + r.done, 0)
  const isNow = periodDates(period, today)[0] === all[0]
  const perDay = (minutes: number) => (period === 'day' ? null : `${minutesText(minutes / days)} a day`)

  return (
    <Dialog title="Time" onClose={onClose} className="dialog-time" steady={CENTRED_FOR}>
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
          {/* Kept in place, only hidden, on the period of today, so the arrows never move. */}
          <button className="btn btn-small time-now" onClick={() => setAnchor(today)} style={isNow ? { visibility: 'hidden' } : undefined} tabIndex={isNow ? -1 : undefined} aria-hidden={isNow || undefined}>
            {period === 'day' ? 'Today' : `This ${period}`}
          </button>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="helper">No blocks in this {period}.</p>
      ) : (
        <div className="time-body">
          <div className="time-tiles" aria-label="Totals">
            <div className="stat-tile">
              <span className="stat-number">{minutesText(planned)}</span>
              <span className="stat-label">
                Planned<Help>The time of the blocks planned in this {period}, without cancelled blocks and breaks. All counts every block, routines too; Tickable only the blocks with a tick circle.</Help>
              </span>
              <div className="segmented time-planned-of" role="group" aria-label="Planned for">
                {(['all', 'tickable'] as const).map((k) => (
                  <button key={k} type="button" className={plannedOf === k ? 'active' : ''} aria-pressed={plannedOf === k} onClick={() => setPlannedOf(k)} title={k === 'all' ? 'Every block, routines too' : 'Only blocks with a tick circle'}>
                    {k === 'all' ? 'All' : 'Tickable'}
                  </button>
                ))}
              </div>
            </div>
            <div className="stat-tile">
              <span className="stat-number">{minutesText(actual)}</span>
              <span className="stat-label">
                Time done<Help>Blocks with a tick circle that were ticked done, from started to done (from the planned start when both were ticked at once), without breaks.</Help>
              </span>
              {actual > 0 && perDay(actual) && <span className="stat-note">{perDay(actual)}</span>}
            </div>
            <div className="stat-tile">
              <span className="stat-number">{done}</span>
              <span className="stat-label">Blocks done</span>
              {done > 0 && <span className="stat-note">ticked done</span>}
            </div>
          </div>
          {tickable.length > 0 && (
            <div className="time-cards">
              {tickable.map((r) => {
                const all = r.count > 0 && r.done === r.count
                return (
                  <div key={r.title} className="time-card" style={blockVars(blockShades(r.color, palette))}>
                    <span className="time-name">
                      {r.emoji && <span aria-hidden="true">{r.emoji}</span>}
                      {r.title}
                    </span>
                    <span className="time-done">{minutesText(r.actual)}</span>
                    <span className="time-avg time-avg-parts">
                      <span className="time-avg-part">of {minutesText(r.planned)} planned</span>
                      {period !== 'day' && r.done > 0 && <span className="time-avg-part">· {perDay(r.actual)}</span>}
                    </span>
                    {r.count <= MOST_DOTS ? (
                      <span className="time-dots" role="img" aria-label={doneText(r)} title={doneText(r)}>
                        {Array.from({ length: r.count }, (_, i) => (
                          <span key={i} className={i < r.done ? 'done' : i < r.done + r.started ? 'started' : ''} />
                        ))}
                      </span>
                    ) : (
                      <span className="time-avg">{doneText(r)}</span>
                    )}
                    {all && <span className="time-chip">{r.count === 1 ? 'done' : `all ${r.count} done`}</span>}
                  </div>
                )
              })}
            </div>
          )}
          {routine.length > 0 && (
            <p className="time-routine">
              <span className="time-routine-label">
                Routine<Help>The blocks without a tick circle, with the time planned for them.</Help>
              </span>
              {routine.map((r) => (
                <span key={r.title} className="time-routine-item">
                  {r.emoji && <span aria-hidden="true">{r.emoji} </span>}
                  {r.title} {minutesText(r.planned)}
                </span>
              ))}
            </p>
          )}
        </div>
      )}
    </Dialog>
  )
}
