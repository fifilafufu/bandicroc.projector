// Done with a file: the block it belongs to on the calendar gets ticked done.

import { asPlanned, isoAt, ONE_TIME_RECORD } from './classes'
import type { ClassRecord, TimeBlock } from './types'

/** One day's block: which block, on which date. */
export interface ClassRef {
  blockId: string
  date: string
}

const samePath = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()

/**
 * The day's block a file belongs to, when it was opened from its folder: of the blocks with a tick circle that have
 * this file, the earliest one up to today that isn't done yet, else the next one coming. Null when no block has it
 * (or every one that does is done already).
 */
export function classOfFile(blocks: TimeBlock[], records: ClassRecord[], path: string, today: string): ClassRef | null {
  const tickable = new Set(blocks.filter((b) => b.countsAsLesson !== false).map((b) => b.id))
  const withFile = records
    .filter((r) => tickable.has(r.blockId) && !r.cancelled && !r.doneAt && r.files?.some((f) => samePath(f, path)))
    .sort((a, b) => a.date.localeCompare(b.date))
  const found = withFile.find((r) => r.date <= today) ?? withFile.find((r) => r.date > today)
  return found ? { blockId: found.blockId, date: found.date } : null
}

/** Where a day's block keeps its started and done times: a one-time block keeps them under `ONE_TIME_RECORD`, as the calendar reads them. */
export function tickRef(ref: ClassRef, block: TimeBlock | undefined): ClassRef {
  return block?.date ? { blockId: ref.blockId, date: ONE_TIME_RECORD } : ref
}

/**
 * The records with one day's block ticked done at `now` (and started then too, when it wasn't yet). When `block` is
 * given and `now` is past that day's planned end, it is done as planned instead (`asPlanned`): a file finished the next
 * morning doesn't count the night as time spent on the block.
 */
export function markClassDone(records: ClassRecord[], ref: ClassRef, now: string, block?: TimeBlock): ClassRecord[] {
  const at = records.findIndex((r) => r.blockId === ref.blockId && r.date === ref.date)
  const record = at < 0 ? undefined : records[at]
  const place = block && (record?.movedTo ?? { date: block.date ?? ref.date, start: block.start, end: block.end })
  const over = place && Date.parse(now) > Date.parse(isoAt(place.date, place.end))
  const times = over ? asPlanned({ shownOn: place.date, start: place.start, end: place.end, startedAt: record?.startedAt }) : { startedAt: record?.startedAt ?? now, doneAt: now }
  if (!record) return [...records, { blockId: ref.blockId, date: ref.date, ...times }]
  return records.map((r, i) => (i === at ? { ...r, ...times } : r))
}

/** Undo of `markClassDone`: that day's block as it was before (`before`), or no record at all when it had none. */
export function unmarkClassDone(records: ClassRecord[], ref: ClassRef, before: ClassRecord | undefined): ClassRecord[] {
  const rest = records.filter((r) => !(r.blockId === ref.blockId && r.date === ref.date))
  return before ? [...rest, before] : rest
}
