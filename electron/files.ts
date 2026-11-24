import { promises as fs } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import type { Category, FileEntry, FileSection, FolderCheck } from '../shared/types'

const SUPPORTED = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.docx'])

const typeOf = (name: string): FileEntry['type'] => {
  const ext = extname(name).toLowerCase()
  return ext === '.pdf' ? 'pdf' : ext === '.docx' ? 'word' : 'image'
}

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

/** A shown file with its size, last change and when it came into the folder. */
async function fileEntry(dir: string, name: string): Promise<FileEntry> {
  const path = join(dir, name)
  const stat = await fs.stat(path)
  return { name, path, type: typeOf(name), size: stat.size, modified: stat.mtimeMs, added: stat.birthtimeMs || stat.mtimeMs }
}

/** The shown entries of a folder: its folders and its PDF, PNG, JPG and Word (.docx) files, by name. */
async function readEntries(dir: string): Promise<{ folders: string[]; files: string[] }> {
  const entries = await fs.readdir(dir, { withFileTypes: true })
  const shown = entries.filter((e) => !isHidden(e.name))
  return {
    folders: shown.filter((e) => e.isDirectory()).map((e) => e.name).sort(byName),
    files: shown.filter((e) => e.isFile() && isSupportedFile(e.name)).map((e) => e.name).sort(byName)
  }
}

/** Counts PDF/PNG/JPG files in a folder and every folder inside it; the folders are read side by side. */
export async function countSupportedFiles(dir: string): Promise<number> {
  const entries = await readEntries(dir).catch(() => null)
  if (!entries) return 0
  const inside = await Promise.all(entries.folders.map((name) => countSupportedFiles(join(dir, name))))
  return inside.reduce((sum, n) => sum + n, entries.files.length)
}

/**
 * Files of one category, grouped by the folder they are in. Files directly in the category come
 * first, then one section per nested folder (any depth). Folders without PDF/PNG/JPG files are left out.
 */
export async function listCategoryFiles(categoryPath: string): Promise<FileSection[]> {
  const sections: FileSection[] = []

  async function walk(dir: string, rel: string[]): Promise<void> {
    const { folders, files } = await readEntries(dir)
    const [entries] = await Promise.all([Promise.all(files.map((name) => fileEntry(dir, name))), ...folders.map((name) => walk(join(dir, name), [...rel, name]))])
    if (entries.length > 0) sections.push({ title: rel.join(' / '), files: entries })
  }

  await walk(categoryPath, [])
  return sections.sort((a, b) => (a.title === '' ? -1 : b.title === '' ? 1 : byName(a.title, b.title)))
}

/** True if `path` is `folder` itself or somewhere inside it. */
export function isInside(folder: string, path: string): boolean {
  const rel = relative(resolve(folder), resolve(path))
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

/** One level of a folder: its subfolders (with how many files each holds, at any depth) and the files right in it. */
export async function listFolder(dir: string): Promise<{ folders: Category[]; files: FileEntry[] }> {
  const { files } = await readEntries(dir)
  const [entries, folders] = await Promise.all([Promise.all(files.map((name) => fileEntry(dir, name))), listCategories(dir)])
  return { folders, files: entries }
}

/** One category per subfolder of the main folder, sorted by name. */
export async function listCategories(mainFolder: string): Promise<Category[]> {
  const { folders } = await readEntries(mainFolder)
  return Promise.all(folders.map(async (name) => ({ name, path: join(mainFolder, name), fileCount: await countSupportedFiles(join(mainFolder, name)) })))
}
