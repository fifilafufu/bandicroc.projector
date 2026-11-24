import { useEffect, useState } from 'react'
import { cleanLatitude } from '../../shared/sun'
import type { CalendarView, Settings } from '../../shared/types'
import { setTestDate, setTestMinute } from '../app/dayClock'
import { WeekGrid } from '../calendar/WeekGrid'
import type { TimeRange } from '../../shared/week'
import { ZenDay, type ZenSettings } from '../calendar/ZenDay'
import { YearView } from '../calendar/YearView'
import { MonthView } from '../calendar/MonthView'

/** The calendar: the whole week, the zen view, a month or the whole year. */
export function CalendarScreen({
  view,
  onViewChange,
  zen,
  onZenChange,
  glossy = false,
  ...props
}: {
  /** The Aero theme is on (shared/finish.ts): zen draws its smooth glossy scenes. */
  glossy?: boolean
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
  // Test time and Test date last until the Calendar closes.
  useEffect(() => () => (setTestMinute(null), setTestDate(null)), [])
  /** A day clicked in the Year view: the Week view opens on its week. */
  const [weekOf, setWeekOf] = useState<string | null>(null)
  const showWeek = (date?: string) => {
    setWeekOf(date ?? null)
    onViewChange('week')
  }
  if (view === 'zen') return <ZenDay range={props.range} beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} zen={zen} glossy={glossy} onZenChange={onZenChange} onShowWeek={() => showWeek()} onShowYear={() => onViewChange('year')} onShowMonth={() => onViewChange('month')} />
  if (view === 'year') return <YearView beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} onShowWeek={showWeek} onShowMonth={() => onViewChange('month')} onShowZen={() => onViewChange('zen')} />
  if (view === 'month') return <MonthView beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} onShowWeek={showWeek} onShowYear={() => onViewChange('year')} onShowZen={() => onViewChange('zen')} />
  return <WeekGrid {...props} openOn={weekOf} latitude={cleanLatitude(zen.latitude)} onShowZen={() => onViewChange('zen')} onShowYear={() => onViewChange('year')} onShowMonth={() => onViewChange('month')} />
}
