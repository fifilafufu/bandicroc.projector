import { useState } from 'react'
import { allPresets, countsAsLesson, layoutDay, timeLabel } from '../../shared/blocks'
import { addDays, advanceClass, classesInWeek, hasPassed, type CalendarClass } from '../../shared/classes'
import { blockColor, blockInk, goalColor } from '../../shared/colors'
import { daysLeftText, goalsInWeek, goalsToShow, goalTimeText } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { TimeBlock } from '../../shared/types'
import { hourLabel, hourMarks, weekDays } from '../../shared/week'
import { calmLine, dayStatus, skyPhase, SKY_COLORS } from '../../shared/zen'
import { BackIcon, ForwardIcon } from '../components/icons'
import { Toast } from '../components/Toast'
import { ClassDetails } from './ClassDetails'
import { ProgressCircle } from './ProgressCircle'
import { useBlocks } from './useBlocks'
import { blockName, classTitle, useNow, type TimeRange } from './WeekGrid'
import { ZenBreath } from './ZenBreath'
import { ZenScene } from './ZenScene'

interface Span {
  start: number
  end: number
}

/** Today, Tomorrow, Yesterday, or the name of the weekday. */
function dayTitle(date: string, daysFromToday: number): string {
  if (daysFromToday === 0) return 'Today'
  if (daysFromToday === 1) return 'Tomorrow'
  if (daysFromToday === -1) return 'Yesterday'
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', { weekday: 'long' })
}

/** One day of the calendar in a quiet scene, only to look at. Classes can still be opened and marked. */
export function ZenDay({ range, beginsOn, daysOff, palette, onShowWeek }: { range: TimeRange; beginsOn: string | null; daysOff: number[]; palette: string; onShowWeek: () => void }) {
  const { data, classes, changeClasses, goals, failed } = useBlocks()
  const [daysFromToday, setDaysFromToday] = useState(0)
  const [details, setDetails] = useState<CalendarClass | null>(null)
  const now = useNow()

  if (!data) return null

  const today = dayKey(now)
  const date = addDays(today, daysFromToday)
  const [year, month, day] = date.split('-').map(Number)
  const weekDates = weekDays(new Date(year, month - 1, day)).map(dayKey)
  const minuteNow = now.getHours() * 60 + now.getMinutes()
  const isToday = date === today
  const blank = beginsOn !== null && date < beginsOn
  const first = range.start * 60
  const last = range.end * 60
  const hours = hourMarks(range.start, range.end)
  const inRange = ({ start, end }: Span) => start < last && end > first

  const presets = allPresets(data.presets)
  const presetColors = new Map(presets.map((p) => [p.title, p.color]))
  const colored = (block: TimeBlock) => {
    const shown = blockColor(presetColors.get(block.title) ?? block.color, palette)
    return { '--block-color': shown, '--block-ink': blockInk(shown) }
  }
  const alertColor = goalColor(palette)
  const alertStyle = { '--block-color': alertColor, '--block-ink': blockInk(alertColor) }

  const items = blank ? [] : classesInWeek(data.blocks, classes, daysOff, weekDates).filter((c) => c.shownOn === date)
  const dayGoals = blank ? [] : goalsInWeek(goals, weekDates).filter((g) => g.goal.date === date)
  const shown = items.filter(inRange)
  const shownGoals = dayGoals.filter(inRange)
  const hidden = items.length - shown.length + dayGoals.length - shownGoals.length
  const goalKey = (id: string) => `goal:${id}`
  const lanes = layoutDay([...shown.map((c) => ({ id: c.key, start: c.start, end: c.end })), ...shownGoals.map((g) => ({ id: goalKey(g.goal.id), start: g.start, end: g.end }))])

  const position = (span: Span, id: string) => {
    const { lane, lanes: count } = lanes.get(id) ?? { lane: 0, lanes: 1 }
    return {
      '--block-day': lane / count,
      '--block-width': 1 / count,
      '--block-top': (Math.max(span.start, first) - first) / 60,
      '--block-height': (Math.min(span.end, last) - Math.max(span.start, first)) / 60
    }
  }

  const status = dayStatus(
    [
      ...items.map((c) => ({ title: classTitle(blockName(c.block), c.topic), start: c.start, end: c.end, cancelled: c.cancelled })),
      ...dayGoals.map((g) => ({ title: g.goal.title, start: g.start, end: g.end }))
    ],
    isToday ? minuteNow : null
  )
  const sky = SKY_COLORS[skyPhase(minuteNow)]
  const skyStyle = Object.fromEntries(Object.entries(sky).map(([name, color]) => [`--zen-${name}`, color])) as React.CSSProperties
  const countdowns = goalsToShow(goals, today)
  const nothing = shown.length === 0 && shownGoals.length === 0
  const nowShown = isToday && minuteNow >= first && minuteNow <= last
  const pastHours = date < today ? hours.length - 1 : isToday && minuteNow > first ? (Math.min(minuteNow, last) - first) / 60 : 0

  return (
    <section className="card week-card zen" style={skyStyle}>
      <ZenScene minute={minuteNow} />
      <div className="zen-side">
        <div className="zen-top">
          <button className="btn btn-small" onClick={onShowWeek}>
            Week
          </button>
        </div>
        <div className="zen-hero">
          <p className="zen-date">{dayLabel(date, now).replace(/^(Today|Tomorrow), /, '')}</p>
          <p className="zen-clock">{isToday ? timeLabel(minuteNow) : dayTitle(date, daysFromToday)}</p>
          <p className="zen-status" role="status">
            {status}
          </p>
          <p className="zen-line">{calmLine(date)}</p>
          <ZenBreath />
        </div>
      </div>
      <div className="zen-panel">
        <div className="zen-panel-head">
          <button className="icon-btn" onClick={() => setDaysFromToday(daysFromToday - 1)} title="Previous day" aria-label="Previous day">
            <BackIcon />
          </button>
          <h2>{dayTitle(date, daysFromToday)}</h2>
          <button className="icon-btn" onClick={() => setDaysFromToday(daysFromToday + 1)} title="Next day" aria-label="Next day">
            <ForwardIcon />
          </button>
          {!isToday && (
            <button className="btn btn-small" onClick={() => setDaysFromToday(0)}>
              Back to today
            </button>
          )}
        </div>
        {countdowns.length > 0 && (
          <div className="week-goals">
            {countdowns.map((goal) => (
              <span key={goal.id} className={`goal-pill${goal.highPriority ? ' high' : ''}`} title={[dayLabel(goal.date, now), goalTimeText(goal)].filter(Boolean).join(', ')}>
                {goal.title}
                <strong>{daysLeftText(goal.date, today)}</strong>
              </span>
            ))}
          </div>
        )}
        <div className="zen-day-scroll">
          <div className="zen-day" style={{ '--week-hours': hours.length - 1 } as React.CSSProperties}>
            <div className="week-hours">
              {hours.map((hour, i) => (
                <span key={hour} className="week-hour" style={{ '--week-row': i } as React.CSSProperties}>
                  {hourLabel(hour)}
                </span>
              ))}
            </div>
            <div className="zen-column">
              {pastHours > 0 && <div className="zen-past" style={{ '--block-height': pastHours } as React.CSSProperties} />}
              {nothing && <p className="zen-empty">{blank ? `Your calendar starts on ${dayLabel(beginsOn!, now).replace(/^(Today|Tomorrow), /, '')}` : 'A free day'}</p>}
              {shown.map((item) => {
                const { block } = item
                const note = item.cancelled ? 'cancelled' : item.moved ? 'moved' : block.date ? 'once' : null
                const circle = !item.cancelled && countsAsLesson(block, presets)
                return (
                  <div
                    key={item.key}
                    className={`block${circle ? ' has-circle' : ''}${block.date ? ' one-time' : ''}${item.cancelled ? ' cancelled' : hasPassed(date, item.end, today, minuteNow) ? ' past' : ''}`}
                    style={{ ...position(item, item.key), ...colored(block) } as React.CSSProperties}
                    role="button"
                    tabIndex={0}
                    title={`${classTitle(block.title, item.topic)}, ${timeLabel(item.start)}–${timeLabel(item.end)}${note ? `, ${note}` : ''}`}
                    onClick={() => setDetails(item)}
                    onKeyDown={(e) => e.key === 'Enter' && setDetails(item)}
                  >
                    <div className="block-body">
                      <span className="block-title">{classTitle(blockName(block), item.topic)}</span>
                      <span className="block-time">
                        {timeLabel(item.start)}–{timeLabel(item.end)}
                        {note && <span className="block-note"> · {note}</span>}
                      </span>
                    </div>
                    {circle && <ProgressCircle progress={item} name={classTitle(block.title, item.topic)} onClick={() => changeClasses(advanceClass(classes, item, new Date().toISOString()))} />}
                  </div>
                )
              })}
              {shownGoals.map((span) => (
                <div key={span.goal.id} className={`block one-time goal${hasPassed(date, span.end, today, minuteNow) ? ' past' : ''}`} style={{ ...position(span, goalKey(span.goal.id)), ...alertStyle } as React.CSSProperties} title={`${span.goal.title}, ${goalTimeText(span.goal)}, ${daysLeftText(span.goal.date, today)}`}>
                  <div className="block-body">
                    <span className="block-title">! {span.goal.title}</span>
                    <span className="block-time">{goalTimeText(span.goal)}</span>
                  </div>
                </div>
              ))}
              {nowShown && (
                <div className="week-now" style={{ '--block-day': 0, '--block-top': (minuteNow - first) / 60 } as React.CSSProperties}>
                  <span className="week-now-time">{timeLabel(minuteNow)}</span>
                  <span className="week-now-dot" />
                </div>
              )}
            </div>
          </div>
        </div>
        {hidden > 0 && <p className="helper">{hidden === 1 ? '1 block is' : `${hidden} blocks are`} outside this time range.</p>}
      </div>
      {details && <ClassDetails item={details} title={blockName(details.block)} daysOff={daysOff} marked={countsAsLesson(details.block, presets)} now={now} onClose={() => setDetails(null)} />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}
