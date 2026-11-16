import { promises as fs } from 'node:fs'
import { basename, dirname, join, parse, relative, resolve } from 'node:path'
import type { FileEntry, FileSection, NotesOpened } from '../shared/types'
import { cleanOwnerName, ownerFileName } from '../shared/docx'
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

export const isWordFile = (path: string): boolean => path.toLowerCase().endsWith('.docx')

/**
 * Where the filled-in copy of a Word worksheet goes: in "My notes", in the same category and folder, as
 * "<my name> <file>.docx". Null without a name, or when there is no safe place for it.
 */
export function worksheetPathFor(mainFolder: string, original: string, owner: string): string | null {
  const mirror = notesPathFor(mainFolder, original)
  if (!mirror || !isWordFile(original) || !cleanOwnerName(owner)) return null
  return join(dirname(mirror), ownerFileName(owner, basename(original)))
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

/**
 * A copy saved before marks were kept has them baked in. It's kept as this "base" page, and new marks go on top of it,
 * so saving again never draws the same marks twice.
 */
function basePathFor(copy: string): string {
  const { dir, base, ext } = parse(copy)
  return join(dir, `${base}.base${ext}`)
}

/** Saves the marks. `fromBase` false means they were made on the original, so a base page from an older copy no longer applies. */
export async function writeNoteMarks(target: string, marks: unknown, fromBase: boolean): Promise<void> {
  await fs.mkdir(dirname(target), { recursive: true })
  await writeSafely(marksPathFor(target), JSON.stringify(marks))
  if (!fromBase) await fs.rm(basePathFor(target), { force: true })
}

/** Saves an exported copy (the file merged with its marks), replacing an earlier export. */
export async function writeNoteCopy(target: string, bytes: Uint8Array): Promise<void> {
  await fs.mkdir(dirname(target), { recursive: true })
  await writeSafely(target, bytes)
}

/** The marks saved with a copy, and the base page they go on (null means the original). */
export async function openNotes(target: string): Promise<NotesOpened> {
  const base = basePathFor(target)
  try {
    const marks = JSON.parse(await fs.readFile(marksPathFor(target), 'utf8'))
    const hasBase = await fs.access(base).then(() => true, () => false)
    return { marks, base: hasBase ? base : null }
  } catch {
    // No marks kept (an older copy), or they can't be read: the copy itself becomes the base page, moved so it isn't
    // stored twice. If it's open in another program it can't be moved, so it's copied instead.
    await fs.rename(target, base).catch(() => fs.copyFile(target, base))
    await writeSafely(marksPathFor(target), '{}')
    return { marks: {}, base }
  }
}

/** Adds each file's notes, looked up in "My notes" on disk so notes deleted in Explorer are gone from the list too. */
export async function withNotes(mainFolder: string, sections: FileSection[]): Promise<FileSection[]> {
  const addNotes = async (file: FileEntry): Promise<FileEntry> => {
    const path = notesPathFor(mainFolder, file.path)
    // A Word file has no marks: its notes are its filled-in copy, added by the caller.
    if (!path || file.type === 'word') return file
    const statOf = (p: string) => fs.stat(p).catch(() => null)
    const [copy, marks, base] = await Promise.all([statOf(path), statOf(marksPathFor(path)), statOf(basePathFor(path))])
    if (!copy && !marks) return file
    // An older copy that hasn't been opened yet has no marks file; the copy is all there is.
    const size = marks ? marks.size + (base?.size ?? 0) : copy!.size
    return { ...file, notes: { path, exported: !!copy, size, modified: (marks ?? copy)!.mtimeMs } }
  }
  return Promise.all(sections.map(async (s) => ({ ...s, files: await Promise.all(s.files.map(addNotes)) })))
}

/** Short form for messages: "My notes\<category>\...\<file>". */
export const shownNotesPath = (mainFolder: string, target: string): string =>
  join(NOTES_FOLDER, relative(join(dirname(resolve(mainFolder)), NOTES_FOLDER), target)) || basename(target)

/**
 * The "My notes" folders a hard reset removes: the one next to each main folder, and the ones holding the copies in the
 * notes index (from earlier main folders). Only a folder named "My notes" that is not, does not hold and does not sit
 * inside the main folder or any original file, so the materials themselves can never go with it.
 */
export function notesFoldersToRemove(mainFolders: string[], copies: string[], originals: string[]): string[] {
  const found: string[] = []
  for (const mainFolder of mainFolders) {
    const main = resolve(mainFolder)
    if (dirname(main) !== main) found.push(join(dirname(main), NOTES_FOLDER))
  }
  for (const copy of copies) {
    let dir = dirname(resolve(copy))
    while (basename(dir) !== NOTES_FOLDER && dirname(dir) !== dir) dir = dirname(dir)
    if (basename(dir) === NOTES_FOLDER) found.push(dir)
  }
  const kept = [...mainFolders, ...originals].map((p) => resolve(p))
  const safe = (folder: string) => basename(folder) === NOTES_FOLDER && dirname(folder) !== folder && kept.every((p) => !isInside(folder, p) && !isInside(p, folder))
  return [...new Set(found.map((f) => resolve(f)))].filter(safe)
}
