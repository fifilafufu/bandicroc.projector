import type { CalendarView, Settings } from '../../shared/types'
import { WeekGrid, type TimeRange } from '../calendar/WeekGrid'
import { ZenDay } from '../calendar/ZenDay'

/** The calendar: the whole week, or one day in zen view. */
export function CalendarScreen({
  view,
  onViewChange,
  ...props
}: {
  view: CalendarView
  onViewChange: (view: CalendarView) => void
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  beginsOn: string | null
  onBeginsOnChange: (date: string | null) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
  palette: string
  onPaletteChange: (palette: string) => void
  onPlanImported: (settings: Settings) => void
}) {
  if (view === 'zen') return <ZenDay range={props.range} beginsOn={props.beginsOn} daysOff={props.daysOff} palette={props.palette} onShowWeek={() => onViewChange('week')} />
  return <WeekGrid {...props} onShowZen={() => onViewChange('zen')} />
}
