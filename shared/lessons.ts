import type { Lesson } from './types'

/** A date as stored on a lesson, in local time: 2026-11-04. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function newLesson(id: string, title: string, date: string): Lesson {
  return { id, title: title.trim(), date, startedAt: null, done: false, doneAt: null }
}

/** The recorded times of a lesson or a class. */
export interface Progress {
  startedAt?: string | null
  doneAt?: string | null
}

export type ProgressState = 'not-started' | 'started' | 'done'

export function progressState({ startedAt, doneAt }: Progress): ProgressState {
  return doneAt ? 'done' : startedAt ? 'started' : 'not-started'
}

/** One click on a circle: not started, started, done, and back to the start, which clears the times. */
export function nextProgress(progress: Progress, now: string): { startedAt: string | null; doneAt: string | null } {
  switch (progressState(progress)) {
    case 'not-started':
      return { startedAt: now, doneAt: null }
    case 'started':
      return { startedAt: progress.startedAt!, doneAt: now }
    case 'done':
      return { startedAt: null, doneAt: null }
  }
}

export function advanceLesson(lesson: Lesson, now: string): Lesson {
  const next = nextProgress(lesson, now)
  return { ...lesson, ...next, done: next.doneAt !== null }
}

export interface LessonDay {
  date: string
  lessons: Lesson[]
}

/** The lessons per day, oldest day first. Lessons of one day stay in the order they were added. */
export function lessonsByDay(lessons: Lesson[]): LessonDay[] {
  const days = new Map<string, Lesson[]>()
  for (const lesson of lessons) days.set(lesson.date, [...(days.get(lesson.date) ?? []), lesson])
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({ date, lessons: list }))
}

/** "Wednesday, 4 November 2026", with "Today" or "Tomorrow" in front when it is. */
export function dayLabel(date: string, today: Date): string {
  const [year, month, day] = date.split('-').map(Number)
  const label = new Date(year, month - 1, day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).replace(/^(\w+) /, '$1, ')
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  if (date === dayKey(today)) return `Today, ${label}`
  if (date === dayKey(tomorrow)) return `Tomorrow, ${label}`
  return label
}
