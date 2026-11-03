import { promises as fs } from 'node:fs'
import { basename, dirname, join, parse, relative, resolve } from 'node:path'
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

/** Writes the copy through a temp file, so a crash mid-write never leaves a half-written copy. */
export async function writeNoteCopy(target: string, bytes: Uint8Array): Promise<void> {
  await fs.mkdir(dirname(target), { recursive: true })
  const { name, ext } = parse(target)
  const temp = join(dirname(target), `.${name}.saving${ext}`)
  await fs.writeFile(temp, bytes)
  await fs.rename(temp, target)
}

/** Short form for messages: "My notes\<category>\...\<file>". */
export const shownNotesPath = (mainFolder: string, target: string): string =>
  join(NOTES_FOLDER, relative(join(dirname(resolve(mainFolder)), NOTES_FOLDER), target)) || basename(target)
