import { promises as fs } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import type { Category, FileEntry, FileSection, FolderCheck } from '../shared/types'

const SUPPORTED = new Set(['.pdf', '.png', '.jpg', '.jpeg'])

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

/** Counts PDF/PNG/JPG files in a folder and every folder inside it. */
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

/**
 * Files of one category, grouped by the folder they are in. Files directly in the category come
 * first, then one section per nested folder (any depth). Folders without PDF/PNG/JPG files are left out.
 */
export async function listCategoryFiles(categoryPath: string): Promise<FileSection[]> {
  const sections = new Map<string, FileEntry[]>()

  async function walk(dir: string, rel: string[]): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      if (isHidden(entry.name)) continue
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        await walk(path, [...rel, entry.name])
      } else if (entry.isFile() && isSupportedFile(entry.name)) {
        const stat = await fs.stat(path)
        const title = rel.join(' / ')
        if (!sections.has(title)) sections.set(title, [])
        sections.get(title)!.push({
          name: entry.name,
          path,
          type: extname(entry.name).toLowerCase() === '.pdf' ? 'pdf' : 'image',
          size: stat.size,
          modified: stat.mtimeMs
        })
      }
    }
  }

  await walk(categoryPath, [])
  return [...sections.entries()]
    .map(([title, files]) => ({ title, files: files.sort((a, b) => byName(a.name, b.name)) }))
    .sort((a, b) => (a.title === '' ? -1 : b.title === '' ? 1 : byName(a.title, b.title)))
}

/** True if `path` is `folder` itself or somewhere inside it. */
export function isInside(folder: string, path: string): boolean {
  const rel = relative(resolve(folder), resolve(path))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

/** One level of a folder: its subfolders (with how many files each holds, at any depth) and the files right in it. */
export async function listFolder(dir: string): Promise<{ folders: Category[]; files: FileEntry[] }> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const files: FileEntry[] = []
  for (const entry of entries) {
    if (isHidden(entry.name) || !entry.isFile() || !isSupportedFile(entry.name)) continue
    const path = join(dir, entry.name)
    const stat = await fs.stat(path)
    files.push({ name: entry.name, path, type: extname(entry.name).toLowerCase() === '.pdf' ? 'pdf' : 'image', size: stat.size, modified: stat.mtimeMs })
  }
  return { folders: await listCategories(dir), files: files.sort((a, b) => byName(a.name, b.name)) }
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
