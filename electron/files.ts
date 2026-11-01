import { promises as fs } from 'node:fs'
import { extname, join } from 'node:path'
import type { Category, FolderCheck } from '../shared/types'

const SUPPORTED = new Set(['.pdf', '.png'])

export const isSupportedFile = (name: string): boolean => SUPPORTED.has(extname(name).toLowerCase())

// Hidden and system entries (".git", "desktop.ini" folders etc.) are never shown.
const isHidden = (name: string): boolean => name.startsWith('.') || name.startsWith('~$')

const byName = (a: string, b: string): number => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })

export async function checkFolder(path: string): Promise<FolderCheck> {
  try {
    return (await fs.stat(path)).isDirectory() ? 'ok' : 'not-a-folder'
  } catch {
    return 'missing'
  }
}

/** Counts PDF/PNG files in a folder and every folder inside it. */
export async function countSupportedFiles(dir: string): Promise<number> {
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return 0
  }
  let count = 0
  for (const entry of entries) {
    if (isHidden(entry.name)) continue
    if (entry.isDirectory()) count += await countSupportedFiles(join(dir, entry.name))
    else if (entry.isFile() && isSupportedFile(entry.name)) count++
  }
  return count
}

/** One category per subfolder of the main folder, sorted by name. */
export async function listCategories(mainFolder: string): Promise<Category[]> {
  const entries = await fs.readdir(mainFolder, { withFileTypes: true })
  const folders = entries.filter((e) => e.isDirectory() && !isHidden(e.name)).map((e) => e.name)
  folders.sort(byName)
  return Promise.all(
    folders.map(async (name) => {
      const path = join(mainFolder, name)
      return { name, path, fileCount: await countSupportedFiles(path) }
    })
  )
}
