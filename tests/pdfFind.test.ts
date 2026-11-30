import { describe, expect, it } from 'vitest'
import { findInPage, findPattern } from '../src/viewer/pdfFind'

describe('findPattern', () => {
  it('is empty for a blank search and treats symbols as plain text', () => {
    expect(findPattern('   ')).toBeNull()
    expect(findPattern('a.b')!.test('axb')).toBe(false)
    expect(findPattern('a.b')!.test('a.b')).toBe(true)
  })
})

describe('findInPage', () => {
  it('ignores case, Polish letters included', () => {
    const hits = findInPage([{ str: 'Łódź i ŁÓDŹ' }], findPattern('łódź')!, 3)
    expect(hits).toEqual([
      { page: 3, parts: [{ item: 0, from: 0, to: 4 }] },
      { page: 3, parts: [{ item: 0, from: 7, to: 11 }] }
    ])
  })

  it('finds a phrase across pieces and across a line end', () => {
    const items = [{ str: 'plamy koloru, k' }, { str: 'ł' }, { str: 'adzionego na', hasEOL: true }, { str: 'płótnie' }]
    expect(findInPage(items, findPattern('kładzionego')!, 0)[0].parts).toEqual([
      { item: 0, from: 14, to: 15 },
      { item: 1, from: 0, to: 1 },
      { item: 2, from: 0, to: 9 }
    ])
    expect(findInPage(items, findPattern('na  płótnie')!, 0)[0].parts).toEqual([
      { item: 2, from: 10, to: 12 },
      { item: 3, from: 0, to: 7 }
    ])
  })

  it('stops at the limit', () => {
    expect(findInPage([{ str: 'aaaaaa' }], findPattern('a')!, 0, 4)).toHaveLength(4)
  })
})
