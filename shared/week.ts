import { firstWeekday, type WeekStart } from './clock'

/** The seven days of the week that `date` is in, from the day weeks start on (Settings → Calendar). */
export function weekDays(date: Date, start?: WeekStart): Date[] {
  const fromStart = ((date.getDay() + 6) % 7 - firstWeekday(start) + 7) % 7
  return Array.from({ length: 7 }, (_, i) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - fromStart + i))
}

export function addWeeks(date: Date, weeks: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + weeks * 7)
}

/** The weekday of a date like 2026-11-04, with 0 for Monday (stored weekdays always count from Monday). */
export function weekdayOf(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return (new Date(year, month - 1, day).getDay() + 6) % 7
}

/** Where a weekday (0 for Monday) sits in the week as shown, 0 being the first day (Sunday when weeks start on Sunday). */
export const weekPlace = (weekday: number, start?: WeekStart): number => (weekday - firstWeekday(start) + 7) % 7

/** The weekday (0 for Monday) at a place in the week as shown. */
export const weekdayAt = (place: number, start?: WeekStart): number => (place + firstWeekday(start)) % 7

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

/** 13:00 or 1 PM. */
export { hourLabel } from './clock'

/** The hours the calendar shows, from and to. */
export interface TimeRange {
  start: number
  end: number
}
