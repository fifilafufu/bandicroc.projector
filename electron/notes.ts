import { promises as fs } from 'node:fs'
import { basename, dirname, join, parse, relative, resolve } from 'node:path'
import type { FileEntry, FileSection } from '../shared/types'
import { isInside, isSupportedFile } from './files'

export const NOTES_FOLDER = 'My notes'

/**
 * Where the annotated copy of `original` goes: a "My notes" folder next to (not inside) the main folder, with the same
 * category and sub-folder path and the same file name. Null when there is no safe place for it: the file isn't a
 * PDF/PNG/JPG inside the main folder, or the main folder is a drive root (its "next to" would be inside it).
 */
export function notesPathFor(mainFolder: string, original: string): string | null {
  const main = resolve(mainFolder)
  const parent = dirname(main)
  if (parent === main || !isSupportedFile(original) || !isInside(main, original)) return null
  const rel = relative(main, resolve(original))
  if (!rel) return null
  const notes = join(parent, NOTES_FOLDER)
  const target = join(notes, rel)
  // Belt and braces: the copy must land inside "My notes" and never inside the main folder.
  if (!isInside(notes, target) || isInside(main, target)) return null
  return target
}

/** True for a PDF/PNG/JPG inside the "My notes" folder of this main folder. */
export function isNoteCopy(mainFolder: string, path: string): boolean {
  const parent = dirname(resolve(mainFolder))
  return parent !== resolve(mainFolder) && isSupportedFile(path) && isInside(join(parent, NOTES_FOLDER), path)
}

/** The editable marks of a copy are kept in a small file next to it. */
const marksPathFor = (copy: string): string => `${copy}.marks.json`

/** Writes through a temp file, so a crash mid-write never leaves a half-written file. */
async function writeSafely(target: string, bytes: Uint8Array | string): Promise<void> {
  const { name, ext } = parse(target)
  const temp = join(dirname(target), `.${name}.saving${ext}`)
  await fs.writeFile(temp, bytes)
  await fs.rename(temp, target)
}

/** Saves the copy, then the marks it was made from. */
export async function writeNoteCopy(target: string, bytes: Uint8Array, marks: unknown): Promise<void> {
  await fs.mkdir(dirname(target), { recursive: true })
  await writeSafely(target, bytes)
  await writeSafely(marksPathFor(target), JSON.stringify(marks))
}

/** The saved marks of a copy, or null if it has none (saved before marks were kept) or they can't be read. */
export async function readNoteMarks(target: string): Promise<unknown> {
  try {
    return JSON.parse(await fs.readFile(marksPathFor(target), 'utf8'))
  } catch {
    return null
  }
}

/** Adds each file's copy in "My notes", looked up on disk so a copy deleted in Explorer is gone from the list too. */
export async function withNotes(mainFolder: string, sections: FileSection[]): Promise<FileSection[]> {
  const addNotes = async (file: FileEntry): Promise<FileEntry> => {
    const path = notesPathFor(mainFolder, file.path)
    const stat = path ? await fs.stat(path).catch(() => null) : null
    return path && stat?.isFile() ? { ...file, notes: { path, size: stat.size, modified: stat.mtimeMs } } : file
  }
  return Promise.all(sections.map(async (s) => ({ ...s, files: await Promise.all(s.files.map(addNotes)) })))
}

/** Short form for messages: "My notes\<category>\...\<file>". */
export const shownNotesPath = (mainFolder: string, target: string): string =>
  join(NOTES_FOLDER, relative(join(dirname(resolve(mainFolder)), NOTES_FOLDER), target)) || basename(target)
