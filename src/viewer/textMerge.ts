// Joins pdf.js text pieces that touch on one line into one piece.
// Some PDFs draw Polish letters (ł, ą, ę…) from a second font, so pdf.js splits "kładzionego" into "k", "ł" and
// "adzionego". Each piece becomes its own span in the text layer, and a double-click (or Ctrl+F) can't see the word
// across them. Joined, the word is one piece again.

/** The parts of a pdf.js TextItem this needs; anything else on the item is kept as it is. */
export interface TextPiece {
  str: string
  /** [a, b, c, d, x, y]: size and direction, then where the text starts (PDF points). */
  transform: number[]
  width: number
  height: number
  hasEOL?: boolean
  dir?: string
  fontName?: string
}

/** How far apart (as a share of the font size) two pieces can be and still count as touching. */
const GAP = 0.15

function same(a: number, b: number, size: number): boolean {
  return Math.abs(a - b) <= size * 0.02
}

/** Whether `next` carries straight on from `prev` on the same line, in the same size and direction. */
function touches(prev: TextPiece, next: TextPiece): boolean {
  const [a, b, c, d, x, y] = prev.transform
  const [na, nb, nc, nd, nx, ny] = next.transform
  // Only plain left-to-right text: no rotation, skew or mirroring.
  if (b !== 0 || c !== 0 || nb !== 0 || nc !== 0 || a <= 0 || d <= 0) return false
  if (prev.hasEOL || !prev.str || !next.str || (prev.dir ?? 'ltr') !== 'ltr' || (next.dir ?? 'ltr') !== 'ltr') return false
  const size = Math.max(Math.abs(d), Math.abs(nd))
  if (!same(a, na, size) || !same(d, nd, size) || !same(y, ny, size)) return false
  const end = x + prev.width
  return nx >= end - size * GAP && nx <= end + size * GAP
}

/**
 * Joins touching pieces. Items that aren't text (marked-content markers) stay where they are and also stop a join,
 * so the text layer's structure doesn't change.
 */
export function mergeTextItems<T extends object>(items: T[]): T[] {
  const out: T[] = []
  for (const item of items) {
    const prev = out[out.length - 1] as TextPiece | undefined
    const next = item as unknown as TextPiece
    if (prev && 'str' in prev && 'str' in next && touches(prev, next)) {
      const joined: TextPiece = {
        ...prev,
        str: prev.str + next.str,
        width: next.transform[4] + next.width - prev.transform[4],
        height: Math.max(prev.height, next.height),
        hasEOL: next.hasEOL
      }
      out[out.length - 1] = joined as unknown as T
    } else out.push(item)
  }
  return out
}
