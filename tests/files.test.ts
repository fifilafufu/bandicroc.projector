import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isInside, isSupportedFile, listCategories, listCategoryFiles } from '../electron/files'

let root: string

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'cm-files-'))
  const touch = (...parts: string[]) => writeFileSync(join(root, ...parts), 'x')
  for (const dir of ['Lectures', 'Lectures/Week 2', 'Lectures/Week 10', 'Lectures/Week 2/Extra', 'Lectures/Only docs', 'Lectures/Only text', 'Readings', 'Week 10', 'Week 9', '.hidden', 'Empty']) {
    mkdirSync(join(root, dir), { recursive: true })
  }
  touch('Lectures', 'intro.pdf')
  touch('Lectures', 'slide.PNG')
  touch('Lectures', 'notes.docx')
  touch('Lectures', 'photo.jpg')
  touch('Lectures', 'scan.JPEG')
  touch('Lectures', 'Week 2', 'deep.pdf')
  touch('Lectures', 'Week 10', 'later.pdf')
  touch('Lectures', 'Week 2', 'Extra', 'bonus.png')
  touch('Lectures', 'Only docs', 'readme.docx')
  touch('Lectures', 'Only docs', '~$readme.docx')
  touch('Lectures', 'Only text', 'readme.txt')
  touch('Lectures', 'old.doc')
  touch('Lectures', 'sheet.pages')
  touch('Lectures', 'Lecture 10.pdf')
  touch('Lectures', 'Lecture 9.pdf')
  touch('Readings', 'paper.pdf')
  touch('.hidden', 'secret.pdf')
  touch('loose-file.pdf')
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('isSupportedFile', () => {
  it('accepts only PDF, PNG, JPG and Word (.docx), any case', () => {
    expect(isSupportedFile('a.pdf')).toBe(true)
    expect(isSupportedFile('a.PNG')).toBe(true)
    expect(isSupportedFile('a.jpg')).toBe(true)
    expect(isSupportedFile('a.Jpeg')).toBe(true)
    expect(isSupportedFile('a.gif')).toBe(false)
    expect(isSupportedFile('a.docx')).toBe(true)
    expect(isSupportedFile('a.DOCX')).toBe(true)
    expect(isSupportedFile('a.doc')).toBe(false)
    expect(isSupportedFile('a.pages')).toBe(false)
    expect(isSupportedFile('pdf')).toBe(false)
  })
})

describe('listCategories', () => {
  it('lists each visible subfolder once, in natural order', async () => {
    const names = (await listCategories(root)).map((c) => c.name)
    expect(names).toEqual(['Empty', 'Lectures', 'Readings', 'Week 9', 'Week 10'])
  })

  it('counts PDF, PNG, JPG and Word files including nested folders, ignoring other types', async () => {
    const counts = Object.fromEntries((await listCategories(root)).map((c) => [c.name, c.fileCount]))
    expect(counts).toEqual({ Empty: 0, Lectures: 11, Readings: 1, 'Week 9': 0, 'Week 10': 0 })
  })
})

describe('listCategoryFiles', () => {
  it('puts direct files first, then one section per nested folder, skipping folders without shown files and the lock files of Word', async () => {
    const sections = await listCategoryFiles(join(root, 'Lectures'))
    expect(sections.map((s) => [s.title, s.files.map((f) => f.name)])).toEqual([
      ['', ['intro.pdf', 'Lecture 9.pdf', 'Lecture 10.pdf', 'notes.docx', 'photo.jpg', 'scan.JPEG', 'slide.PNG']],
      ['Only docs', ['readme.docx']],
      ['Week 2', ['deep.pdf']],
      ['Week 2 / Extra', ['bonus.png']],
      ['Week 10', ['later.pdf']]
    ])
  })

  it('tags file types', async () => {
    const [direct] = await listCategoryFiles(join(root, 'Lectures'))
    expect(direct.files.find((f) => f.name === 'slide.PNG')?.type).toBe('image')
    expect(direct.files.find((f) => f.name === 'photo.jpg')?.type).toBe('image')
    expect(direct.files.find((f) => f.name === 'intro.pdf')?.type).toBe('pdf')
    expect(direct.files.find((f) => f.name === 'notes.docx')?.type).toBe('word')
  })
})

describe('isInside', () => {
  it('only allows paths within the folder', () => {
    expect(isInside(root, join(root, 'Lectures', 'intro.pdf'))).toBe(true)
    expect(isInside(root, join(root, '..', 'elsewhere.pdf'))).toBe(false)
    expect(isInside(join(root, 'Lectures'), join(root, 'Lectures2', 'x.pdf'))).toBe(false)
  })
})
