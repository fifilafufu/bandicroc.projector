import { createContext } from 'react'
import { assignFiles, pinnedBlocks } from '../../shared/folders'
import type { ClassRecord, TimeBlock } from '../../shared/types'

/** What the calendar needs from the materials: the main folders, and opening one of their files in the viewer. */
export const CalendarFiles = createContext<{
  mainFolders: string[]
  /** Opens a file (a full path) in the viewer. Resolves to false when it isn't there. */
  openFile: (path: string) => Promise<boolean>
}>({ mainFolders: [], openFile: async () => false })

/** The PDF, PNG and JPG files of a pinned folder (full paths), in the order they go on classes. Null when the folder is gone. */
export async function folderFiles(folder: string): Promise<string[] | null> {
  try {
    const sections = await window.api.listCategoryFiles(folder)
    return sections.flatMap((s) => s.files.map((f) => f.path))
  } catch {
    return null
  }
}

/** Records with every pinned folder's new files put on classes. `only`: just this block's folder. */
export async function fillPinnedFolders(blocks: TimeBlock[], records: ClassRecord[], daysOff: number[], today: string, only?: TimeBlock): Promise<ClassRecord[]> {
  const pinned = only ? [only] : pinnedBlocks(blocks)
  // The folders are read side by side; their files then go on classes one block after another.
  const lists = await Promise.all(pinned.map((block) => (block.folder ? folderFiles(block.folder) : null)))
  return pinned.reduce((next, block, i) => {
    const files = lists[i]
    return files ? assignFiles(blocks, next, daysOff, block, files, today) : next
  }, records)
}
