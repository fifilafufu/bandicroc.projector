// Draws the marks onto the pages of a copy of a PDF, the way the annotation layer shows them on screen.
import fontkit from '@pdf-lib/fontkit'
import {
  appendBezierCurve,
  beginText,
  closePath,
  concatTransformationMatrix,
  degrees,
  drawObject,
  endText,
  fill,
  LineCapStyle,
  LineJoinStyle,
  lineTo,
  moveTo,
  PDFDocument,
  rgb as pdfRgb,
  type PDFFont,
  type PDFOperator,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  setFillingRgbColor,
  setFontAndSize,
  setGraphicsState,
  setLineCap,
  setLineJoin,
  setLineWidth,
  setStrokingRgbColor,
  showText,
  stroke
} from 'pdf-lib'
import { strokeCommands, type Mark, type PageMarks, type PenMark, type Rect, type TextHighlightMark, type TextMark } from './model'
import { baselineOffset, TEXT_LINE_HEIGHT, TEXT_PADDING, textFontBytes, textFontReady } from './textFont'

/** pdf.js's viewport transform of a page at scale 1: PDF coordinates → page units (the units marks are stored in). */
export type ViewportTransform = number[]

/**
 * A copy of the PDF with the marks drawn onto its pages. `transformOf` gives each marked page's viewport transform, so
 * marks land in the right place on rotated pages and pages whose box doesn't start at 0, 0. `owner`: my name, as a small
 * line at the top of the first page (Sign my work), or empty for none.
 */
export async function annotatedPdf(original: Uint8Array, marks: PageMarks, transformOf: (page: number) => Promise<ViewportTransform>, owner = ''): Promise<Uint8Array> {
  const doc = await PDFDocument.load(original, { updateMetadata: false })
  const pages = doc.getPages()
  let font: PDFFont | null = null
  for (const [key, list] of Object.entries(marks)) {
    const page = pages[Number(key)]
    if (!page || !list.length) continue
    const texts = list.filter((m): m is TextMark => m.kind === 'text')
    if (texts.length && !font) {
      // The baseline is measured with the loaded font.
      await textFontReady
      doc.registerFontkit(fontkit)
      // The whole font (~340 KB): pdf-lib's subsetting garbles Inter's letters.
      font = await doc.embedFont(await textFontBytes(), { subset: false })
    }
    drawPage(doc, page, list, await transformOf(Number(key)), font)
  }
  const name = owner.trim()
  if (name && pages[0]) {
    if (!font) {
      await textFontReady
      doc.registerFontkit(fontkit)
      font = await doc.embedFont(await textFontBytes(), { subset: false })
    }
    drawOwnerLine(pages[0], name, font, await transformOf(0))
  }
  return doc.save()
}

/** My name in small grey letters at the top left of the page as it is shown (also on a turned page). */
function drawOwnerLine(page: PDFPage, name: string, font: PDFFont, transform: ViewportTransform) {
  const size = 9
  // Page units (y down, as on screen) to PDF units.
  const [a, b, c, d, e, f] = invert(transform)
  const at = (x: number, y: number) => ({ x: a * x + c * y + e, y: b * x + d * y + f })
  const origin = at(24, 18)
  const along = at(25, 18)
  const angle = (Math.atan2(along.y - origin.y, along.x - origin.x) * 180) / Math.PI
  page.drawText(name, { x: origin.x, y: origin.y, size, font, color: pdfRgb(0.35, 0.35, 0.35), rotate: degrees(angle) })
}

function drawPage(doc: PDFDocument, page: PDFPage, marks: Mark[], transform: ViewportTransform, font: PDFFont | null) {
  // Draw in page units: undo the viewport transform, so y points down like on screen.
  const toPageUnits = concatTransformationMatrix(...(invert(transform) as [number, number, number, number, number, number]))
  const ops: PDFOperator[] = []

  const highlights = marks.filter((m): m is PenMark | TextHighlightMark => m.kind === 'marker' || m.kind === 'text-highlight')
  if (highlights.length) {
    // Highlights go in their own transparency group, multiplied onto the page as one layer, so overlaps don't darken.
    const groupOps: PDFOperator[] = [toPageUnits]
    for (const m of highlights) {
      if (m.kind !== 'text-highlight') groupOps.push(...strokeOps(m))
      else groupOps.push(setFillingRgbColor(...rgb(m.color)), ...m.rects.flatMap(roundedRectOps), fill())
    }
    const box = page.getMediaBox()
    const group = doc.context.formXObject(groupOps, {
      BBox: [box.x, box.y, box.x + box.width, box.y + box.height],
      Group: { S: 'Transparency', I: true }
    })
    const name = page.node.newXObject('BandicrocHighlights', doc.context.register(group))
    const blend = page.node.newExtGState('BandicrocMultiply', doc.context.obj({ Type: 'ExtGState', BM: 'Multiply' }))
    // The group switches to page units itself, so it's placed in the page's own coordinates.
    ops.push(pushGraphicsState(), setGraphicsState(blend), drawObject(name), popGraphicsState())
  }

  ops.push(pushGraphicsState(), toPageUnits)
  for (const m of marks) if (m.kind === 'pen') ops.push(...strokeOps(m))

  const texts = marks.filter((m): m is TextMark => m.kind === 'text')
  if (texts.length && font) {
    const fontName = page.node.newFontDictionary(font.name, font.ref)
    const base = baselineOffset()
    for (const m of texts) {
      m.text.split('\n').forEach((line, i) => {
        if (!line) return
        // Flip y back up around the baseline so the letters aren't upside down.
        const x = m.x + TEXT_PADDING * m.size
        const y = m.y + (i * TEXT_LINE_HEIGHT + base) * m.size
        ops.push(pushGraphicsState(), concatTransformationMatrix(1, 0, 0, -1, x, y), setFillingRgbColor(...rgb(m.color)))
        ops.push(beginText(), setFontAndSize(fontName, m.size), showText(font!.encodeText(line)), endText(), popGraphicsState())
      })
    }
  }

  ops.push(popGraphicsState())
  page.pushOperators(...ops)
}

function strokeOps(m: PenMark): PDFOperator[] {
  const ops: PDFOperator[] = [setStrokingRgbColor(...rgb(m.color)), setLineWidth(m.width), setLineCap(LineCapStyle.Round), setLineJoin(LineJoinStyle.Round)]
  let cx = 0
  let cy = 0
  for (const c of strokeCommands(m.points)) {
    if (c[0] === 'M') ops.push(moveTo(c[1], c[2]))
    else if (c[0] === 'L') ops.push(lineTo(c[1], c[2]))
    else {
      // PDF has no quadratic curves; this is the same curve as a cubic one.
      const [, qx, qy, x, y] = c
      ops.push(appendBezierCurve(cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy), x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y))
    }
    cx = c[0] === 'Q' ? c[3] : c[1]
    cy = c[0] === 'Q' ? c[4] : c[2]
  }
  ops.push(stroke())
  return ops
}

/** Rounded rectangle path, corner radius as on screen (12% of the height). */
function roundedRectOps({ x, y, width: w, height: h }: Rect): PDFOperator[] {
  const r = Math.min(h * 0.12, w / 2)
  const k = r * 0.4477 // 1 - 0.5523: how far the cubic control points sit from the corner
  return [
    moveTo(x + r, y),
    lineTo(x + w - r, y),
    appendBezierCurve(x + w - k, y, x + w, y + k, x + w, y + r),
    lineTo(x + w, y + h - r),
    appendBezierCurve(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h),
    lineTo(x + r, y + h),
    appendBezierCurve(x + k, y + h, x, y + h - k, x, y + h - r),
    lineTo(x, y + r),
    appendBezierCurve(x, y + k, x + k, y, x + r, y),
    closePath()
  ]
}

/** Inverse of a 2D transform [a, b, c, d, e, f]. */
export function invert([a, b, c, d, e, f]: number[]): number[] {
  const det = a * d - b * c
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det]
}

/** "#rrggbb" → r, g, b from 0 to 1. */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
