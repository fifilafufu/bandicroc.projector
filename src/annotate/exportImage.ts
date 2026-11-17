// Draws the marks into a copy of a PNG or JPG, the way the annotation layer shows them on screen.
import { strokeCommands, type Mark, type PenMark, type Rect, type TextHighlightMark, type TextMark } from './model'
import { exportScale } from './exportScale'
import { baselineOffset, TEXT_FONT, TEXT_LINE_HEIGHT, TEXT_PADDING, textFontReady } from './textFont'

/** The image with its marks flattened in, as PNG or JPG bytes. */
export async function annotatedImage(original: Uint8Array, type: 'png' | 'jpeg', marks: Mark[]): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(new Blob([original as BlobPart], { type: `image/${type}` }))
  const { width, height } = bitmap
  const scale = exportScale(width, height)
  const canvas = new OffscreenCanvas(width * scale, height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, width * scale, height * scale)
  bitmap.close()
  // The marks are kept in the image's own pixels; drawn at the export size, they stay smooth.
  ctx.scale(scale, scale)
  await drawMarks(ctx, marks, width, height, scale)
  const blob = await canvas.convertToBlob({ type: `image/${type}`, quality: 0.92 })
  return new Uint8Array(await blob.arrayBuffer())
}

/** Highlights (multiplied as one layer, so overlaps don't darken), then pen strokes, then text boxes. */
async function drawMarks(ctx: OffscreenCanvasRenderingContext2D, marks: Mark[], width: number, height: number, scale: number) {
  const highlights = marks.filter((m): m is PenMark | TextHighlightMark => m.kind === 'marker' || m.kind === 'text-highlight')
  if (highlights.length) {
    const layer = new OffscreenCanvas(width * scale, height * scale)
    const lctx = layer.getContext('2d')!
    lctx.scale(scale, scale)
    for (const m of highlights) {
      if (m.kind !== 'text-highlight') strokeMark(lctx, m)
      else {
        lctx.fillStyle = m.color
        for (const r of m.rects) fillRoundedRect(lctx, r)
      }
    }
    ctx.globalCompositeOperation = 'multiply'
    ctx.drawImage(layer, 0, 0, width, height)
    ctx.globalCompositeOperation = 'source-over'
  }
  for (const m of marks) if (m.kind === 'pen') strokeMark(ctx, m)
  const texts = marks.filter((m): m is TextMark => m.kind === 'text')
  if (texts.length) {
    await textFontReady
    const base = baselineOffset()
    for (const m of texts) {
      ctx.font = `${m.size}px "${TEXT_FONT}"`
      ctx.fillStyle = m.color
      m.text.split('\n').forEach((line, i) => ctx.fillText(line, m.x + TEXT_PADDING * m.size, m.y + (i * TEXT_LINE_HEIGHT + base) * m.size))
    }
  }
}

function strokeMark(ctx: OffscreenCanvasRenderingContext2D, m: PenMark) {
  ctx.beginPath()
  for (const c of strokeCommands(m.points)) {
    if (c[0] === 'M') ctx.moveTo(c[1], c[2])
    else if (c[0] === 'L') ctx.lineTo(c[1], c[2])
    else ctx.quadraticCurveTo(c[1], c[2], c[3], c[4])
  }
  ctx.strokeStyle = m.color
  ctx.lineWidth = m.width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke()
}

/** Corner radius matches the highlight rectangles on screen. */
function fillRoundedRect(ctx: OffscreenCanvasRenderingContext2D, r: Rect) {
  ctx.beginPath()
  ctx.roundRect(r.x, r.y, r.width, r.height, r.height * 0.12)
  ctx.fill()
}
