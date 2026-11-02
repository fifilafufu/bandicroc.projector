// Annotation data. Marks are stored in page units — PDF points for PDF pages, pixels for PNG/JPG — so they stay on the
// same spot at every zoom level. A PNG/JPG is page 0.

export interface PenMark {
  id: string
  kind: 'pen'
  color: string
  /** Line width in page units. */
  width: number
  /** Flat list of x, y pairs in page units. */
  points: number[]
}

export type Mark = PenMark

/** Marks per page index. Pages without marks have no entry. */
export type PageMarks = Record<number, Mark[]>

export type Tool = 'hand' | 'pen'

/** Pen settings while drawing; `size` is the line width in screen px at the zoom it's drawn at. */
export interface Pen {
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

export function addMark(marks: PageMarks, page: number, mark: Mark): PageMarks {
  return { ...marks, [page]: [...(marks[page] ?? []), mark] }
}

const round = (n: number) => Math.round(n * 100) / 100

/** SVG path through the points, smoothed with quadratic curves between midpoints. A single point becomes a dot. */
export function strokePath(points: number[]): string {
  const n = points.length / 2
  if (n === 0) return ''
  const p = (i: number) => `${round(points[2 * i])} ${round(points[2 * i + 1])}`
  if (n === 1) return `M${p(0)}l0.01 0`
  if (n === 2) return `M${p(0)}L${p(1)}`
  let d = `M${p(0)}`
  for (let i = 1; i < n - 1; i++) {
    const mx = (points[2 * i] + points[2 * i + 2]) / 2
    const my = (points[2 * i + 1] + points[2 * i + 3]) / 2
    d += `Q${p(i)} ${round(mx)} ${round(my)}`
  }
  return d + `L${p(n - 1)}`
}
