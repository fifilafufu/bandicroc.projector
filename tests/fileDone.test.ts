import { describe, expect, it } from 'vitest'
import { classOfFile, markClassDone } from '../shared/fileDone'
import type { ClassRecord, TimeBlock } from '../shared/types'

const block = (id: string, countsAsLesson?: boolean) => ({ id, title: id, weekday: 0, start: 600, end: 660, countsAsLesson }) as TimeBlock
const FILE = 'C:\\Materials\\Art\\Lesson 1.pdf'

describe('the block a file belongs to', () => {
  const blocks = [block('art'), block('meal', false)]

  it('is the earliest one up to today that isn’t done', () => {
    const records: ClassRecord[] = [
      { blockId: 'art', date: '2026-11-16', files: [FILE], doneAt: '2026-11-16T12:00:00' },
      { blockId: 'art', date: '2026-11-20', files: [FILE] },
      { blockId: 'art', date: '2026-11-27', files: [FILE] }
    ]
    expect(classOfFile(blocks, records, FILE.toUpperCase(), '2026-11-23')).toEqual({ blockId: 'art', date: '2026-11-20' })
  })

  it('else the next one coming', () => {
    const records: ClassRecord[] = [{ blockId: 'art', date: '2026-11-27', files: [FILE] }]
    expect(classOfFile(blocks, records, FILE, '2026-11-23')).toEqual({ blockId: 'art', date: '2026-11-27' })
  })

  it('leaves out cancelled blocks and blocks with no tick circle', () => {
    const records: ClassRecord[] = [
      { blockId: 'art', date: '2026-11-20', files: [FILE], cancelled: true },
      { blockId: 'meal', date: '2026-11-21', files: [FILE] }
    ]
    expect(classOfFile(blocks, records, FILE, '2026-11-23')).toBeNull()
  })
})

describe('ticking a block done', () => {
  it('keeps when it was started and marks it done now', () => {
    const records: ClassRecord[] = [{ blockId: 'art', date: '2026-11-20', startedAt: '2026-11-20T10:00:00' }]
    expect(markClassDone(records, { blockId: 'art', date: '2026-11-20' }, '2026-11-23T17:00:00')).toEqual([
      { blockId: 'art', date: '2026-11-20', startedAt: '2026-11-20T10:00:00', doneAt: '2026-11-23T17:00:00' }
    ])
  })

  it('adds a record for a block that had none', () => {
    expect(markClassDone([], { blockId: 'art', date: '2026-11-27' }, 'now')).toEqual([{ blockId: 'art', date: '2026-11-27', startedAt: 'now', doneAt: 'now' }])
  })
})
