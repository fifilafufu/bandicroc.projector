// Annotation data. Marks are stored in page units — PDF points for PDF pages, pixels for PNG/JPG — so they stay on the
// same spot at every zoom level. A PNG/JPG is page 0.

export interface PenMark {
  id: string
  /** 'pen' draws on top; 'marker' is the freehand highlighter, drawn translucent under the text. */
  kind: 'pen' | 'marker'
  color: string
  /** Line width in page units. */
  width: number
  /** Flat list of x, y pairs in page units. */
  points: number[]
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Highlighter snapped to selected PDF text: one rectangle per line, in page units. */
export interface TextHighlightMark {
  id: string
  kind: 'text-highlight'
  color: string
  rects: Rect[]
}

/** Text box. (x, y) is its top-left corner and `size` the font size, both in page units. */
export interface TextMark {
  id: string
  kind: 'text'
  x: number
  y: number
  text: string
  color: string
  size: number
}

export type Mark = PenMark | TextHighlightMark | TextMark

/** Marks per page index. Pages without marks have no entry. */
export type PageMarks = Record<number, Mark[]>

export type Tool = 'hand' | 'pen' | 'highlighter' | 'text' | 'eraser' | 'select'

/**
 * Settings of the picked drawing tool; `size` is in screen px at the zoom it's used at (line width, font size for
 * text, or the eraser's radius).
 */
export interface Pen {
  kind: 'pen' | 'highlighter' | 'text' | 'eraser' | 'select'
  color: string
  size: number
}

export const PEN_COLORS = [
  { name: 'Black', value: '#1f1f1f' },
  { name: 'Red', value: '#e03131' },
  { name: 'Blue', value: '#1c6fd6' },
  { name: 'Green', value: '#2b9348' },
  { name: 'Orange', value: '#f08c00' }
]

export const PEN_SIZES = [
  { name: 'Thin', value: 2 },
  { name: 'Medium', value: 4 },
  { name: 'Thick', value: 8 }
]

// Highlighter colours are light and drawn with "multiply", so black text under them stays black.
export const HIGHLIGHT_COLORS = [
  { name: 'Yellow', value: '#ffe45c' },
  { name: 'Green', value: '#9ff0a6' },
  { name: 'Blue', value: '#a6d8ff' },
  { name: 'Pink', value: '#ffb8d6' },
  { name: 'Orange', value: '#ffc782' }
]

export const HIGHLIGHT_SIZES = [
  { name: 'Thin', value: 10 },
  { name: 'Medium', value: 18 },
  { name: 'Thick', value: 30 }
]

export const TEXT_SIZES = [
  { name: 'Small', value: 14 },
  { name: 'Medium', value: 20 },
  { name: 'Large', value: 28 }
]

/** How near a click must be to a mark to select it, in screen px. */
export const SELECT_RADIUS = 6

/** Eraser radius in screen px. */
export const ERASER_SIZES = [
  { name: 'Small', value: 6 },
  { name: 'Medium', value: 16 },
  { name: 'Large', value: 32 }
]

export function addMark(marks: PageMarks, page: number, mark: Mark): PageMarks {
  return { ...marks, [page]: [...(marks[page] ?? []), mark] }
}

/** Changes some fields of one mark (its kind stays the same). */
export function updateMark(marks: PageMarks, page: number, id: string, patch: Partial<Mark>): PageMarks {
  const list = marks[page]
  if (!list?.some((m) => m.id === id)) return marks
  return { ...marks, [page]: list.map((m) => (m.id === id ? ({ ...m, ...patch, id, kind: m.kind } as Mark) : m)) }
}

/** Removes one mark; a page left without marks loses its entry. */
export function removeMark(marks: PageMarks, page: number, id: string): PageMarks {
  const list = marks[page]
  if (!list?.some((m) => m.id === id)) return marks
  const { [page]: _, ...rest } = marks
  const left = list.filter((m) => m.id !== id)
  return left.length ? { ...rest, [page]: left } : rest
}

/** The fields that put `mark` at (dx, dy) from where it is. */
export function movedBy(mark: Mark, dx: number, dy: number): Partial<Mark> {
  if (mark.kind === 'text') return { x: mark.x + dx, y: mark.y + dy }
  if (mark.kind === 'text-highlight') return { rects: mark.rects.map((r) => ({ ...r, x: r.x + dx, y: r.y + dy })) }
  return { points: mark.points.map((n, i) => n + (i % 2 ? dy : dx)) }
}

/** The rectangle around a stroke or highlight. */
export function markBounds(mark: PenMark | TextHighlightMark): Rect {
  const pad = mark.kind === 'text-highlight' ? 0 : mark.width / 2
  const xs = mark.kind === 'text-highlight' ? mark.rects.flatMap((r) => [r.x, r.x + r.width]) : mark.points.filter((_, i) => i % 2 === 0)
  const ys = mark.kind === 'text-highlight' ? mark.rects.flatMap((r) => [r.y, r.y + r.height]) : mark.points.filter((_, i) => i % 2 === 1)
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return { x, y, width: Math.max(...xs) + pad - x, height: Math.max(...ys) + pad - y }
}

/** Distance from (x, y) to the line segment from (ax, ay) to (bx, by). */
function distToSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy))
}

/** True when a circle at (x, y) with radius r touches the rectangle. */
export function touchesRect(rect: Rect, x: number, y: number, r: number): boolean {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width))
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height))
  return Math.hypot(dx, dy) <= r
}

/**
 * True when an eraser circle at (x, y) with radius r touches the stroke or highlight (all in page units). Text boxes
 * are measured on screen instead, so they need their box from the caller.
 */
export function touchesMark(mark: PenMark | TextHighlightMark, x: number, y: number, r: number): boolean {
  if (mark.kind === 'text-highlight') return mark.rects.some((rect) => touchesRect(rect, x, y, r))
  const reach = r + mark.width / 2
  const p = mark.points
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= reach
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (distToSegment(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true
  }
  return false
}

const round = (n: number) => Math.round(n * 100) / 100

/** One piece of a stroke's outline: move to, line to, or a quadratic curve (control point, then end point). */
export type StrokeCommand = ['M', number, number] | ['L', number, number] | ['Q', number, number, number, number]

/** The path through the points, smoothed with quadratic curves between midpoints. A single point becomes a dot. */
export function strokeCommands(points: number[]): StrokeCommand[] {
  const n = points.length / 2
  if (n === 0) return []
  const x = (i: number) => points[2 * i]
  const y = (i: number) => points[2 * i + 1]
  if (n === 1) return [['M', x(0), y(0)], ['L', x(0) + 0.01, y(0)]]
  const out: StrokeCommand[] = [['M', x(0), y(0)]]
  for (let i = 1; i < n - 1; i++) out.push(['Q', x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2])
  out.push(['L', x(n - 1), y(n - 1)])
  return out
}

/** SVG path data of `strokeCommands`, rounded to 2 decimals. */
export function strokePath(points: number[]): string {
  if (points.length === 2) return `M${round(points[0])} ${round(points[1])}l0.01 0`
  return strokeCommands(points)
    .map(([c, ...n]) => c + n.map(round).join(' '))
    .join('')
}

/**
 * Turns the (overlapping, duplicated) rectangles of a text selection into one rectangle per line. Rectangles are on the
 * same line when they overlap vertically by at least half the smaller height; on a line, pieces closer than half a line
 * height are joined (so a gap between two columns stays a gap).
 */
export function mergeLineRects(rects: Rect[]): Rect[] {
  const usable = rects.filter((r) => r.width > 0.5 && r.height > 0.5).sort((a, b) => a.y + a.height / 2 - (b.y + b.height / 2))
  const lines: Rect[][] = []
  for (const r of usable) {
    const line = lines.find((l) => {
      const top = Math.min(...l.map((x) => x.y))
      const bottom = Math.max(...l.map((x) => x.y + x.height))
      const overlap = Math.min(bottom, r.y + r.height) - Math.max(top, r.y)
      return overlap >= Math.min(bottom - top, r.height) / 2
    })
    if (line) line.push(r)
    else lines.push([r])
  }
  const out: Rect[] = []
  for (const line of lines) {
    line.sort((a, b) => a.x - b.x)
    let cur = { ...line[0] }
    for (const r of line.slice(1)) {
      const gap = r.x - (cur.x + cur.width)
      if (gap <= Math.max(cur.height, r.height) / 2) {
        const top = Math.min(cur.y, r.y)
        const bottom = Math.max(cur.y + cur.height, r.y + r.height)
        cur = { x: cur.x, y: top, width: Math.max(cur.x + cur.width, r.x + r.width) - cur.x, height: bottom - top }
      } else {
        out.push(cur)
        cur = { ...r }
      }
    }
    out.push(cur)
  }
  return out
}
