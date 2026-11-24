import { describe, expect, it } from 'vitest'
import { addToGroups, applyLayout, assignFiles, byFileName, categoryOf, chunk, clearFiles, isMainFolder, ownerOf, pinnedBlocks, shownPath, shownTopic, startingLayout, withFileLists, withFolderFiles, withFullPaths } from '../shared/folders'
import type { ClassRecord, TimeBlock } from '../shared/types'

const WEEKENDS = [5, 6]
// Thursday 5 November 2026: the block is on Thursdays.
const TODAY = '2026-11-05'
const block = (patch: Partial<TimeBlock> = {}): TimeBlock => ({ id: 'b', title: 'Geo', emoji: '', color: '#000', weekday: 3, start: 600, end: 660, folder: 'Geo', ...patch })
const files = (n: number) => Array.from({ length: n }, (_, i) => `Geo\\${i + 1}.pdf`)
const byDate = (list: unknown[][]) => [...list].sort((a, b) => String(a[0]).localeCompare(String(b[0])))
const onClasses = (records: ClassRecord[]) => records.filter((r) => r.files?.length).map((r) => [r.date, r.files])

describe('assignFiles', () => {
  it('puts one file on each of the next classes, in order, from today', () => {
    const b = block()
    expect(onClasses(assignFiles([b], [], WEEKENDS, b, files(3), TODAY))).toEqual([
      ['2026-11-05', ['Geo\\1.pdf']],
      ['2026-11-12', ['Geo\\2.pdf']],
      ['2026-11-19', ['Geo\\3.pdf']]
    ])
  })

  it('puts as many per class as set, leaves out what is left out, and starts on the folder start', () => {
    const b = block({ perClass: 2, leftOut: ['Geo\\2.pdf'], folderStart: '2026-11-19' })
    expect(onClasses(assignFiles([b], [], WEEKENDS, b, files(4), TODAY))).toEqual([
      ['2026-11-19', ['Geo\\1.pdf', 'Geo\\3.pdf']],
      ['2026-11-26', ['Geo\\4.pdf']]
    ])
  })

  it('adds files that came later after the last class with files', () => {
    const b = block()
    const first = assignFiles([b], [], WEEKENDS, b, files(2), TODAY)
    const later = assignFiles([b], first, WEEKENDS, b, files(3), '2026-11-06')
    expect(onClasses(later)).toEqual([
      ['2026-11-05', ['Geo\\1.pdf']],
      ['2026-11-12', ['Geo\\2.pdf']],
      ['2026-11-19', ['Geo\\3.pdf']]
    ])
  })

  it('tops up the last class with files to Files per block before starting a new one', () => {
    const b = block({ perClass: 2 })
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\5.pdf'] },
      { blockId: 'b', date: '2026-11-12', files: ['Geo\\2.pdf', 'Geo\\3.pdf'] },
      { blockId: 'b', date: '2026-11-19', files: ['Geo\\4.pdf'] }
    ]
    const withNew = [...files(5), 'Geo\\new.pdf', 'Geo\\newer.pdf', 'Geo\\newest.pdf']
    expect(onClasses(assignFiles([b], records, WEEKENDS, b, withNew.filter((f) => f !== 'Geo\\1.pdf'), TODAY))).toEqual([
      ['2026-11-05', ['Geo\\5.pdf']],
      ['2026-11-12', ['Geo\\2.pdf', 'Geo\\3.pdf']],
      ['2026-11-19', ['Geo\\4.pdf', 'Geo\\new.pdf']],
      ['2026-11-26', ['Geo\\newer.pdf', 'Geo\\newest.pdf']]
    ])
  })

  it("doesn't top up a last class that is already past", () => {
    const b = block({ perClass: 2 })
    const records: ClassRecord[] = [{ blockId: 'b', date: '2026-10-29', files: ['Geo\\1.pdf'] }]
    expect(onClasses(assignFiles([b], records, WEEKENDS, b, files(2), TODAY))).toEqual([
      ['2026-10-29', ['Geo\\1.pdf']],
      ['2026-11-05', ['Geo\\2.pdf']]
    ])
  })

  it('takes files gone from the folder off classes from today on, and keeps past classes and other folders', () => {
    const b = block({ perClass: 2 })
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\0.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\1.pdf', 'Geo\\2.pdf'] },
      { blockId: 'b', date: '2026-11-12', files: ['Geo\\3.pdf', 'Other\\x.pdf'] },
      { blockId: 'b', date: '2026-11-19', files: ['Geo\\4.pdf'], topic: undefined }
    ]
    // 2 and 4 were moved out of the folder.
    expect(byDate(onClasses(assignFiles([b], records, WEEKENDS, b, ['Geo\\0.pdf', 'Geo\\1.pdf', 'Geo\\3.pdf'], TODAY)))).toEqual([
      ['2026-10-29', ['Geo\\0.pdf']],
      ['2026-11-05', ['Geo\\1.pdf']],
      ['2026-11-12', ['Geo\\3.pdf', 'Other\\x.pdf']]
    ])
  })

  it('changes nothing when the folder is as it was', () => {
    const b = block()
    const first = assignFiles([b], [], WEEKENDS, b, files(2), TODAY)
    expect(assignFiles([b], first, WEEKENDS, b, files(2), TODAY)).toBe(first)
  })

  it('skips cancelled classes and classes with a typed topic', () => {
    const b = block()
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-11-05', cancelled: true },
      { blockId: 'b', date: '2026-11-12', topic: 'Test' }
    ]
    expect(onClasses(assignFiles([b], records, WEEKENDS, b, files(1), TODAY))).toEqual([['2026-11-19', ['Geo\\1.pdf']]])
  })

  it('fills the classes of every part of a split block in date order', () => {
    const early = block({ id: 'a', series: 'a', schedule: { kind: 'weekdays', weekdays: [3], until: '2026-11-11' } })
    const late = block({ id: 'c', series: 'a', weekday: 0, schedule: { kind: 'weekdays', weekdays: [0], from: '2026-11-12' } })
    const result = assignFiles([early, late], [], WEEKENDS, late, files(3), TODAY)
    expect(result.map((r) => [r.blockId, r.date])).toEqual([
      ['a', '2026-11-05'],
      ['c', '2026-11-16'],
      ['c', '2026-11-23']
    ])
  })

  it('does nothing without a pinned folder', () => {
    const b = block({ folder: undefined })
    expect(assignFiles([b], [], WEEKENDS, b, files(2), TODAY)).toEqual([])
  })
})

describe('applyLayout', () => {
  it('puts each group on a class from the start on, after taking off what was there from today on', () => {
    const b = block()
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\0.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\1.pdf'] },
      { blockId: 'b', date: '2026-11-26', topic: 'Test' }
    ]
    const layout = { start: '2026-11-19', perClass: 2, leftOut: [], groups: [['Geo\\6.pdf', 'Geo\\1.pdf'], ['Geo\\2.pdf']] }
    expect(onClasses(applyLayout([b], records, WEEKENDS, b, layout, TODAY))).toEqual([
      ['2026-10-29', ['Geo\\0.pdf']],
      ['2026-11-19', ['Geo\\6.pdf', 'Geo\\1.pdf']],
      ['2026-12-03', ['Geo\\2.pdf']]
    ])
  })
})

describe('startingLayout', () => {
  it('shows the files on classes from today on, then the rest in groups', () => {
    const b = block({ perClass: 2, leftOut: ['Geo\\5.pdf'] })
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\1.pdf'] },
      { blockId: 'b', date: '2026-11-12', files: ['Geo\\3.pdf', 'Geo\\2.pdf'] }
    ]
    expect(startingLayout([b], records, WEEKENDS, b, files(6), TODAY)).toEqual({
      start: '2026-11-12',
      perClass: 2,
      leftOut: ['Geo\\5.pdf'],
      groups: [['Geo\\3.pdf', 'Geo\\2.pdf'], ['Geo\\4.pdf', 'Geo\\6.pdf']]
    })
  })

  it('tops up the last group with new files, as assignFiles does', () => {
    const b = block({ perClass: 2 })
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\1.pdf', 'Geo\\2.pdf'] },
      { blockId: 'b', date: '2026-11-12', files: ['Geo\\3.pdf'] }
    ]
    expect(startingLayout([b], records, WEEKENDS, b, files(6), TODAY).groups).toEqual([['Geo\\1.pdf', 'Geo\\2.pdf'], ['Geo\\3.pdf', 'Geo\\4.pdf'], ['Geo\\5.pdf', 'Geo\\6.pdf']])
  })
})

describe('addToGroups', () => {
  it('tops up the last group, then makes new ones', () => {
    expect(addToGroups([['a', 'b'], ['c']], ['d', 'e', 'f', 'g'], 2)).toEqual([['a', 'b'], ['c', 'd'], ['e', 'f'], ['g']])
    expect(addToGroups([['a', 'b']], ['c'], 2)).toEqual([['a', 'b'], ['c']])
    expect(addToGroups([], ['a', 'b', 'c'], 2)).toEqual([['a', 'b'], ['c']])
  })
})

describe('withFolderFiles', () => {
  it('drops files gone from the folder, closes up empty blocks and adds new files at the end', () => {
    const layout = { start: '2026-11-05', perClass: 2, leftOut: ['Geo\\5.pdf', 'Geo\\9.pdf'], groups: [['Geo\\2.pdf'], ['Geo\\9b.pdf'], ['Geo\\1.pdf', 'Geo\\3.pdf'], ['Geo\\4.pdf']] }
    expect(withFolderFiles(layout, ['Geo\\1.pdf', 'Geo\\2.pdf', 'Geo\\3.pdf', 'Geo\\4.pdf', 'Geo\\5.pdf', 'Geo\\6.pdf', 'Geo\\7.pdf', 'Geo\\8.pdf'])).toEqual({
      start: '2026-11-05',
      perClass: 2,
      leftOut: ['Geo\\5.pdf'],
      groups: [['Geo\\2.pdf'], ['Geo\\1.pdf', 'Geo\\3.pdf'], ['Geo\\4.pdf', 'Geo\\6.pdf'], ['Geo\\7.pdf', 'Geo\\8.pdf']]
    })
  })
})

describe('clearFiles', () => {
  it('takes the files off classes from today on and keeps the rest of the record', () => {
    const b = block()
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\0.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\1.pdf'], doneAt: '2026-11-05T11:00' },
      { blockId: 'b', date: '2026-11-12', files: ['Geo\\2.pdf'] }
    ]
    expect(clearFiles([b], records, b, TODAY)).toEqual([
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\0.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: undefined, doneAt: '2026-11-05T11:00' }
    ])
  })
})

describe('helpers', () => {
  it('sorts numbers as numbers', () => {
    expect(['10.pdf', '2.pdf', '1.pdf'].sort(byFileName)).toEqual(['1.pdf', '2.pdf', '10.pdf'])
  })
  it('shows the typed topic first, else the first file name and how many more', () => {
    expect(shownTopic({ topic: 'Test', files: ['Geo\\1 Rivers.pdf'] })).toBe('Test')
    expect(shownTopic({ files: ['Geo\\1 Rivers.pdf'] })).toBe('1 Rivers')
    expect(shownTopic({ files: ['Geo\\1 Rivers.pdf', 'Geo\\1 Sheet.pdf'] })).toBe('1 Rivers +1')
    expect(shownTopic({})).toBeUndefined()
  })
  it('finds the main folder a path is in, and the path from it on', () => {
    const mains = ['D:\\School', 'E:\\Work\\', 'D:\\School\\Extra']
    expect(ownerOf(mains, 'd:\\school\\Geo\\Unit 2')).toBe('D:\\School')
    expect(ownerOf(mains, 'D:\\School\\Extra\\Maps')).toBe('D:\\School\\Extra')
    expect(ownerOf(mains, 'E:\\Work\\Slides')).toBe('E:\\Work\\')
    expect(ownerOf(mains, 'D:\\Schoolwork\\Geo')).toBeNull()
    expect(ownerOf(mains, 'D:\\School')).toBeNull()
    expect(shownPath(mains, 'E:\\Work\\Slides\\1.pdf')).toBe('Slides\\1.pdf')
    expect(categoryOf(mains, 'E:\\Work\\Slides\\Week 2\\1.pdf')).toEqual({ name: 'Slides', path: 'E:\\Work\\Slides' })
    expect(categoryOf(mains, 'E:\\Work\\photo.png')).toEqual({ name: 'Work', path: 'E:\\Work' })
    expect(isMainFolder(mains, 'e:\\work')).toBe(true)
    expect(isMainFolder(mains, 'E:\\Work\\Slides')).toBe(false)
  })
  it('turns pinned paths from the main folder on into full paths, once', () => {
    const b = block({ folder: 'Geo', leftOut: ['Geo\\2.pdf'] })
    const records: ClassRecord[] = [{ blockId: 'b', date: TODAY, files: ['Geo\\1.pdf'] }]
    const full = withFullPaths([b], records, 'D:\\School')
    expect(full.blocks[0]).toMatchObject({ folder: 'D:\\School\\Geo', leftOut: ['D:\\School\\Geo\\2.pdf'] })
    expect(full.records[0].files).toEqual(['D:\\School\\Geo\\1.pdf'])
    const again = withFullPaths(full.blocks, full.records, 'D:\\School')
    expect(again.blocks).toBe(full.blocks)
    expect(again.records).toBe(full.records)
  })
  it('gives one block per pinned series', () => {
    const a = block({ id: 'a', series: 'a' })
    const c = block({ id: 'c', series: 'a' })
    const other = block({ id: 'd', folder: undefined })
    expect(pinnedBlocks([a, c, other]).map((b) => b.id)).toEqual(['a'])
  })
  it('groups files', () => {
    expect(chunk(['a', 'b', 'c'], 2)).toEqual([['a', 'b'], ['c']])
  })
  it('turns an older single file into a list', () => {
    const old = [{ blockId: 'b', date: '2026-11-05', filePath: 'Geo\\1.pdf' }] as unknown as ClassRecord[]
    expect(withFileLists(old)).toEqual([{ blockId: 'b', date: '2026-11-05', files: ['Geo\\1.pdf'] }])
  })
})
