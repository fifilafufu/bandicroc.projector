import { addDays, changeClass, classDates, sharesDetails } from './classes'
import type { ClassRecord, TimeBlock } from './types'

/** How far ahead to look for classes to put files on. */
const MAX_LOOK_AHEAD_DAYS = 4000

/** File names in the order they go on classes: numbers as numbers, so 2 comes before 10. */
export const byFileName = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

/** The name of a file without its folders. */
export const fileName = (path: string): string => path.split(/[\\/]/).pop()!

/** What a class shows as its topic: the one typed on it, else the name of its first file without the extension (+ how many more). */
export function shownTopic({ topic, files }: { topic?: string; files?: string[] }): string | undefined {
  if (topic) return topic
  if (!files?.length) return undefined
  const first = fileName(files[0]).replace(/\.[^.]+$/, '')
  return files.length > 1 ? `${first} +${files.length - 1}` : first
}

const trimmed = (path: string): string => path.replace(/[\\/]+$/, '')

/** Whether `path` is inside `folder` (not the folder itself). Windows paths: case and slash direction don't matter. */
export function isInsidePath(folder: string, path: string): boolean {
  const base = trimmed(folder).toLowerCase().replace(/\//g, '\\')
  const full = path.toLowerCase().replace(/\//g, '\\')
  return full.startsWith(`${base}\\`) && full.length > base.length + 1
}

/** The main folder `path` is in (the deepest, if they nest), or null. */
export function ownerOf(mainFolders: string[], path: string): string | null {
  return mainFolders.filter((m) => isInsidePath(m, path)).sort((a, b) => b.length - a.length)[0] ?? null
}

/** `path` from its main folder on ("Geography\\Unit 2"), or the whole path when it's in none of them. */
export function shownPath(mainFolders: string[], path: string): string {
  const owner = ownerOf(mainFolders, path)
  return owner ? path.slice(trimmed(owner).length + 1) : path
}

/**
 * The category a file is in: the folder right inside a main folder that holds it, or, for a file lying
 * right in a main folder, that main folder itself (its "loose files" tile on Home). Null when in none.
 */
export function categoryOf(mainFolders: string[], path: string): { name: string; path: string } | null {
  const owner = ownerOf(mainFolders, path)
  if (!owner) return null
  const parts = shownPath(mainFolders, path).split(/[\\/]/)
  if (parts.length === 1) return { name: fileName(trimmed(owner)), path: trimmed(owner) }
  return { name: parts[0], path: `${trimmed(owner)}\\${parts[0]}` }
}

/** Whether `path` is one of the main folders itself (case and trailing slash don't matter). */
export function isMainFolder(mainFolders: string[], path: string): boolean {
  const key = trimmed(path).toLowerCase().replace(/\//g, '\\')
  return mainFolders.some((m) => trimmed(m).toLowerCase().replace(/\//g, '\\') === key)
}

const isFull = (path: string): boolean => /^[a-zA-Z]:[\\/]|^\\\\/.test(path)

/**
 * Pinned folders and class files saved from the main folder on (before there could be several) become full paths,
 * read against `mainFolder`. Returns the same arrays when nothing changed.
 */
export function withFullPaths(blocks: TimeBlock[], records: ClassRecord[], mainFolder: string | undefined): { blocks: TimeBlock[]; records: ClassRecord[] } {
  if (!mainFolder) return { blocks, records }
  const full = (path: string) => (isFull(path) ? path : `${trimmed(mainFolder)}\\${path}`)
  const oldBlock = (b: TimeBlock) => (b.folder && !isFull(b.folder)) || b.leftOut?.some((f) => !isFull(f))
  const oldRecord = (r: ClassRecord) => r.files?.some((f) => !isFull(f))
  return {
    blocks: blocks.some(oldBlock) ? blocks.map((b) => (oldBlock(b) ? { ...b, ...(b.folder && { folder: full(b.folder) }), ...(b.leftOut && { leftOut: b.leftOut.map(full) }) } : b)) : blocks,
    records: records.some(oldRecord) ? records.map((r) => (oldRecord(r) ? { ...r, files: r.files!.map(full) } : r)) : records
  }
}

/** Records from before a class could have several files: `filePath` becomes a list of one. */
export function withFileLists(records: ClassRecord[]): ClassRecord[] {
  return records.map((r) => {
    const { filePath, ...rest } = r as ClassRecord & { filePath?: unknown }
    if (typeof filePath !== 'string') return r
    return { ...rest, files: [...new Set([...(rest.files ?? []), filePath])] }
  })
}

/** One class a pinned folder can put files on. */
export interface ClassSlot {
  blockId: string
  date: string
  start: number
  files: string[]
  /** Typed on it: such a class (a test, say) gets no files. */
  topic?: string
}

/**
 * The blocks whose classes share `block`'s pinned folder: its series, or every block of its name when they share
 * their details. `block` as it is now (it may be a draft not saved yet). One-time blocks have none.
 */
function seriesParts(blocks: TimeBlock[], block: TimeBlock): TimeBlock[] {
  if (block.date) return []
  const others = blocks.filter((b) => !b.date && b.id !== block.id && sharesDetails(block, b))
  return [block, ...others]
}

/**
 * The classes of a block's series from `from` on, in order, leaving out cancelled ones, at least `count` of them
 * when there are that many.
 */
export function upcomingClasses(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], block: TimeBlock, from: string, count: number): ClassSlot[] {
  const parts = seriesParts(blocks, block)
  const recordOf = (blockId: string, date: string) => records.find((r) => r.blockId === blockId && r.date === date)
  let slots: ClassSlot[] = []
  for (let days = 32; ; days *= 2) {
    slots = parts
      .flatMap((p) =>
        classDates(p, daysOff, from, addDays(from, days)).map((date) => {
          const record = recordOf(p.id, date)
          return { blockId: p.id, date, start: p.start, files: record?.files ?? [], topic: record?.topic, cancelled: record?.cancelled === true }
        })
      )
      .filter((s) => !s.cancelled)
      .map(({ cancelled: _cancelled, ...slot }) => slot)
      .sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1))
    if (slots.length >= count || days >= MAX_LOOK_AHEAD_DAYS) return slots
  }
}

/** Files in groups of `size`, in order. */
export function chunk(files: string[], size: number): string[][] {
  const groups: string[][] = []
  for (let i = 0; i < files.length; i += Math.max(1, size)) groups.push(files.slice(i, i + Math.max(1, size)))
  return groups
}

/** `fresh` files after `groups`: the last group tops up to `perClass` first, then the rest go in groups of `perClass`. */
export function addToGroups(groups: string[][], fresh: string[], perClass: number): string[][] {
  const last = groups[groups.length - 1]
  if (!last || last.length >= perClass) return [...groups, ...chunk(fresh, perClass)]
  const room = perClass - last.length
  return [...groups.slice(0, -1), [...last, ...fresh.slice(0, room)], ...chunk(fresh.slice(room), perClass)]
}

/** How a pinned folder's files are laid out on the classes, as set in the Files dialog. */
export interface FolderLayout {
  /** The date of the class that gets the first group. */
  start: string
  /** The files of each class in turn, from `start` on. */
  groups: string[][]
  leftOut: string[]
  perClass: number
}

/** Takes the files off the series' classes from `today` on. Classes before today keep theirs. */
export function clearFiles(blocks: TimeBlock[], records: ClassRecord[], block: TimeBlock, today: string): ClassRecord[] {
  const ids = new Set(blocks.filter((b) => sharesDetails(block, b)).map((b) => b.id))
  ids.add(block.id)
  return records
    .filter((r) => ids.has(r.blockId) && r.files && r.date >= today)
    .reduce((next, r) => changeClass(next, r.blockId, r.date, { files: undefined }), records)
}

/**
 * Puts a layout on the classes: every file comes off the classes from today on, then the groups go one by one on
 * the classes from `layout.start` on. A class with a typed topic (a test, say) is skipped.
 */
export function applyLayout(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], block: TimeBlock, layout: FolderLayout, today: string): ClassRecord[] {
  const groups = layout.groups.filter((g) => g.length > 0)
  const cleared = clearFiles(blocks, records, block, today)
  const from = layout.start > today ? layout.start : today
  const slots = upcomingClasses(blocks, cleared, daysOff, block, from, groups.length * 2 + 8).filter((s) => !s.topic)
  return slots.slice(0, groups.length).reduce((next, slot, i) => changeClass(next, slot.blockId, slot.date, { files: groups[i] }), cleared)
}

/**
 * Takes files that are no longer in a block's pinned folder (moved or deleted) off its classes from `today` on.
 * Files from elsewhere (added by hand from another folder) and classes before today stay as they are.
 */
export function withoutGoneFiles(blocks: TimeBlock[], records: ClassRecord[], block: TimeBlock, files: string[], today: string): ClassRecord[] {
  if (!block.folder) return records
  const ids = new Set(seriesParts(blocks, block).map((p) => p.id))
  const there = new Set(files.map((f) => f.toLowerCase()))
  const gone = (f: string) => isInsidePath(block.folder!, f) && !there.has(f.toLowerCase())
  return records
    .filter((r) => ids.has(r.blockId) && r.date >= today && r.files?.some(gone))
    .reduce((next, r) => {
      const kept = r.files!.filter((f) => !gone(f))
      return changeClass(next, r.blockId, r.date, { files: kept.length > 0 ? kept : undefined })
    }, records)
}

/**
 * Puts the files of a block's pinned folder that aren't on a class and aren't left out on its classes, in order:
 * first the last class that has files tops up to `perClass` (if it's today or later), then the next free classes
 * after it get `perClass` each, never before today or the folder's start. Files that are on a class stay there.
 */
export function assignFiles(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], block: TimeBlock, files: string[], today: string): ClassRecord[] {
  if (!block.folder || block.date) return records
  records = withoutGoneFiles(blocks, records, block, files, today)
  const ids = new Set(seriesParts(blocks, block).map((p) => p.id))
  const withFiles = records.filter((r) => ids.has(r.blockId) && r.files?.length)
  const placed = new Set(withFiles.flatMap((r) => r.files!))
  const leftOut = new Set(block.leftOut ?? [])
  const todo = files.filter((f) => !placed.has(f) && !leftOut.has(f))
  if (todo.length === 0) return records

  const perClass = block.perClass ?? 1
  const last = [...withFiles].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).pop()
  let next = records
  let rest = todo
  if (last && last.date >= today && !last.topic && last.files!.length < perClass) {
    const topUp = rest.slice(0, perClass - last.files!.length)
    next = changeClass(next, last.blockId, last.date, { files: [...last.files!, ...topUp] })
    rest = rest.slice(topUp.length)
  }
  if (rest.length === 0) return next

  const lastDate = last?.date
  let from = today
  if (block.folderStart && block.folderStart > from) from = block.folderStart
  if (lastDate && addDays(lastDate, 1) > from) from = addDays(lastDate, 1)
  const groups = chunk(rest, perClass)
  const slots = upcomingClasses(blocks, next, daysOff, block, from, groups.length * 2 + 8).filter((s) => !s.topic && s.files.length === 0)
  return slots.slice(0, groups.length).reduce((done, slot, i) => changeClass(done, slot.blockId, slot.date, { files: groups[i] }), next)
}

/** One block of each series (or of each name, when its blocks share their details) with a pinned folder, to fill its classes from. */
export function pinnedBlocks(blocks: TimeBlock[]): TimeBlock[] {
  const seen = new Set<string>()
  return blocks.filter((b) => {
    const key = `${b.byName ? `name:${b.title}` : (b.series ?? b.id)}|${b.folder}`
    if (b.date || !b.folder || seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * A layout set earlier, brought up to date with the folder: files no longer in it go, empty blocks close up, and
 * new files join at the end, topping up the last block to `perClass` first.
 */
export function withFolderFiles(layout: FolderLayout, files: string[]): FolderLayout {
  const there = new Set(files)
  const groups = layout.groups.map((g) => g.filter((f) => there.has(f))).filter((g) => g.length > 0)
  const leftOut = layout.leftOut.filter((f) => there.has(f))
  const known = new Set([...groups.flat(), ...leftOut])
  return { ...layout, groups: addToGroups(groups, files.filter((f) => !known.has(f)), layout.perClass), leftOut }
}

/**
 * The layout the Files dialog starts with: the files already on classes from `start` on, class by class, then the
 * folder's other files (not left out, not on an earlier class): first topping up the last class to `perClass`,
 * then in groups of `perClass`, as `assignFiles` puts them.
 */
export function startingLayout(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], block: TimeBlock, files: string[], today: string): FolderLayout {
  const perClass = block.perClass ?? 1
  const leftOut = (block.leftOut ?? []).filter((f) => files.includes(f))
  const ids = new Set(seriesParts(blocks, block).map((p) => p.id))
  const earlier = new Set(records.filter((r) => ids.has(r.blockId) && r.date < today).flatMap((r) => r.files ?? []))
  const upcoming = upcomingClasses(blocks, records, daysOff, block, today, files.length * 2 + 8).filter((s) => !s.topic)
  const start = upcoming.find((s) => s.files.length > 0)?.date ?? (block.folderStart && block.folderStart >= today ? block.folderStart : (upcoming[0]?.date ?? today))
  const fromStart = upcoming.filter((s) => s.date >= start)
  const lastWithFiles = fromStart.map((s) => s.files.length > 0).lastIndexOf(true)
  const existing = fromStart.slice(0, lastWithFiles + 1).map((s) => s.files.filter((f) => files.includes(f)))
  const shown = new Set(existing.flat())
  const rest = files.filter((f) => !shown.has(f) && !earlier.has(f) && !leftOut.includes(f))
  return { start, perClass, leftOut, groups: addToGroups(existing, rest, perClass) }
}

/**
 * After one class of a pinned block is cancelled ("Cancel this block", "Didn't happen", "Only this block") or brought
 * back: its run of files slides along, so no lesson is lost or doubled up. `before` and `after` are the records
 * before and after that change. The files on the class and on the open classes after it (today or later, not started,
 * no typed topic; missed classes before today count too) are taken in order and laid out again, one class's files per
 * class, on the open classes as they are now: cancelling pushes each lesson one class later, bringing back pulls them
 * one class earlier. Classes already started or done keep their files.
 */
export function slideFiles(blocks: TimeBlock[], before: ClassRecord[], after: ClassRecord[], daysOff: number[], block: TimeBlock, date: string, today: string): ClassRecord[] {
  if (!block.folder || block.date) return after
  const ids = new Set(seriesParts(blocks, block).map((p) => p.id))
  const changed = (s: ClassSlot) => s.blockId === block.id && s.date === date
  const started = (records: ClassRecord[], s: ClassSlot) => records.some((r) => r.blockId === s.blockId && r.date === s.date && (r.startedAt || r.doneAt))
  const later = (s: ClassSlot) => s.date > date || (s.date === date && s.start >= block.start)
  const count = before.filter((r) => ids.has(r.blockId) && r.date >= date && r.files?.length).length * 2 + 8
  const open = (records: ClassRecord[]) =>
    // After the changed class, every class not started or done (also missed ones before today, so the run keeps its
    // order when a class in the past is cancelled).
    upcomingClasses(blocks, records, daysOff, block, date, count).filter((s) => !s.topic && later(s) && (changed(s) || !started(records, s)))

  const sources = open(before)
  // A cancelled class keeps no files, whether it was in the run or not.
  const own = before.find((r) => r.blockId === block.id && r.date === date)?.files
  const groups = sources.map((s) => s.files).filter((f) => f.length > 0)
  if (groups.length === 0) return own ? changeClass(after, block.id, date, { files: undefined }) : after

  const next = [...sources.map((s) => ({ blockId: s.blockId, date: s.date })), { blockId: block.id, date }].reduce((records, s) => (records.some((r) => r.blockId === s.blockId && r.date === s.date && r.files) ? changeClass(records, s.blockId, s.date, { files: undefined }) : records), after)
  return open(next)
    .slice(0, groups.length)
    .reduce((records, s, i) => changeClass(records, s.blockId, s.date, { files: groups[i] }), next)
}
