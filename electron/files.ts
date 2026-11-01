import { promises as fs } from 'node:fs'
import type { FolderCheck } from '../shared/types'

export async function checkFolder(path: string): Promise<FolderCheck> {
  try {
    return (await fs.stat(path)).isDirectory() ? 'ok' : 'not-a-folder'
  } catch {
    return 'missing'
  }
}
