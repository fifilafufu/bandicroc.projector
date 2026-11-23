// Reads the colours of the file in the viewer, for "Theme follows the document" (shared/docTheme.ts).
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { docColors, type ColorSample, type DocColors } from '../../shared/docTheme'

/** Pages are read this wide: enough for text to have solid pixels of its own colour, still quick to read. */
const SAMPLE_WIDTH = 600
/** How many of the first pages are read. */
const FIRST_PAGES = 3

const hex2 = (v: number) => v.toString(16).padStart(2, '0')

/** Every pixel of a small drawing as a sample, the same colours counted together. Transparent pixels are skipped. */
function pixelSamples(ctx: CanvasRenderingContext2D, width: number, height: number, into: Map<string, number>): void {
  const { data } = ctx.getImageData(0, 0, width, height)
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue
    const color = `#${hex2(data[i])}${hex2(data[i + 1])}${hex2(data[i + 2])}`
    into.set(color, (into.get(color) ?? 0) + 1)
  }
}

const toSamples = (counts: Map<string, number>): ColorSample[] => [...counts].map(([color, weight]) => ({ color, weight }))

function smallCanvas(width: number, height: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  return { canvas, ctx }
}

/** The colours of a PDF's first pages, drawn small. */
export async function pdfColors(pdf: PDFDocumentProxy): Promise<DocColors | null> {
  const counts = new Map<string, number>()
  for (let n = 1; n <= Math.min(FIRST_PAGES, pdf.numPages); n++) {
    const page = await pdf.getPage(n)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: SAMPLE_WIDTH / base.width })
    const { canvas, ctx } = smallCanvas(viewport.width, viewport.height)
    // White underneath, as the viewer shows a page.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    await page.render({ canvas, viewport }).promise
    pixelSamples(ctx, canvas.width, canvas.height, counts)
  }
  return docColors(toSamples(counts))
}

/** The colours of an image file, read from its bytes (so the drawing can be read back). */
export async function imageColors(path: string): Promise<DocColors | null> {
  const bytes = await window.api.readFile(path)
  const bitmap = await createImageBitmap(new Blob([bytes as BlobPart]))
  const height = Math.max(1, Math.round((bitmap.height / bitmap.width) * SAMPLE_WIDTH))
  const { ctx } = smallCanvas(SAMPLE_WIDTH, height)
  ctx.drawImage(bitmap, 0, 0, SAMPLE_WIDTH, height)
  bitmap.close()
  const counts = new Map<string, number>()
  pixelSamples(ctx, SAMPLE_WIDTH, height, counts)
  return docColors(toSamples(counts))
}

/** rgb(…) or rgba(…) as #rrggbb; null when see-through. */
function cssHex(value: string): string | null {
  const m = value.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/)
  if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null
  return `#${[m[1], m[2], m[3]].map((v) => hex2(Math.round(Number(v)))).join('')}`
}

/**
 * The colours of a Word file as laid out on screen (its first pages): filled areas by how much they cover, and text
 * colours by how much text they colour.
 */
export function wordColors(pages: HTMLElement): DocColors | null {
  const counts = new Map<string, number>()
  const add = (color: string | null, weight: number) => color && weight > 0 && counts.set(color, (counts.get(color) ?? 0) + weight)
  const sections = [...pages.querySelectorAll<HTMLElement>('section.docx')].slice(0, FIRST_PAGES)
  for (const section of sections) {
    for (const el of [section, ...section.querySelectorAll<HTMLElement>('*')]) {
      const style = getComputedStyle(el)
      const box = el.getBoundingClientRect()
      add(cssHex(style.backgroundColor), box.width * box.height)
      const ownText = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? '').join('').trim()
      // Letters cover about a fifth of their line box: their colour counts for that much area.
      if (ownText) add(cssHex(style.color), ownText.length * parseFloat(style.fontSize) ** 2 * 0.2)
    }
  }
  return docColors(toSamples(counts))
}
