/** The seven days of the week that `date` is in, Monday first. */
export function weekDays(date: Date): Date[] {
  const fromMonday = (date.getDay() + 6) % 7
  return Array.from({ length: 7 }, (_, i) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - fromMonday + i))
}

export function addWeeks(date: Date, weeks: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + weeks * 7)
}

/** The weekday of a date like 2026-11-04, with 0 for Monday. */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return (new Date(year, month - 1, day).getDay() + 6) % 7
}

/** What to call a week, counted from this one. */
export function weekTitle(weeksFromNow: number): string {
  if (weeksFromNow === 0) return 'This week'
  if (weeksFromNow === 1) return 'Next week'
  if (weeksFromNow === -1) return 'Last week'
  return weeksFromNow > 0 ? `In ${weeksFromNow} weeks` : `${-weeksFromNow} weeks ago`
}

/** "2 – 8 November 2026", with only as much repeated as is needed when a week crosses a month or year. */
export function weekLabel(days: Date[]): string {
  const first = days[0]
  const last = days[days.length - 1]
  const format = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', options)
  const end = format(last, { day: 'numeric', month: 'long', year: 'numeric' })
  if (first.getFullYear() !== last.getFullYear()) return `${format(first, { day: 'numeric', month: 'long', year: 'numeric' })} – ${end}`
  if (first.getMonth() !== last.getMonth()) return `${format(first, { day: 'numeric', month: 'long' })} – ${end}`
  return `${first.getDate()} – ${end}`
}

/** The hours from `start` up to and including `end`: the lines of the grid. */
export function hourMarks(start: number, end: number): number[] {
  return Array.from({ length: end - start + 1 }, (_, i) => start + i)
}

export const hourLabel = (hour: number): string => `${String(hour).padStart(2, '0')}:00`

/** The hours the calendar shows, from and to. */
export interface TimeRange {
  start: number
  end: number
}
