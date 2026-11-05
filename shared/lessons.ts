/** A date as it's stored, in local time: 2026-11-04. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/** The recorded times of a class. */
export interface Progress {
  startedAt?: string
  doneAt?: string
}

export type ProgressState = 'not-started' | 'started' | 'done'

export function progressState({ startedAt, doneAt }: Progress): ProgressState {
  return doneAt ? 'done' : startedAt ? 'started' : 'not-started'
}

/** One click on a circle: not started, started, done, and back to the start, which clears the times. */
export function nextProgress(progress: Progress, now: string): Progress {
  switch (progressState(progress)) {
    case 'not-started':
      return { startedAt: now }
    case 'started':
      return { startedAt: progress.startedAt, doneAt: now }
    case 'done':
      return {}
  }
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
