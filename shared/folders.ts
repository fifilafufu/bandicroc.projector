import { addDays, changeClass, classDates, sameSeries } from './classes'
import type { ClassRecord, TimeBlock } from './types'

/** How far ahead to look for classes to put files on. */
const MAX_LOOK_AHEAD_DAYS = 4000

/** File names in the order they go on classes: numbers as numbers, so 2 comes before 10. */
export const byFileName = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

/** What a class shows as its topic: the one typed on it, else the name of its file without the extension. */
export function shownTopic({ topic, filePath }: { topic?: string; filePath?: string }): string | undefined {
  if (topic) return topic
  if (!filePath) return undefined
  const name = filePath.split(/[\\/]/).pop()!
  return name.replace(/\.[^.]+$/, '')
}

/** `path` from `mainFolder` on, or null when it isn't inside it. Windows paths: case doesn't matter. */
export function insideMainFolder(mainFolder: string, path: string): string | null {
  const base = mainFolder.replace(/[\\/]+$/, '')
  const lower = path.toLowerCase()
  if (!lower.startsWith(base.toLowerCase())) return null
  const rest = path.slice(base.length)
  if (!/^[\\/]./.test(rest)) return null
  return rest.slice(1)
}

/** A path from the main folder on, as a full path. */
export const fullPath = (mainFolder: string, relative: string): string => `${mainFolder.replace(/[\\/]+$/, '')}\\${relative}`

/** The parts of the block's series that carry the same pinned folder. */
const pinnedParts = (blocks: TimeBlock[], block: TimeBlock): TimeBlock[] => blocks.filter((b) => !b.date && b.folder && b.folder === block.folder && sameSeries(b, block))

/**
 * Puts the files of a block's pinned folder that aren't on a class yet on its next free classes, one each, in
 * order: after the last class that has a file, and never before `today`. A cancelled class, or one with a topic
 * typed on it (such as a test), is skipped. Files that are on a class stay there.
 */
export function assignFiles(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], block: TimeBlock, files: string[], today: string): ClassRecord[] {
  const parts = pinnedParts(blocks, block)
  if (parts.length === 0) return records
  const ids = new Set(parts.map((p) => p.id))
  const withFile = records.filter((r) => ids.has(r.blockId) && r.filePath)
  const placed = new Set(withFile.map((r) => r.filePath))
  const todo = files.filter((f) => !placed.has(f))
  if (todo.length === 0) return records

  const lastDate = withFile.map((r) => r.date).sort().pop()
  const from = lastDate && addDays(lastDate, 1) > today ? addDays(lastDate, 1) : today
  const free = (blockId: string, date: string) => !records.some((r) => r.blockId === blockId && r.date === date && (r.cancelled || r.filePath || r.topic))

  let slots: { blockId: string; date: string; start: number }[] = []
  for (let days = 32; ; days *= 2) {
    slots = parts
      .flatMap((p) => classDates(p, daysOff, from, addDays(from, days)).map((date) => ({ blockId: p.id, date, start: p.start })))
      .filter((s) => free(s.blockId, s.date))
      .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1))
    if (slots.length >= todo.length || days >= MAX_LOOK_AHEAD_DAYS) break
  }
  return slots.slice(0, todo.length).reduce((next, slot, i) => changeClass(next, slot.blockId, slot.date, { filePath: todo[i] }), records)
}

/** Takes the files of the block's series off its classes from `today` on. Classes before today keep theirs. */
export function clearFiles(blocks: TimeBlock[], records: ClassRecord[], block: TimeBlock, today: string): ClassRecord[] {
  const ids = new Set(blocks.filter((b) => sameSeries(b, block)).map((b) => b.id))
  return records
    .filter((r) => ids.has(r.blockId) && r.filePath && r.date >= today)
    .reduce((next, r) => changeClass(next, r.blockId, r.date, { filePath: undefined }), records)
}

/** One block of each series with a pinned folder, to fill its classes from. */
export function pinnedBlocks(blocks: TimeBlock[]): TimeBlock[] {
  const seen = new Set<string>()
  return blocks.filter((b) => {
    const key = `${b.series ?? b.id}|${b.folder}`
    if (b.date || !b.folder || seen.has(key)) return false
    seen.add(key)
    return true
  })
}
