import { describe, expect, it } from 'vitest'
import { changeClass } from '../shared/classes'
import { assignFiles, slideFiles } from '../shared/folders'
import type { ClassRecord, TimeBlock } from '../shared/types'

const WEEKENDS = [5, 6]
// Thursday 5 November 2026: the block is on Thursdays.
const TODAY = '2026-11-05'
const block = (patch: Partial<TimeBlock> = {}): TimeBlock => ({ id: 'b', title: 'Geo', emoji: '', color: '#000', weekday: 3, start: 600, end: 660, folder: 'Geo', ...patch })
const files = (n: number) => Array.from({ length: n }, (_, i) => `Geo\\${i + 1}.pdf`)
const onClasses = (records: ClassRecord[]) =>
  records
    .filter((r) => r.files?.length)
    .map((r) => [r.date, r.files])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
const cancel = (b: TimeBlock, records: ClassRecord[], date: string, cancelled = true) => slideFiles([b], records, changeClass(records, b.id, date, { cancelled }), WEEKENDS, b, date, TODAY)

describe('slideFiles', () => {
  it("cancelling a class moves its lesson to the next one, and every later lesson one class on", () => {
    const b = block()
    const start = assignFiles([b], [], WEEKENDS, b, files(3), TODAY)
    expect(onClasses(cancel(b, start, '2026-11-05'))).toEqual([
      ['2026-11-12', ['Geo\\1.pdf']],
      ['2026-11-19', ['Geo\\2.pdf']],
      ['2026-11-26', ['Geo\\3.pdf']]
    ])
  })

  it('bringing it back pulls them all one class back', () => {
    const b = block()
    const start = assignFiles([b], [], WEEKENDS, b, files(3), TODAY)
    expect(onClasses(cancel(b, cancel(b, start, '2026-11-05'), '2026-11-05', false))).toEqual(onClasses(start))
  })

  it('a missed class before today goes to the next open one; done classes and typed topics keep theirs', () => {
    const b = block()
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\1.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\2.pdf'], startedAt: '2026-11-05T10:00:00', doneAt: '2026-11-05T11:00:00' },
      { blockId: 'b', date: '2026-11-12', topic: 'Test' },
      { blockId: 'b', date: '2026-11-19', files: ['Geo\\3.pdf'] }
    ]
    expect(onClasses(cancel(b, records, '2026-10-29'))).toEqual([
      ['2026-11-05', ['Geo\\2.pdf']],
      ['2026-11-19', ['Geo\\1.pdf']],
      ['2026-11-26', ['Geo\\3.pdf']]
    ])
  })

  it('cancelling a missed class slides the files of later missed classes too, so the order stays', () => {
    const b = block()
    const records: ClassRecord[] = [
      { blockId: 'b', date: '2026-10-22', files: ['Geo\\1.pdf'] },
      { blockId: 'b', date: '2026-10-29', files: ['Geo\\2.pdf'] },
      { blockId: 'b', date: '2026-11-05', files: ['Geo\\3.pdf'] }
    ]
    expect(onClasses(cancel(b, records, '2026-10-22'))).toEqual([
      ['2026-10-29', ['Geo\\1.pdf']],
      ['2026-11-05', ['Geo\\2.pdf']],
      ['2026-11-12', ['Geo\\3.pdf']]
    ])
  })

  it('keeps several files per class together', () => {
    const b = block({ perClass: 2 })
    const start = assignFiles([b], [], WEEKENDS, b, files(4), TODAY)
    expect(onClasses(cancel(b, start, '2026-11-12'))).toEqual([
      ['2026-11-05', ['Geo\\1.pdf', 'Geo\\2.pdf']],
      ['2026-11-19', ['Geo\\3.pdf', 'Geo\\4.pdf']]
    ])
  })

  it('leaves a block without a pinned folder alone', () => {
    const b = block({ folder: undefined })
    const records: ClassRecord[] = [{ blockId: 'b', date: '2026-11-05', files: ['x.pdf'] }]
    const after = changeClass(records, 'b', '2026-11-05', { cancelled: true })
    expect(slideFiles([b], records, after, WEEKENDS, b, '2026-11-05', TODAY)).toBe(after)
  })
})
