import { shownTopic } from './folders'
import { breaksIn, countsAsLesson, DAY_MINUTES, shownTitle, timeLabel } from './blocks'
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

export type ReminderKind = 'block' | 'break'

/** A made-up notification of one kind, worded like the real ones, for the Preview buttons in Settings. */
export function previewReminder(kind: ReminderKind, now: Date): Omit<Reminder, 'key'> {
  const minute = now.getHours() * 60 + now.getMinutes()
  if (kind === 'block') return { title: 'Get ready for Example block', body: `Starts at ${timeLabel((minute + REMINDER_MINUTES) % DAY_MINUTES)}` }
  return { title: `Break, ${timeLabel(minute)}–${timeLabel((minute + 10) % DAY_MINUTES)}`, body: 'A break in Example block' }
}

/** How late a break's notification may still go out: a check runs every 20 seconds, and a PC waking up shouldn't announce a break long gone. */
const BREAK_LATE_MINUTES = 2

/** The break notifications due at `now`: a break inside today's block that has just started or just ended. Not on cancelled or finished blocks. */
export function dueBreakReminders(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], now: Date, beginsOn: string | null = null): Reminder[] {
  const today = dayKey(now)
  const minute = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60
  const justNow = (at: number) => minute >= at && minute - at < BREAK_LATE_MINUTES
  const due: Reminder[] = []
  for (const c of classesInWeek(blocks, records, daysOff, [today])) {
    if (c.shownOn !== today || c.cancelled || c.doneAt || (beginsOn && c.shownOn < beginsOn)) continue
    const name = shownTitle(c.block)
    for (const b of breaksIn(c.block.breaks, c.start, c.end)) {
      const title = b.title || 'Break'
      const span = `${timeLabel(b.start)}–${timeLabel(b.end)}`
      if (justNow(b.start)) due.push({ key: `break:${c.key}:${c.shownOn}:${b.start}`, title: `${title}, ${span}`, body: `A break in ${name}` })
      // A break that runs to the block's end has nothing to go back to.
      if (b.end < c.end && justNow(b.end)) due.push({ key: `break-over:${c.key}:${c.shownOn}:${b.end}`, title: `${title} is over`, body: `Back to ${name}, until ${timeLabel(c.end)}` })
    }
  }
  return due
}
