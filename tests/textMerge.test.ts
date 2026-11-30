import { describe, expect, it } from 'vitest'
import { mergeTextItems, type TextPiece } from '../src/viewer/textMerge'

const piece = (str: string, x: number, width: number, extra: Partial<TextPiece> = {}): TextPiece => ({
  str,
  transform: [14, 0, 0, 14, x, 258],
  width,
  height: 14,
  dir: 'ltr',
  fontName: 'f4',
  ...extra
})

describe('mergeTextItems', () => {
  it('joins a Polish letter drawn from another font back into its word', () => {
    // As read from a real PDF: "k" | "ł" | "adzionego na p" | "ł" | "ótnie".
    const items = [
      piece('rozbiciu plamy koloru, k', 41.9, 166.6),
      piece('ł', 208.5, 3.9, { fontName: 'f10' }),
      piece('adzionego na p', 212.4, 108.2),
      piece('ł', 320.6, 3.9, { fontName: 'f10' }),
      piece('ótnie', 324.5, 36.1)
    ]
    const out = mergeTextItems(items)
    expect(out).toHaveLength(1)
    expect(out[0].str).toBe('rozbiciu plamy koloru, kładzionego na płótnie')
    expect(out[0].fontName).toBe('f4')
    expect(out[0].width).toBeCloseTo(324.5 + 36.1 - 41.9)
  })

  it('keeps pieces apart across a gap, a line end, another line or another size', () => {
    expect(mergeTextItems([piece('a', 0, 10), piece('b', 20, 10)])).toHaveLength(2)
    expect(mergeTextItems([piece('a', 0, 10, { hasEOL: true }), piece('b', 10, 10)])).toHaveLength(2)
    expect(mergeTextItems([piece('a', 0, 10), piece('b', 10, 10, { transform: [14, 0, 0, 14, 10, 240] })])).toHaveLength(2)
    expect(mergeTextItems([piece('a', 0, 10), piece('b', 10, 10, { transform: [20, 0, 0, 20, 10, 258] })])).toHaveLength(2)
  })

  it('carries the line end of the last piece, and never joins across marked-content markers', () => {
    const joined = mergeTextItems([piece('a', 0, 10), piece('b', 10, 10, { hasEOL: true })])
    expect(joined).toHaveLength(1)
    expect(joined[0].hasEOL).toBe(true)
    const marker = { type: 'endMarkedContent' }
    expect(mergeTextItems<object>([piece('a', 0, 10), marker, piece('b', 10, 10)])).toHaveLength(3)
  })

  it('leaves rotated and right-to-left text alone', () => {
    const turned = { transform: [0, 14, -14, 0, 0, 258] }
    expect(mergeTextItems([piece('a', 0, 10, turned), piece('b', 10, 10, turned)])).toHaveLength(2)
    expect(mergeTextItems([piece('a', 0, 10, { dir: 'rtl' }), piece('b', 10, 10, { dir: 'rtl' })])).toHaveLength(2)
  })
})
