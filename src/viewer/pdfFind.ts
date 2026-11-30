// Ctrl+F in a PDF: finding a word or phrase in a page's text pieces, and where each find sits in those pieces.

/** A run of characters inside one text piece (its index in the page's text-layer order). */
export interface FindPart {
  item: number
  from: number
  to: number
}

/** One find: its page (from 0) and the piece runs it covers (more than one when it crosses pieces or lines). */
export interface FindHit {
  page: number
  parts: FindPart[]
}

/** The parts of a pdf.js text item this needs. */
interface Piece {
  str: string
  hasEOL?: boolean
}

/** Stop after this many finds, so a one-letter search in a huge file stays quick. */
export const MAX_FINDS = 5000

/** The search as a pattern: case is ignored, and any run of spaces matches spaces or a line break. */
export function findPattern(query: string): RegExp | null {
  const words = query.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return null
  return new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'giu')
}

/** Every find of `pattern` on one page. A line end counts as a space, so a phrase can run onto the next line. */
export function findInPage(items: Piece[], pattern: RegExp, page: number, limit = MAX_FINDS): FindHit[] {
  const starts: number[] = []
  let text = ''
  for (const item of items) {
    starts.push(text.length)
    text += item.str
    if (item.hasEOL) text += '\n'
  }
  const hits: FindHit[] = []
  pattern.lastIndex = 0
  for (const match of text.matchAll(pattern)) {
    if (hits.length >= limit) break
    const from = match.index
    const to = from + match[0].length
    const parts: FindPart[] = []
    items.forEach((item, i) => {
      const start = starts[i]
      const end = start + item.str.length
      if (end > from && start < to) parts.push({ item: i, from: Math.max(from, start) - start, to: Math.min(to, end) - start })
    })
    if (parts.length) hits.push({ page, parts })
  }
  return hits
}

/** The finds on one page, as handed to that page to draw. */
export interface PageFind {
  parts: FindPart[]
  /** The find the arrows are on. */
  current: boolean
}
