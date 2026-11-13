import { createContext } from 'react'
import { assignFiles, fullPath, insideMainFolder, pinnedBlocks } from '../../shared/folders'
import type { ClassRecord, TimeBlock } from '../../shared/types'

/** What the calendar needs from the materials: the main folder, and opening one of its files in the viewer. */
export const CalendarFiles = createContext<{
  mainFolder: string | null
  /** Opens a file (from the main folder on) in the viewer. Resolves to false when it isn't there. */
  openFile: (relative: string) => Promise<boolean>
}>({ mainFolder: null, openFile: async () => false })

/** The PDF, PNG and JPG files of a pinned folder, from the main folder on, in the order they go on classes. Null when the folder is gone. */
export async function folderFiles(mainFolder: string, folder: string): Promise<string[] | null> {
  try {
    const sections = await window.api.listCategoryFiles(fullPath(mainFolder, folder))
    return sections.flatMap((s) => s.files.map((f) => insideMainFolder(mainFolder, f.path))).filter((p): p is string => p !== null)
  } catch {
    return null
  }
}

/** Records with every pinned folder's new files put on classes. `only`: just this block's folder. */
export async function fillPinnedFolders(mainFolder: string | null, blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], today: string, only?: TimeBlock): Promise<ClassRecord[]> {
  if (!mainFolder) return records
  let next = records
  for (const block of only ? [only] : pinnedBlocks(blocks)) {
    const files = block.folder ? await folderFiles(mainFolder, block.folder) : null
    if (files) next = assignFiles(blocks, next, daysOff, block, files, today)
  }
  return next
}
