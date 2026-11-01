import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isSupportedFile, listCategories } from '../electron/files'

let root: string

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'cm-files-'))
  const touch = (...parts: string[]) => writeFileSync(join(root, ...parts), 'x')
  for (const dir of ['Lectures', 'Lectures/Week 2', 'Readings', 'Week 10', 'Week 9', '.hidden', 'Empty']) {
    mkdirSync(join(root, dir), { recursive: true })
  }
  touch('Lectures', 'intro.pdf')
  touch('Lectures', 'slide.PNG')
  touch('Lectures', 'notes.docx')
  touch('Lectures', 'photo.jpg')
  touch('Lectures', 'Week 2', 'deep.pdf')
  touch('Readings', 'paper.pdf')
  touch('.hidden', 'secret.pdf')
  touch('loose-file.pdf')
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

describe('isSupportedFile', () => {
  it('accepts only PDF and PNG, any case', () => {
    expect(isSupportedFile('a.pdf')).toBe(true)
    expect(isSupportedFile('a.PNG')).toBe(true)
    expect(isSupportedFile('a.jpg')).toBe(false)
    expect(isSupportedFile('a.docx')).toBe(false)
    expect(isSupportedFile('pdf')).toBe(false)
  })
})

describe('listCategories', () => {
  it('lists each visible subfolder once, in natural order', async () => {
    const names = (await listCategories(root)).map((c) => c.name)
    expect(names).toEqual(['Empty', 'Lectures', 'Readings', 'Week 9', 'Week 10'])
  })

  it('counts PDF/PNG files including nested folders, ignoring other types', async () => {
    const counts = Object.fromEntries((await listCategories(root)).map((c) => [c.name, c.fileCount]))
    expect(counts).toEqual({ Empty: 0, Lectures: 3, Readings: 1, 'Week 9': 0, 'Week 10': 0 })
  })
})
