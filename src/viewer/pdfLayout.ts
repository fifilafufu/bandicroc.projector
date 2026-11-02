// Pure layout maths for the PDF viewer: pages stacked vertically, centred, in one scrolling column.
// Page sizes are in PDF points; `zoom` 1 = 100% (one PDF inch = 96 CSS px, like other PDF readers).

import { MAX_ZOOM, MIN_ZOOM, type Size } from './zoom'

export const CSS_UNITS = 96 / 72
/** Space around the column of pages, and between pages, in CSS px. */
export const PAGE_PAD = 16
export const PAGE_GAP = 12
/** Portrait pages open at fit-width, but no bigger than this. */
const MAX_AUTO_ZOOM = 1.25

export interface PageBox {
  top: number
  width: number
  height: number
}

export interface PageLayout {
  boxes: PageBox[]
  /** Size of the whole column including padding. */
  width: number
  height: number
}

export function layoutPages(sizes: Size[], zoom: number): PageLayout {
  const scale = zoom * CSS_UNITS
  let top = PAGE_PAD
  let width = 0
  const boxes = sizes.map((size) => {
    const box = { top, width: Math.floor(size.width * scale), height: Math.floor(size.height * scale) }
    top += box.height + PAGE_GAP
    width = Math.max(width, box.width)
    return box
  })
  return { boxes, width: width + 2 * PAGE_PAD, height: boxes.length ? top - PAGE_GAP + PAGE_PAD : 2 * PAGE_PAD }
}

/** Index of the last page that starts at or above `y` (0 if none). */
export function pageAt(boxes: PageBox[], y: number): number {
  let lo = 0
  let hi = boxes.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (boxes[mid].top <= y) lo = mid
    else hi = mid - 1
  }
  return Math.max(0, lo)
}

/** First and last page index that overlap the vertical range [from, to]. */
export function pagesInView(boxes: PageBox[], from: number, to: number): [number, number] {
  if (!boxes.length) return [0, -1]
  let first = pageAt(boxes, from)
  if (boxes[first].top + boxes[first].height < from && first < boxes.length - 1) first++
  return [first, Math.max(first, pageAt(boxes, to))]
}

/** Opening zoom: landscape pages (slides) fit whole in the window; portrait pages fit the width, capped at 125%. */
export function autoZoom(page: Size, stage: Size): number {
  if (!page.width || !page.height || !stage.width || !stage.height) return 1
  const byWidth = (stage.width - 2 * PAGE_PAD) / (page.width * CSS_UNITS)
  const byHeight = (stage.height - 2 * PAGE_PAD) / (page.height * CSS_UNITS)
  const zoom = page.width > page.height ? Math.min(byWidth, byHeight) : Math.min(byWidth, MAX_AUTO_ZOOM)
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}
