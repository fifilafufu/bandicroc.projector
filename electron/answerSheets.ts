// Answer sheets: Word files the app makes in "Answer sheets" in the app folder. The UI writes their contents; where
// they go is worked out here, and only .docx files right in that folder are read, written or renamed.
import { ipcMain, shell } from 'electron'
import { promises as fs } from 'node:fs'
import { basename, dirname, join, parse, resolve } from 'node:path'
import { ANSWER_SHEETS_FOLDER, newSheetName } from '../shared/answerSheet'
import { snipRenameProblem } from '../shared/snip'
import type { FileEntry } from '../shared/types'
import { appFolder } from './appFolder'

export const answerSheetsFolder = async (): Promise<string> => join(await appFolder(), ANSWER_SHEETS_FOLDER)

/** True for a .docx right in the Answer sheets folder `folder`. */
export function isAnswerSheetIn(folder: string, path: unknown): path is string {
  if (typeof path !== 'string' || !path.toLowerCase().endsWith('.docx')) return false
  const full = resolve(path)
  return dirname(full).toLowerCase() === resolve(folder).toLowerCase() && !basename(full).startsWith('.')
}

export const isAnswerSheet = async (path: unknown): Promise<boolean> => isAnswerSheetIn(await answerSheetsFolder(), path)

async function entryOf(path: string): Promise<FileEntry | null> {
  const stat = await fs.stat(path).catch(() => null)
  if (!stat?.isFile()) return null
  return { name: basename(path), path, type: 'word', size: stat.size, modified: stat.mtimeMs, added: stat.birthtimeMs || stat.mtimeMs, answerSheet: true }
}

/** The answer sheets, newest first. */
async function listSheets(): Promise<FileEntry[]> {
  const folder = await answerSheetsFolder()
  const names = await fs.readdir(folder).catch(() => [] as string[])
  const entries = await Promise.all(names.map((n) => join(folder, n)).filter((p) => isAnswerSheetIn(folder, p)).map(entryOf))
  return entries.filter((e): e is FileEntry => e !== null).sort((a, b) => b.modified - a.modified)
}

/** A Word file is a zip: anything else isn't one. */
function checkWord(bytes: unknown): asserts bytes is Uint8Array {
  if (!(bytes instanceof Uint8Array) || bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error('This isn’t a Word file.')
}

/** Writes through a temp file, so a crash mid-write never leaves a half-written sheet. */
async function writeSafely(target: string, bytes: Uint8Array): Promise<void> {
  const { name, ext } = parse(target)
  const temp = join(dirname(target), `.${name}.saving${ext}`)
  await fs.writeFile(temp, bytes)
  await fs.rename(temp, target)
}

export function registerAnswerSheetIpc(): void {
  ipcMain.handle('answers:list', () => listSheets())
  ipcMain.handle('answers:entry', async (_e, path: unknown) => ((await isAnswerSheet(path)) ? entryOf(path as string) : null))
  ipcMain.handle('answers:new', async (_e, bytes: unknown) => {
    checkWord(bytes)
    const folder = await answerSheetsFolder()
    await fs.mkdir(folder, { recursive: true })
    for (let tries = 0; ; tries++) {
      const path = join(folder, newSheetName(await fs.readdir(folder).catch(() => [])))
      try {
        await fs.writeFile(path, bytes, { flag: 'wx' })
        return entryOf(path)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || tries > 5) throw error
      }
    }
  })
  ipcMain.handle('answers:save', async (_e, path: unknown, bytes: unknown) => {
    if (typeof path !== 'string' || !(await isAnswerSheet(path))) throw new Error('This isn’t an answer sheet.')
    checkWord(bytes)
    await writeSafely(path, bytes)
  })
  ipcMain.handle('answers:rename', async (_e, path: unknown, wanted: unknown) => {
    if (typeof path !== 'string' || !(await isAnswerSheet(path))) throw new Error('This isn’t an answer sheet.')
    const name = typeof wanted === 'string' ? wanted.trim().replace(/\.docx$/i, '').trim() : ''
    const problem = snipRenameProblem(name)
    if (problem) throw new Error(problem)
    const target = join(dirname(path), `${name}.docx`)
    if (target.toLowerCase() !== path.toLowerCase() && (await fs.access(target).then(() => true, () => false))) throw new Error('An answer sheet with that name is already there.')
    await fs.rename(path, target)
    return entryOf(target)
  })
  ipcMain.handle('answers:open-folder', async () => {
    const folder = await answerSheetsFolder()
    await fs.mkdir(folder, { recursive: true })
    await shell.openPath(folder)
  })
}
