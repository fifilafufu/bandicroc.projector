import { describe, expect, it } from 'vitest'
import { matchesSearch, sortFiles } from '../shared/fileSort'
import type { FileEntry } from '../shared/types'

const file = (name: string, added: number, size = 1, modified = added): FileEntry => ({ name, path: name, type: name.endsWith('.pdf') ? 'pdf' : 'image', size, modified, added })
const names = (files: FileEntry[]) => files.map((f) => f.name)
const files = [file('photo 10.jpg', 3, 50), file('photo 2.jpg', 1, 10), file('Notes.pdf', 2, 30), file('a.png', 4, 20)]

describe('sortFiles', () => {
  it('sorts names with numbers as numbers, A to Z and Z to A', () => {
    expect(names(sortFiles(files, { by: 'name', desc: false }))).toEqual(['a.png', 'Notes.pdf', 'photo 2.jpg', 'photo 10.jpg'])
    expect(names(sortFiles(files, { by: 'name', desc: true }))).toEqual(['photo 10.jpg', 'photo 2.jpg', 'Notes.pdf', 'a.png'])
  })
  it('sorts by date added, newest first', () => {
    expect(names(sortFiles(files, { by: 'added', desc: true }))).toEqual(['a.png', 'photo 10.jpg', 'Notes.pdf', 'photo 2.jpg'])
  })
  it('sorts by type, then by name', () => {
    expect(names(sortFiles(files, { by: 'type', desc: false }))).toEqual(['photo 2.jpg', 'photo 10.jpg', 'Notes.pdf', 'a.png'])
  })
  it('sorts by size', () => {
    expect(names(sortFiles(files, { by: 'size', desc: true }))).toEqual(['photo 10.jpg', 'Notes.pdf', 'a.png', 'photo 2.jpg'])
  })
})

describe('matchesSearch', () => {
  it('finds every word in any order, ignoring case and accents', () => {
    expect(matchesSearch('Biology test 3.pdf', 'TEST bio')).toBe(true)
    expect(matchesSearch('Résumé.pdf', 'resume')).toBe(true)
    expect(matchesSearch('Biology.pdf', 'chem')).toBe(false)
    expect(matchesSearch('anything.pdf', '  ')).toBe(true)
  })
})
