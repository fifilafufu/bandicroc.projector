import { useMemo, useState } from 'react'
import { blockShades, blockVars, goalColor } from '../../shared/colors'
import { timeLabel } from '../../shared/clock'
import { dayKey } from '../../shared/lessons'
import { weekdayOf, weekPlace } from '../../shared/week'
import { minutesText } from '../../shared/timeSpent'
import { monthDates, monthOf, stepMonth, WEEKDAY_NAMES, yearDashes, yearMonths, yearOverview, type YearDash, type YearOverview } from '../../shared/year'
import { useNow } from '../app/dayClock'
import { Toast } from '../components/Toast'
import { BackIcon, BackTwiceIcon, ForwardIcon, ForwardTwiceIcon } from '../components/icons'
import { TimeDialog } from './TimeDialog'
import { useBlocks } from './useBlocks'

/** Most dashes a day shows; the rest are a "+N". */
const MAX_DASHES = 12
/** The weekday letters, 0 for Monday. */
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
/** Months are rows of day cells lined up by weekday: up to 6 days before the 1st and 31 days. */
const COLUMNS = 37

const asDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const monthName = (month: string, options: Intl.DateTimeFormatOptions) => asDate(`${month}-01`).toLocaleDateString('en-GB', options)

/**
 * The whole year at a glance: twelve months from the one it opens on, each day a cell with its blocks as short
 * dashes in their colours (filled when ticked done, hollow while a tickable one isn't). Read-only; a click on a day
 * opens its week.
 */
export function YearView({ beginsOn, daysOff, palette, onShowWeek, onShowMonth, onShowZen }: { beginsOn: string | null; daysOff: number[]; palette: string; onShowWeek: (date?: string) => void; onShowMonth: () => void; onShowZen: () => void }) {
  const { data, classes, goals, failed } = useBlocks(daysOff)
  const now = useNow()
  const today = dayKey(now)
  const [first, setFirst] = useState(monthOf(today))
  const [showingTime, setShowingTime] = useState(false)
  const months = yearMonths(first)
  const dates = useMemo(() => months.flatMap(monthDates), [first])
  const days = useMemo(() => (data ? yearDashes(data.blocks, classes, daysOff, data.presets, dates, beginsOn) : new Map<string, YearDash[]>()), [data, classes, daysOff, dates, beginsOn])
  const overview = useMemo(() => (data ? yearOverview(data.blocks, classes, daysOff, data.presets, goals, dates, beginsOn, today) : null), [data, classes, daysOff, goals, dates, beginsOn, today])
  if (!data || !overview) return null

  const keyDates = new Map<string, string[]>()
  for (const g of goals) keyDates.set(g.date, [...(keyDates.get(g.date) ?? []), g.title])
  const keyStyle = blockVars(goalColor(palette))
  const last = months[months.length - 1]
  const range = first.slice(0, 4) === last.slice(0, 4) ? `${monthName(first, { month: 'long' })} – ${monthName(last, { month: 'long', year: 'numeric' })}` : `${monthName(first, { month: 'long', year: 'numeric' })} – ${monthName(last, { month: 'long', year: 'numeric' })}`

  return (
    <section className="card week-card year-card">
      <div className="week-head">
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setFirst(stepMonth(first, -12))} title="Previous year" aria-label="Previous year">
            <BackTwiceIcon />
          </button>
          <button className="icon-btn" onClick={() => setFirst(stepMonth(first, -1))} title="Previous month" aria-label="Previous month">
            <BackIcon />
          </button>
          <button className="icon-btn" onClick={() => setFirst(stepMonth(first, 1))} title="Next month" aria-label="Next month">
            <ForwardIcon />
          </button>
          <button className="icon-btn" onClick={() => setFirst(stepMonth(first, 12))} title="Next year" aria-label="Next year">
            <ForwardTwiceIcon />
          </button>
          <div>
            <h2>Year</h2>
            <p className="helper" title={range}>
              {range}
            </p>
          </div>
          {first !== monthOf(today) && (
            <button className="btn btn-small" onClick={() => setFirst(monthOf(today))}>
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
          <button className="btn week-days-off" onClick={onShowMonth} title="The month, day by day">
            Month
          </button>
          <button className="btn week-days-off" onClick={onShowZen} title="Just one day, in a quiet scene">
            Zen
          </button>
        </div>
      </div>
      <div className="year-scroll">
        <div className="year-grid" style={{ '--year-columns': COLUMNS } as React.CSSProperties} role="grid" aria-label="Year">
          {months.map((month, row) => {
            const monthDays = monthDates(month)
            const before = weekPlace(weekdayOf(monthDays[0]))
            return (
              <div key={month} className="year-row" role="row">
                <span className="year-month" role="rowheader">
                  {monthName(month, { month: 'short' })}
                  {(row === 0 || month.endsWith('-01')) && <span className="year-month-year">{month.slice(0, 4)}</span>}
                </span>
                {monthDays.map((date, i) => {
                  const weekday = weekdayOf(date)
                  const dashes = days.get(date) ?? []
                  const keys = keyDates.get(date)
                  const blank = beginsOn !== null && date < beginsOn
                  const off = daysOff.includes(weekday)
                  const label = asDate(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
                  const title = [label, ...(keys ?? []).map((k) => `Key date: ${k}`), ...dashes.map((d) => `${d.emoji ? `${d.emoji} ` : ''}${d.title} ${timeLabel(d.start)}–${timeLabel(d.end)}${d.done ? ', done' : ''}`)].join('\n')
                  const className = ['year-day', date === today && 'today', off && 'off', blank && 'blank', weekPlace(weekday) === 0 && 'week-first'].filter(Boolean).join(' ')
                  return (
                    <button key={date} role="gridcell" className={className} style={{ gridColumn: before + i + 2 }} title={title} onClick={() => onShowWeek(date)}>
                      <span className="year-day-head">
                        <span className="year-day-number">{Number(date.slice(8))}</span>
                        <span className="year-day-letter">{LETTERS[weekday]}</span>
                        {keys && !blank && (
                          <span className="year-key" style={keyStyle} aria-label="Key date">
                            !
                          </span>
                        )}
                      </span>
                      {!blank && dashes.length > 0 && (
                        <span className="year-dashes">
                          {dashes.slice(0, MAX_DASHES).map((d) => (
                            <span key={d.key} className={`year-dash${d.tickable && !d.done ? ' hollow' : ''}`} style={blockVars(blockShades(d.color, palette))} />
                          ))}
                          {dashes.length > MAX_DASHES && <span className="year-more">+{dashes.length - MAX_DASHES}</span>}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>
      <OverviewTiles overview={overview} />
      {showingTime && <TimeDialog blocks={data.blocks} records={classes} daysOff={daysOff} presets={data.presets} palette={palette} beginsOn={beginsOn} today={today} onClose={() => setShowingTime(false)} />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}

/** Whole hours for big numbers, minutes under an hour. */
const hoursText = (minutes: number) => (minutes < 60 ? `${Math.round(minutes)} min` : `${Math.round(minutes / 60)} h`)

/** Plain facts about the months shown, each a stat tile; a dash where there is nothing to count. */
function OverviewTiles({ overview: o }: { overview: YearOverview }) {
  const nextKey = o.nextKeyDate && `Next: ${o.nextKeyDate.title}, ${asDate(o.nextKeyDate.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
  const tiles: { label: string; value: string; note?: string | null; title?: string }[] = [
    { label: 'Most active month', value: o.busiestMonth ? monthName(o.busiestMonth.month, { month: 'short' }) : '—', note: o.busiestMonth && `${hoursText(o.busiestMonth.minutes)} planned`, title: o.busiestMonth ? `${monthName(o.busiestMonth.month, { month: 'long', year: 'numeric' })}: ${minutesText(o.busiestMonth.minutes)} planned` : undefined },
    { label: 'Most active weekday', value: o.busiestWeekday ? WEEKDAY_NAMES[o.busiestWeekday.weekday].slice(0, 3) : '—', note: o.busiestWeekday && `${hoursText(o.busiestWeekday.minutes)} planned`, title: o.busiestWeekday ? `${WEEKDAY_NAMES[o.busiestWeekday.weekday]}s: ${minutesText(o.busiestWeekday.minutes)} planned` : undefined },
    { label: 'Most-done block', value: o.mostDone ? String(o.mostDone.done) : '—', note: o.mostDone && `${o.mostDone.emoji ? `${o.mostDone.emoji} ` : ''}${o.mostDone.title} done` },
    { label: 'Hours planned', value: o.planned ? hoursText(o.planned) : '—', title: o.planned ? minutesText(o.planned) : undefined },
    { label: 'Hours done', value: o.done ? hoursText(o.done) : '—', title: o.done ? minutesText(o.done) : undefined },
    { label: 'Key dates', value: o.keyDates ? String(o.keyDates) : '—', note: nextKey }
  ]
  return (
    <div className="year-tiles" aria-label="Overview">
      {tiles.map((t) => (
        <div key={t.label} className="stat-tile" title={t.title}>
          <span className="stat-number">{t.value}</span>
          <span className="stat-label">{t.label}</span>
          {t.note && <span className="stat-note">{t.note}</span>}
        </div>
      ))}
    </div>
  )
}
