import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FileEntry } from '../shared/types'
import { isNoteCopy, notesPathFor, openNotes, shownNotesPath, withNotes, writeNoteCopy, writeNoteMarks } from '../electron/notes'

const main = join('C:/', 'school', 'Materials')

describe('notesPathFor', () => {
  it('mirrors the category and sub-folders in "My notes" next to the main folder', () => {
    expect(notesPathFor(main, join(main, 'TESTY', 'Part 1', 'test.pdf'))).toBe(join('C:/', 'school', 'My notes', 'TESTY', 'Part 1', 'test.pdf'))
  })
  it('never points inside the main folder or at the original', () => {
    const original = join(main, 'MAPY', 'map.png')
    const target = notesPathFor(main, original)!
    expect(target).not.toBe(original)
    expect(target.startsWith(main + '\\') || target.startsWith(main + '/')).toBe(false)
  })
  it('refuses files outside the main folder', () => {
    expect(notesPathFor(main, join('C:/', 'school', 'other.pdf'))).toBeNull()
    expect(notesPathFor(main, join(main, '..', 'Materials2', 'a.pdf'))).toBeNull()
  })
  it('refuses other file types', () => {
    expect(notesPathFor(main, join(main, 'TESTY', 'notes.docx'))).toBeNull()
  })
  it('refuses a main folder that is a drive root', () => {
    const root = join('D:', '/')
    expect(notesPathFor(root, join(root, 'TESTY', 'a.pdf'))).toBeNull()
  })
})

describe('shownNotesPath', () => {
  it('shows the path from "My notes" on', () => {
    expect(shownNotesPath(main, join('C:/', 'school', 'My notes', 'TESTY', 'a.pdf'))).toBe(join('My notes', 'TESTY', 'a.pdf'))
  })
})

describe('isNoteCopy', () => {
  const notes = join('C:/', 'school', 'My notes')

  it('accepts PDF/PNG/JPG files in "My notes" only', () => {
    expect(isNoteCopy(main, join(notes, 'TESTY', 'a.pdf'))).toBe(true)
    expect(isNoteCopy(main, join(notes, 'TESTY', 'a.pdf.marks.json'))).toBe(false)
    expect(isNoteCopy(main, join('C:/', 'school', 'My notes 2', 'a.pdf'))).toBe(false)
    expect(isNoteCopy(main, join(main, 'TESTY', 'a.pdf'))).toBe(false)
  })
})

describe('notes on disk', () => {
  let dir: string
  let materials: string
  let file: FileEntry
  const target = () => notesPathFor(materials, file.path)!
  const listed = async () => (await withNotes(materials, [{ title: '', files: [file] }]))[0].files[0]

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'notes-'))
    materials = join(dir, 'Materials')
    file = { name: 'a.pdf', path: join(materials, 'TESTY', 'a.pdf'), type: 'pdf', size: 1000, modified: 0 }
  })
  afterEach(() => fs.rm(dir, { recursive: true, force: true }))

  it('saving keeps only the small marks file, with no full copy', async () => {
    await writeNoteMarks(target(), { 0: [] }, false)
    await expect(fs.access(target())).rejects.toThrow()
    expect((await listed()).notes).toMatchObject({ exported: false, size: 8 })
  })
  it('lists nothing for a file without notes', async () => {
    expect((await listed()).notes).toBeUndefined()
  })
  it('an export sits next to the marks and doesn’t count as their size', async () => {
    await writeNoteMarks(target(), {}, false)
    await writeNoteCopy(target(), new Uint8Array(500))
    expect((await listed()).notes).toMatchObject({ exported: true, size: 2 })
  })
  it('an older copy becomes the base page, moved rather than stored twice', async () => {
    await writeNoteCopy(target(), new Uint8Array(500))
    expect((await listed()).notes).toMatchObject({ exported: true, size: 500 })
    const opened = await openNotes(target())
    expect(opened.marks).toEqual({})
    expect(opened.base).toBe(`${target()}.base.pdf`)
    await expect(fs.access(target())).rejects.toThrow()
    expect((await listed()).notes).toMatchObject({ exported: false, size: 502 })
  })
  it('notes saved on the original drop the base page; ones saved on it keep it', async () => {
    await writeNoteCopy(target(), new Uint8Array(500))
    await openNotes(target())
    await writeNoteMarks(target(), { 0: [] }, true)
    expect((await openNotes(target())).base).not.toBeNull()
    await writeNoteMarks(target(), { 0: [] }, false)
    expect((await openNotes(target())).base).toBeNull()
  })
})
