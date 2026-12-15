import { promises as fs } from 'node:fs'
import { basename, dirname, join, parse, relative, resolve } from 'node:path'
import type { FileEntry, FileSection, NotesOpened, ResetFolders } from '../shared/types'
import { cleanOwnerName, ownerFileName } from '../shared/docx'
import { ANSWER_SHEETS_FOLDER } from '../shared/answerSheet'
import { isInside, isSupportedFile } from './files'

/** The app folder ("Bandicroc Projector") and the folders in it. */
export const APP_FOLDER = 'Bandicroc Projector'
export const NOTES_FOLDER = 'My notes'
export const NOTES_IO_FOLDER = 'Import-export notes'
export const SETTINGS_IO_FOLDER = 'Import-export settings'

/** Where one main folder's notes go: its own folder in My notes, and its own in Import-export notes. */
export interface NotesRoots {
  /** <app folder>\My notes\<main folder's name>: marks, base pages and filled-in worksheets. */
  notes: string
  /** <app folder>\Import-export notes\<main folder's name>: exported copies merged with their notes. */
  exports: string
}

export const rootsIn = (appFolder: string, name: string): NotesRoots => ({ notes: join(appFolder, NOTES_FOLDER, name), exports: join(appFolder, NOTES_IO_FOLDER, name) })

/**
 * The same place as `original` has in its main folder, under `root`: the same folders and file name. Null when there
 * is no safe place for it: the file isn't one the app shows inside the main folder, or the place would be inside the
 * main folder (the originals are never written).
 */
function mirrorPath(root: string, mainFolder: string, original: string): string | null {
  const main = resolve(mainFolder)
  if (!isSupportedFile(original) || !isInside(main, original)) return null
  const rel = relative(main, resolve(original))
  if (!rel) return null
  const target = join(root, rel)
  // Belt and braces: the copy must land under its root and never inside the main folder.
  if (!isInside(root, target) || isInside(main, target) || isInside(root, main)) return null
  return target
}

/** Where the notes of `original` are kept: its place mirrored in the main folder's My notes folder. */
export const notesPathFor = (roots: NotesRoots, mainFolder: string, original: string): string | null => mirrorPath(roots.notes, mainFolder, original)

/** Where `original` merged with its notes is exported: its place mirrored in the main folder's Import-export notes folder. */
export const exportPathFor = (roots: NotesRoots, mainFolder: string, original: string): string | null => mirrorPath(roots.exports, mainFolder, original)

export const isWordFile = (path: string): boolean => path.toLowerCase().endsWith('.docx')

/**
 * Where the filled-in copy of a Word worksheet goes: in My notes, in the same folder as the original has, as
 * "<my name> <file>.docx" when `signed` (Sign my work), else "<file>.docx". Null when signed without a name, or when
 * there is no safe place for it.
 */
export function worksheetPathFor(roots: NotesRoots, mainFolder: string, original: string, owner: string, signed = true): string | null {
  const mirror = notesPathFor(roots, mainFolder, original)
  if (!mirror || !isWordFile(original)) return null
  if (!signed) return mirror
  if (!cleanOwnerName(owner)) return null
  return join(dirname(mirror), ownerFileName(owner, basename(original)))
}

/** True for a file the app shows that is inside the app folder's My notes or Import-export notes. */
export function isNoteCopy(appFolder: string, path: string): boolean {
  return isSupportedFile(path) && (isInside(join(appFolder, NOTES_FOLDER), path) || isInside(join(appFolder, NOTES_IO_FOLDER), path))
}

/** The editable marks of a file are kept in a small file next to its place in My notes. */
const marksPathFor = (notes: string): string => `${notes}.marks.json`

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

/** Saves a file the app made (an exported copy, a filled-in worksheet), replacing an earlier one. */
export async function writeNoteCopy(target: string, bytes: Uint8Array): Promise<void> {
  await fs.mkdir(dirname(target), { recursive: true })
  await writeSafely(target, bytes)
}

/** The marks kept for a file, and the base page they go on (null means the original). */
export async function openNotes(target: string): Promise<NotesOpened> {
  const base = basePathFor(target)
  const marksPath = marksPathFor(target)
  const text = await fs.readFile(marksPath, 'utf8').catch(() => null)
  const hasBase = (): Promise<boolean> => fs.access(base).then(() => true, () => false)
  if (text !== null) {
    try {
      return { marks: JSON.parse(text), base: (await hasBase()) ? base : null }
    } catch {
      // The marks file can't be read: kept as "<file>.marks.json.broken-<time>" before the next save writes over it,
      // and the file opens with no marks instead of not at all.
      await fs.copyFile(marksPath, `${marksPath}.broken-${new Date().toISOString().replace(/[:.]/g, '-')}`).catch(() => undefined)
      return { marks: {}, base: (await hasBase()) ? base : null }
    }
  }
  // No marks kept (an older copy): the copy itself becomes the base page, moved so it isn't stored twice. If it's open
  // in another program it can't be moved, so it's copied instead.
  await fs.rename(target, base).catch(() => fs.copyFile(target, base))
  await writeSafely(marksPath, '{}')
  return { marks: {}, base }
}

/** Adds each file's notes, looked up on disk so notes deleted in Explorer are gone from the list too. */
export async function withNotes(roots: NotesRoots, mainFolder: string, sections: FileSection[]): Promise<FileSection[]> {
  const addNotes = async (file: FileEntry): Promise<FileEntry> => {
    const path = notesPathFor(roots, mainFolder, file.path)
    const exported = exportPathFor(roots, mainFolder, file.path)
    // A Word file has no marks: its notes are its filled-in copy, added by the caller.
    if (!path || !exported || file.type === 'word') return file
    const statOf = (p: string) => fs.stat(p).catch(() => null)
    const [copy, oldCopy, marks, base] = await Promise.all([statOf(exported), statOf(path), statOf(marksPathFor(path)), statOf(basePathFor(path))])
    // An older copy kept in My notes that hasn't been opened yet has no marks file; the copy is all there is.
    if (!marks && !oldCopy) return file
    const size = marks ? marks.size + (base?.size ?? 0) : oldCopy!.size
    // What the notes entry shows: the exported copy, else an older copy with the marks drawn in.
    const shown = copy ? exported : oldCopy ? path : null
    return { ...file, notes: { path: shown ?? path, exported: shown !== null, size, modified: (copy ?? marks ?? oldCopy)!.mtimeMs } }
  }
  return Promise.all(sections.map(async (s) => ({ ...s, files: await Promise.all(s.files.map(addNotes)) })))
}

/**
 * What Reset everything moves to the Recycle Bin, as ticked: My notes (with old "My notes" folders, and the Answer sheets folder), Import-export
 * notes and Import-export settings. The same safety as notesFoldersToRemove: never a main folder, around one or inside one.
 */
export function resetFoldersToRemove(appFolder: string, mainFolders: string[], copies: string[], originals: string[], remove: ResetFolders): string[] {
  const notes = notesFoldersToRemove(appFolder, mainFolders, copies, originals).filter((f) => (basename(f) === NOTES_FOLDER ? remove.notes : remove.notesIo))
  const settingsIo = resolve(join(appFolder, SETTINGS_IO_FOLDER))
  const kept = [...mainFolders, ...originals].map((p) => resolve(p))
  const settingsSafe = remove.settingsIo && kept.every((p) => !isInside(settingsIo, p) && !isInside(p, settingsIo))
  // The answer sheets I typed belong to no main folder, and are kept with my notes: ticking My notes takes them too.
  const answers = resolve(join(appFolder, ANSWER_SHEETS_FOLDER))
  const answersSafe = remove.notes && kept.every((p) => !isInside(answers, p) && !isInside(p, answers))
  return [...notes, ...(answersSafe ? [answers] : []), ...(settingsSafe ? [settingsIo] : [])]
}

/** Short form for messages: the path from the app folder on, such as "My notes\Materials\Art\Oils.pdf". */
export const shownNotesPath = (appFolder: string, target: string): string => relative(appFolder, target) || basename(target)

/**
 * The folders a hard reset moves to the Recycle Bin: the app folder's My notes and Import-export notes, any old
 * "My notes" next to a main folder, and the "My notes" folders holding copies in the notes index. Only folders that
 * are not, do not hold and do not sit inside a main folder or an original file, so the materials can never go with them.
 */
export function notesFoldersToRemove(appFolder: string, mainFolders: string[], copies: string[], originals: string[]): string[] {
  const found: string[] = [join(appFolder, NOTES_FOLDER), join(appFolder, NOTES_IO_FOLDER)]
  for (const mainFolder of mainFolders) {
    const main = resolve(mainFolder)
    if (dirname(main) !== main) found.push(join(dirname(main), NOTES_FOLDER))
  }
  for (const copy of copies) {
    let dir = dirname(resolve(copy))
    while (basename(dir) !== NOTES_FOLDER && basename(dir) !== NOTES_IO_FOLDER && dirname(dir) !== dir) dir = dirname(dir)
    if (basename(dir) === NOTES_FOLDER || basename(dir) === NOTES_IO_FOLDER) found.push(dir)
  }
  const kept = [...mainFolders, ...originals].map((p) => resolve(p))
  const named = (folder: string) => basename(folder) === NOTES_FOLDER || basename(folder) === NOTES_IO_FOLDER
  const safe = (folder: string) => named(folder) && dirname(folder) !== folder && kept.every((p) => !isInside(folder, p) && !isInside(p, folder))
  return [...new Set(found.map((f) => resolve(f)))].filter(safe)
}

/** A name for a main folder's notes folder: its own name, made unique among the names already given (" 2", " 3"…). */
export function notesNameFor(mainFolder: string, taken: string[]): string {
  const base = basename(resolve(mainFolder)).replace(/[\\/:*?"<>|]/g, '').trim() || 'Main folder'
  const used = new Set(taken.map((t) => t.toLowerCase()))
  let name = base
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} ${n}`
  return name
}

/** The file a file in My notes belongs to: "a.pdf.marks.json" and the base page "a.pdf.base.pdf" are a.pdf's. Lower case. */
export function originalNameOf(entry: string): string {
  const name = entry.toLowerCase()
  if (name.endsWith('.marks.json')) return name.slice(0, -'.marks.json'.length)
  return name.replace(/\.base\.(pdf|png|jpe?g)$/, '')
}
