import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import { notesPathFor, shownNotesPath } from '../electron/notes'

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
