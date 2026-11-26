import { useEffect, useState } from 'react'
import { cleanLatitude } from '../../shared/sun'
import type { CalendarView, Settings } from '../../shared/types'
import { setTestDate, setTestMinute } from '../app/dayClock'
import { WeekGrid } from '../calendar/WeekGrid'
import type { TimeRange } from '../../shared/week'
import { ZenDay, type ZenSettings } from '../calendar/ZenDay'
import { YearView } from '../calendar/YearView'
import { MonthView } from '../calendar/MonthView'
import { focusHides } from '../../shared/focus'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { pressed } from '../app/shortcuts'

/** The calendar: the whole week, the zen view, a month or the whole year. */
export function CalendarScreen({
  focus = 0,
  view,
  onViewChange,
  zen,
  onZenChange,
  glossy = false,
  ...props
}: {
  /** The Aero theme is on (shared/finish.ts): zen draws its smooth glossy scenes. */
  glossy?: boolean
  /** How many lone Shift presses hide parts of the Week or Zen view (shared/focus.ts). */
  focus?: number
  view: CalendarView
  onViewChange: (view: CalendarView) => void
  zen: ZenSettings
  onZenChange: (patch: Partial<ZenSettings>) => void
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  beginsOn: string | null
  onBeginsOnChange: (date: string | null) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
  hideDaysOff: boolean
  onHideDaysOffChange: (hide: boolean) => void
  palette: string
  onPaletteChange: (palette: string) => void
  onPlanImported: (settings: Settings) => void
}) {
  // The Zen / Week key (Z unless changed in Settings) switches between them, also while Shift has hidden their buttons.
  useWindowKeys((e) => {
    if ((view !== 'week' && view !== 'zen') || isTyping(e) || dialogOpen() || document.querySelector('.tour') || !pressed(e, 'zenWeek')) return
    e.preventDefault()
    if (view === 'zen') showWeek()
    else onViewChange('zen')
  })
  // Test time and Test date last until the Calendar closes.
  useEffect(() => () => (setTestMinute(null), setTestDate(null)), [])
  /** A day clicked in the Year view: the Week view opens on its week. */
  const [weekOf, setWeekOf] = useState<string | null>(null)
  const showWeek = (date?: string) => {
    setWeekOf(date ?? null)
    onViewChange('week')
  }
  if (view === 'zen') return <ZenDay hides={focusHides(focus, 'zen', zen)} range={props.range} beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} zen={zen} glossy={glossy} onZenChange={onZenChange} onShowWeek={() => showWeek()} onShowYear={() => onViewChange('year')} onShowMonth={() => onViewChange('month')} />
  if (view === 'year') return <YearView beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} onShowWeek={showWeek} onShowMonth={() => onViewChange('month')} onShowZen={() => onViewChange('zen')} />
  if (view === 'month') return <MonthView beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} onShowWeek={showWeek} onShowYear={() => onViewChange('year')} onShowZen={() => onViewChange('zen')} />
  return <WeekGrid {...props} hides={focusHides(focus, 'week', zen)} shiftHides={zen.weekShiftHides} onShiftHidesChange={(weekShiftHides) => onZenChange({ weekShiftHides })} openOn={weekOf} latitude={cleanLatitude(zen.latitude)} onShowZen={() => onViewChange('zen')} onShowYear={() => onViewChange('year')} onShowMonth={() => onViewChange('month')} />
}
