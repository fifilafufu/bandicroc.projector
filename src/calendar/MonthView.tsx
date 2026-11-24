import { useEffect, useMemo, useRef, useState } from 'react'
import { addDays } from '../../shared/classes'
import { blockShades, blockVars, goalColor } from '../../shared/colors'
import { timeLabel } from '../../shared/clock'
import { dayKey } from '../../shared/lessons'
import { weekDays, weekdayAt, weekdayOf } from '../../shared/week'
import { monthOf, stepMonth, yearDashes, type YearDash } from '../../shared/year'
import { useNow } from '../app/dayClock'
import { Toast } from '../components/Toast'
import { BackIcon, ForwardIcon } from '../components/icons'
import { TimeDialog } from './TimeDialog'
import { useBlocks } from './useBlocks'

/** Height of one block line in a day, with the gap under it, and of the date and "+N more" lines. */
const CHIP_HEIGHT = 21
const DAY_CHROME = 52
const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const asDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** The weeks a month like 2026-11 touches, each seven dates from the day weeks start on. */
function monthWeeks(month: string): string[][] {
  const first = dayKey(weekDays(asDate(`${month}-01`))[0])
  const weeks: string[][] = []
  for (let start = first; monthOf(start) <= month || weeks.length === 0; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)))
    if (monthOf(addDays(start, 7)) > month) break
  }
  return weeks
}

/**
 * One month as weeks of days, as in most calendar apps: each day lists its key dates and blocks (time and name, in
 * the block's colour; filled when done or without a tick circle, outlined while a tickable one isn't done). Read-only;
 * a click on a day opens its week.
 */
export function MonthView({ beginsOn, daysOff, palette, onShowWeek, onShowYear, onShowZen }: { beginsOn: string | null; daysOff: number[]; palette: string; onShowWeek: (date?: string) => void; onShowYear: () => void; onShowZen: () => void }) {
  const { data, classes, goals, failed } = useBlocks(daysOff)
  const today = dayKey(useNow())
  const [month, setMonth] = useState(monthOf(today))
  const [showingTime, setShowingTime] = useState(false)
  const weeks = useMemo(() => monthWeeks(month), [month])
  // A day lists as many blocks as fit in its height; the rest are "+N more", which opens the week.
  const grid = useRef<HTMLDivElement>(null)
  const [fits, setFits] = useState(4)
  useEffect(() => {
    const day = grid.current?.querySelector('.mview-day')
    if (!day) return
    const measure = () => setFits(Math.max(1, Math.floor((day.clientHeight - DAY_CHROME) / CHIP_HEIGHT)))
    const observer = new ResizeObserver(measure)
    observer.observe(day)
    return () => observer.disconnect()
  }, [weeks, data])
  const days = useMemo(() => (data ? yearDashes(data.blocks, classes, daysOff, data.presets, weeks.flat(), beginsOn) : new Map<string, YearDash[]>()), [data, classes, daysOff, weeks, beginsOn])
  if (!data) return null

  const keyStyle = blockVars(goalColor(palette))
  const title = asDate(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

  return (
    <section className="card week-card mview-card">
      <div className="week-head">
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setMonth(stepMonth(month, -1))} title="Previous month" aria-label="Previous month">
            <BackIcon />
          </button>
          <button className="icon-btn" onClick={() => setMonth(stepMonth(month, 1))} title="Next month" aria-label="Next month">
            <ForwardIcon />
          </button>
          <div>
            <h2>Month</h2>
            <p className="helper">{title}</p>
          </div>
          {month !== monthOf(today) && (
            <button className="btn btn-small" onClick={() => setMonth(monthOf(today))}>
              Today
            </button>
          )}
        </div>
        <div className="week-range">
          <button className="btn week-days-off" onClick={() => setShowingTime(true)} title="How much time each block takes, planned and actual">
            Time
          </button>
          <button className="btn week-days-off" onClick={() => onShowWeek()} title="The week, hour by hour">
            Week
          </button>
          <button className="btn week-days-off" onClick={onShowYear} title="The whole year at a glance">
            Year
          </button>
          <button className="btn week-days-off" onClick={onShowZen} title="Just one day, in a quiet scene">
            Zen
          </button>
        </div>
      </div>
      <div className="mview-scroll">
        <div ref={grid} className="mview-grid" role="grid" aria-label={title} style={{ '--month-weeks': weeks.length } as React.CSSProperties}>
          {Array.from({ length: 7 }, (_, place) => (
            <span key={place} className="mview-weekday" role="columnheader">
              {WEEKDAY_SHORT[weekdayAt(place)]}
            </span>
          ))}
          {weeks.flat().map((date) => {
            const chips = days.get(date) ?? []
            const keys = goals.filter((g) => g.date === date)
            const blank = beginsOn !== null && date < beginsOn
            const className = ['mview-day', monthOf(date) !== month && 'other', daysOff.includes(weekdayOf(date)) && 'off', date === today && 'today', blank && 'blank'].filter(Boolean).join(' ')
            const label = asDate(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
            const all = chips.length + keys.length
            const shown = all <= fits + 1 ? chips.length : Math.max(0, fits - keys.length)
            return (
              <button key={date} role="gridcell" className={className} onClick={() => onShowWeek(date)} title={`${label} · open its week`}>
                <span className="mview-date">{date.endsWith('-01') ? asDate(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : Number(date.slice(8))}</span>
                {keys.map((g) => (
                  <span key={g.id} className="mview-chip key" style={keyStyle} title={`Key date: ${g.title}`}>
                    ! {g.title}
                  </span>
                ))}
                {!blank &&
                  chips.slice(0, shown).map((c) => (
                    <span key={c.key} className={`mview-chip${c.tickable && !c.done ? ' hollow' : ''}`} style={blockVars(blockShades(c.color, palette))} title={`${c.title} ${timeLabel(c.start)}–${timeLabel(c.end)}${c.done ? ', done' : ''}`}>
                      <span className="mview-chip-time">{timeLabel(c.start)}</span>
                      {c.emoji && <span aria-hidden="true">{c.emoji}</span>}
                      <span className="mview-chip-name">{c.title}</span>
                      {c.done && <span aria-label="done">✓</span>}
                    </span>
                  ))}
                {!blank && chips.length > shown && <span className="mview-more">+{chips.length - shown} more</span>}
              </button>
            )
          })}
        </div>
      </div>
      {showingTime && <TimeDialog blocks={data.blocks} records={classes} daysOff={daysOff} presets={data.presets} palette={palette} beginsOn={beginsOn} today={today} onClose={() => setShowingTime(false)} />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}
