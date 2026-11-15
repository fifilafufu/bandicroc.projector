import { shownTopic } from './folders'
import { countsAsLesson, DAY_MINUTES, shownTitle, timeLabel } from './blocks'
import { addDays, classesInWeek } from './classes'
import { dayKey } from './lessons'
import type { ClassRecord, BlockPreset, TimeBlock } from './types'

/** How long before a class its notification goes out. */
export const REMINDER_MINUTES = 5

export interface Reminder {
  /** The same for one class at one time, so it's only sent once. */
  key: string
  title: string
  body: string
}

/** The notifications that are due at `now`: classes that count as lessons and start within a few minutes. Nothing before the calendar starts. */
export function dueReminders(blocks: TimeBlock[], presets: BlockPreset[], records: ClassRecord[], daysOff: number[], now: Date, beginsOn: string | null = null): Reminder[] {
  const today = dayKey(now)
  const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
  const known = presets

  // Tomorrow too: a class just after midnight is due just before it.
  return classesInWeek(blocks, records, daysOff, [today, addDays(today, 1)])
    .filter((c) => {
      const minutesLeft = c.start + (c.shownOn === today ? 0 : DAY_MINUTES) - minute
      const started = !beginsOn || c.shownOn >= beginsOn
      return started && !c.cancelled && countsAsLesson(c.block, known) && minutesLeft > 0 && minutesLeft <= REMINDER_MINUTES
    })
    .map((c) => ({
      key: `${c.key}:${c.shownOn}:${c.start}`,
      title: `Get ready for ${shownTitle(c.block)}${shownTopic(c) ? `: ${shownTopic(c)}` : ''}`,
      body: `Starts at ${timeLabel(c.start)}`
    }))
}
