// Selected text in a PDF, drawn by the app instead of the browser. The browser's band is as tall as the fallback
// font's tallest and lowest letters, so a word like "tę" (short letters) gets more room on top than below. Here each
// selected piece of a line is fitted to the letters actually drawn on the page, with the same room above and below.

import type { Rect } from '../annotate/model'
import type { Size } from './zoom'

/** A selection box on a page, in % of the page, so it follows the zoom. */
export interface SelectedBox {
  left: number
  top: number
  width: number
  height: number
}

/** Room above and below the letters, as a share of the browser's band height (about 0.11 of the font size). */
const ROOM = 0.1
/** How far a pixel's brightness must be from the page behind the letters to count as part of a letter. */
const INK = 64

/** A pixel's brightness, 0–255. */
const brightness = (d: Uint8ClampedArray, i: number): number => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]

/**
 * The browser's band of a selected piece (`rect`, on screen), fitted to the letters the page's canvas has under it.
 * Left and right stay; top and bottom hug the letters. A piece with no letters (only spaces) keeps the middle of its
 * band. The letters are found by brightness against the page behind them, so coloured pages and text work too.
 */
export function fitToLetters(rect: DOMRect, page: HTMLElement): DOMRect {
  const canvas = page.querySelector<HTMLCanvasElement>('.pdf-canvas canvas')
  const box = page.getBoundingClientRect()
  const ctx = canvas?.getContext('2d')
  const room = rect.height * ROOM
  const middle = new DOMRect(rect.left, rect.top + rect.height * 0.3, rect.width, rect.height * 0.4)
  if (!canvas || !ctx || !box.width) return middle
  const k = canvas.width / box.width
  const x0 = Math.max(0, Math.floor((rect.left - box.left) * k))
  const x1 = Math.min(canvas.width, Math.ceil((rect.right - box.left) * k))
  const y0 = Math.max(0, Math.floor((rect.top - box.top) * k))
  const y1 = Math.min(canvas.height, Math.ceil((rect.bottom - box.top) * k))
  const w = x1 - x0
  const h = y1 - y0
  if (w <= 0 || h <= 0) return middle
  let data: Uint8ClampedArray
  try {
    data = ctx.getImageData(x0, y0, w, h).data
  } catch {
    return rect
  }
  // The page behind the letters: the most common brightness in the band.
  const counts = new Array<number>(16).fill(0)
  for (let i = 0; i < data.length; i += 4) counts[Math.min(15, brightness(data, i) >> 4)]++
  const back = counts.indexOf(Math.max(...counts)) * 16 + 8
  let top = -1
  let bottom = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (Math.abs(brightness(data, (y * w + x) * 4) - back) > INK) {
        if (top < 0) top = y
        bottom = y
        break
      }
    }
  }
  if (top < 0) return middle
  const inkTop = box.top + (y0 + top) / k
  const inkBottom = box.top + (y0 + bottom + 1) / k
  return new DOMRect(rect.left, inkTop - room, rect.width, inkBottom - inkTop + 2 * room)
}

/** Text nodes touched by a range (only non-empty ones). */
function textNodesIn(range: Range): Text[] {
  const root = range.commonAncestorContainer
  if (root.nodeType === Node.TEXT_NODE) return [root as Text]
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (range.intersectsNode(n) && n.textContent?.trim()) nodes.push(n as Text)
  }
  return nodes
}

/**
 * Every selected piece inside a page's text layer, fitted to its letters: its page element and its box on screen.
 * The end-of-page filler and line breaks are left out.
 */
function selectedPieces(selection: Selection, scroller: HTMLElement): { page: HTMLElement; rect: DOMRect }[] {
  const out: { page: HTMLElement; rect: DOMRect }[] = []
  if (selection.isCollapsed || !scroller.contains(selection.anchorNode)) return out
  for (let i = 0; i < selection.rangeCount; i++) {
    const range = selection.getRangeAt(i)
    for (const node of textNodesIn(range)) {
      const page = node.parentElement?.closest('.textLayer')?.closest<HTMLElement>('.pdf-page')
      if (!page || !scroller.contains(page)) continue
      const piece = document.createRange()
      piece.selectNodeContents(node)
      if (node === range.startContainer) piece.setStart(node, range.startOffset)
      if (node === range.endContainer) piece.setEnd(node, range.endOffset)
      for (const r of piece.getClientRects()) if (r.width > 0.5 && r.height > 0.5) out.push({ page, rect: fitToLetters(r, page) })
    }
  }
  return out
}

const NO_BOXES = new Map<number, SelectedBox[]>()

/** The selection's boxes per page (index from 0), in % of each page, for drawing. */
export function selectionBoxes(selection: Selection | null, scroller: HTMLElement | null): Map<number, SelectedBox[]> {
  if (!selection || !scroller) return NO_BOXES
  const pieces = selectedPieces(selection, scroller)
  if (!pieces.length) return NO_BOXES
  const out = new Map<number, SelectedBox[]>()
  for (const { page, rect } of pieces) {
    const box = page.getBoundingClientRect()
    const index = Number(page.dataset.page) - 1
    const list = out.get(index) ?? []
    list.push({
      left: ((rect.left - box.left) / box.width) * 100,
      top: ((rect.top - box.top) / box.height) * 100,
      width: (rect.width / box.width) * 100,
      height: (rect.height / box.height) * 100
    })
    out.set(index, list)
  }
  return out
}

/** The selection's boxes split per page, in that page's units (PDF points), for turning into a highlight. */
export function selectionRectsByPage(selection: Selection, scroller: HTMLElement, sizes: Size[]): Map<number, Rect[]> {
  const out = new Map<number, Rect[]>()
  for (const { page, rect: r } of selectedPieces(selection, scroller)) {
    const index = Number(page.dataset.page) - 1
    const size = sizes[index]
    if (!size) continue
    const box = page.getBoundingClientRect()
    const sx = size.width / box.width
    const sy = size.height / box.height
    const list = out.get(index) ?? []
    list.push({ x: (r.left - box.left) * sx, y: (r.top - box.top) * sy, width: r.width * sx, height: r.height * sy })
    out.set(index, list)
  }
  return out
}
