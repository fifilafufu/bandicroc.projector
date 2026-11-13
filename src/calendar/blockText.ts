import type { CalendarClass } from '../../shared/classes'
import { dayLabel } from '../../shared/lessons'
import type { BlockPreset } from '../../shared/types'

/** History: Mini test 1 */
export const classTitle = (name: string, topic?: string): string => (topic ? `${name}: ${topic}` : name)

/** The emoji stays on the same line as the start of the name. */
export function blockName({ emoji, title }: { emoji: string; title: string }): string {
  return emoji ? `${emoji} ${title}` : title
}

/** What a block placed from a preset starts with. */
export function fromPreset({ title, emoji, color, countsAsLesson }: BlockPreset) {
  return { title, emoji, color, countsAsLesson: countsAsLesson !== false }
}

/** Said wherever a class gets cancelled, so nobody deletes a whole block just to clear its slot. */
const COVER_TIP = 'To use its time for something else, put another block over it: the crossed-out class then hides by itself.'

export function deleteText({ block, shownOn, cancelled }: CalendarClass, now: Date): string {
  if (block.date) return `“${block.title}” on ${dayLabel(block.date, now)} will be removed. This can’t be undone.`
  const all = `All classes removes “${block.title}” from every week, and can’t be undone.`
  return cancelled ? all : `Only this class cancels ${dayLabel(shownOn, now)}: it stays crossed out and can be brought back. ${COVER_TIP} ${all}`
}

export function deleteManyText(items: CalendarClass[]): string {
  if (items.every((c) => c.block.date)) return 'These one-time blocks will be removed. This can’t be undone.'
  const all = 'All classes removes these blocks from every week, and can’t be undone.'
  if (items.every((c) => c.block.date || c.cancelled)) return all
  const once = items.some((c) => c.block.date) ? ' One-time blocks among them are removed.' : ''
  return `Only these classes cancels the selected classes: they stay crossed out and can be brought back. ${COVER_TIP}${once} ${all}`
}
