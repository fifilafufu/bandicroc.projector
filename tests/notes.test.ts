import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { promises as fs } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import type { FileEntry } from '../shared/types'
import { exportPathFor, isNoteCopy, notesFoldersToRemove, notesNameFor, originalNameOf, notesPathFor, openNotes, rootsIn, shownNotesPath, withNotes, worksheetPathFor, writeNoteCopy, writeNoteMarks } from '../electron/notes'

const main = join('C:/', 'school', 'Materials')
const app = join('C:/', 'Users', 'me', 'Documents', 'Bandicroc Projector')
const roots = rootsIn(app, 'Materials')

describe('notesPathFor', () => {
  it("mirrors the main folder's folders in its own folder in the app folder's My notes", () => {
    expect(notesPathFor(roots, main, join(main, 'TESTY', 'Part 1', 'test.pdf'))).toBe(join(app, 'My notes', 'Materials', 'TESTY', 'Part 1', 'test.pdf'))
  })
  it('puts exports in Import-export notes, mirrored the same way', () => {
    expect(exportPathFor(roots, main, join(main, 'TESTY', 'a.png'))).toBe(join(app, 'Import-export notes', 'Materials', 'TESTY', 'a.png'))
  })
  it('never points inside the main folder or at the original', () => {
    const original = join(main, 'MAPY', 'map.png')
    const target = notesPathFor(roots, main, original)!
    expect(target).not.toBe(original)
    expect(target.startsWith(main + '\\') || target.startsWith(main + '/')).toBe(false)
  })
  it('refuses an app folder inside the main folder', () => {
    const inside = rootsIn(join(main, 'Bandicroc Projector'), 'Materials')
    expect(notesPathFor(inside, main, join(main, 'TESTY', 'a.pdf'))).toBeNull()
  })
  it('refuses files outside the main folder', () => {
    expect(notesPathFor(roots, main, join('C:/', 'school', 'other.pdf'))).toBeNull()
    expect(notesPathFor(roots, main, join(main, '..', 'Materials2', 'a.pdf'))).toBeNull()
  })
  it('refuses other file types', () => {
    expect(notesPathFor(roots, main, join(main, 'TESTY', 'notes.txt'))).toBeNull()
  })
})

describe('notesNameFor', () => {
  it("is the main folder's name, made unique", () => {
    expect(notesNameFor(main, [])).toBe('Materials')
    expect(notesNameFor(join('D:/', 'other', 'Materials'), ['materials', 'Materials 2'])).toBe('Materials 3')
  })
})

describe('originalNameOf', () => {
  it('gives the file that marks and base pages in My notes belong to', () => {
    expect(originalNameOf('Oils.PDF.marks.json')).toBe('oils.pdf')
    expect(originalNameOf('a.pdf.base.pdf')).toBe('a.pdf')
    expect(originalNameOf('Painting')).toBe('painting')
  })
})

describe('shownNotesPath', () => {
  it('shows the path from the app folder on', () => {
    expect(shownNotesPath(app, join(app, 'My notes', 'Materials', 'TESTY', 'a.pdf'))).toBe(join('My notes', 'Materials', 'TESTY', 'a.pdf'))
  })
})

describe('isNoteCopy', () => {
  it('accepts shown files in My notes and Import-export notes only', () => {
    expect(isNoteCopy(app, join(app, 'My notes', 'Materials', 'a.pdf'))).toBe(true)
    expect(isNoteCopy(app, join(app, 'Import-export notes', 'Materials', 'a.pdf'))).toBe(true)
    expect(isNoteCopy(app, join(app, 'My notes', 'Materials', 'a.pdf.marks.json'))).toBe(false)
    expect(isNoteCopy(app, join(app, 'Import-export settings', 'plan.pdf'))).toBe(false)
    expect(isNoteCopy(app, join(main, 'TESTY', 'a.pdf'))).toBe(false)
  })
})

describe('notesFoldersToRemove', () => {
  it("takes the app folder's notes folders and old My notes, never Import-export settings or the materials", () => {
    expect(notesFoldersToRemove(app, [main], [], [])).toEqual([join(app, 'My notes'), join(app, 'Import-export notes'), join('C:/', 'school', 'My notes')].map((p) => resolve(p)))
  })
})

describe('notes on disk', () => {
  let dir: string
  let materials: string
  let file: FileEntry
  const roots = () => rootsIn(join(dir, 'Bandicroc Projector'), 'Materials')
  const target = () => notesPathFor(roots(), materials, file.path)!
  const exported = () => exportPathFor(roots(), materials, file.path)!
  const listed = async () => (await withNotes(roots(), materials, [{ title: '', files: [file] }]))[0].files[0]

  beforeEach(async () => {
    dir = await fs.mkdtemp(join(tmpdir(), 'notes-'))
    materials = join(dir, 'Materials')
    file = { name: 'a.pdf', path: join(materials, 'TESTY', 'a.pdf'), type: 'pdf', size: 1000, modified: 0, added: 0 }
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
  it('an export goes to Import-export notes and doesn’t count as the notes’ size', async () => {
    await writeNoteMarks(target(), {}, false)
    await writeNoteCopy(exported(), new Uint8Array(500))
    expect((await listed()).notes).toMatchObject({ exported: true, size: 2, path: exported() })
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
  it('a marks file that can’t be read opens with no marks, and is kept aside before anything writes over it', async () => {
    await writeNoteMarks(target(), {}, false)
    await fs.writeFile(`${target()}.marks.json`, '{"0": [{"id"')
    expect(await openNotes(target())).toEqual({ marks: {}, base: null })
    const kept = (await fs.readdir(dirname(target()))).filter((name) => name.includes('.marks.json.broken-'))
    expect(kept).toHaveLength(1)
    expect(await fs.readFile(join(dirname(target()), kept[0]), 'utf8')).toBe('{"0": [{"id"')
  })
})

describe('worksheetPathFor', () => {
  const sheet = join(main, 'Bio', 'Sheet 3.docx')
  it('puts my name in front when signed, and keeps the file name when not', () => {
    expect(worksheetPathFor(roots, main, sheet, 'Ada Lovelace', true)).toBe(join(app, 'My notes', 'Materials', 'Bio', 'Ada Lovelace Sheet 3.docx'))
    expect(worksheetPathFor(roots, main, sheet, 'Ada Lovelace', false)).toBe(join(app, 'My notes', 'Materials', 'Bio', 'Sheet 3.docx'))
    expect(worksheetPathFor(roots, main, sheet, '', false)).toBe(join(app, 'My notes', 'Materials', 'Bio', 'Sheet 3.docx'))
    expect(worksheetPathFor(roots, main, sheet, '', true)).toBeNull()
  })
})
