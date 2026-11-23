import type { CalendarClass } from '../../shared/classes'
import { dayLabel } from '../../shared/lessons'
import { shownTitle } from '../../shared/blocks'
import type { BlockPreset } from '../../shared/types'

/** History: Mini test 1 */
export const classTitle = (name: string, topic?: string): string => (topic ? `${name}: ${topic}` : name)

/** The emoji stays on the same line as the start of the name. */
export function blockName(block: { emoji: string; title: string; part?: string }): string {
  return block.emoji ? `${block.emoji} ${shownTitle(block)}` : shownTitle(block)
}

/** What a block placed from a preset starts with. */
export function fromPreset({ title, emoji, color, countsAsLesson }: BlockPreset) {
  // "Shows as a break" isn't copied: blocks follow their preset's, unless one is set on the block itself.
  return { title, emoji, color, countsAsLesson: countsAsLesson !== false }
}

/** Said wherever a class gets cancelled, so nobody deletes a whole block just to clear its slot. */

/** For a one-time block; repeating ones get the delete choices. */
export function deleteText({ block }: CalendarClass, now: Date): string {
  return `“${shownTitle(block)}” on ${dayLabel(block.date!, now)} will be removed. This can’t be undone.`
}

/** For one-time blocks only; repeating ones get the delete choices. */
export function deleteManyText(_items: CalendarClass[]): string {
  return 'These one-time blocks will be removed. This can’t be undone.'
}
