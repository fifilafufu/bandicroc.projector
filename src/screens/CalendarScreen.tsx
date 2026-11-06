import type { Settings } from '../../shared/types'
import { WeekGrid, type TimeRange } from '../calendar/WeekGrid'

/** The weekly calendar. */
export function CalendarScreen(props: {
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
  return <WeekGrid {...props} />
}
