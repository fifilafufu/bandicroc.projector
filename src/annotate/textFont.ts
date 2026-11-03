// The font of text boxes: Inter (OFL), bundled with the app so a box looks the same on screen and in a saved copy, and
// so it can be embedded in PDF copies with all Polish letters.
import interUrl from '@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf?url'

export const TEXT_FONT = 'Bandicroc Text'
/** Line height of a text box, in font sizes (matches `.text-box` in components.css). */
export const TEXT_LINE_HEIGHT = 1.25
/** Space left and right of the text, in font sizes (matches `.text-box` padding). */
export const TEXT_PADDING = 0.15

const face = new FontFace(TEXT_FONT, `url(${interUrl})`)
document.fonts.add(face)
/** Resolves once the font can be drawn with. */
export const textFontReady: Promise<unknown> = face.load().catch(() => undefined)

let bytes: Promise<ArrayBuffer> | null = null
/** The font file, for embedding into PDF copies. */
export function textFontBytes(): Promise<ArrayBuffer> {
  bytes ??= fetch(interUrl).then((r) => {
    if (!r.ok) throw new Error('Text box font not found')
    return r.arrayBuffer()
  })
  return bytes
}

/**
 * Distance from the top of a text box line to its baseline, in font sizes. Measured with the browser's own font
 * metrics so saved copies put the text exactly where the box shows it.
 */
export function baselineOffset(): number {
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.font = `100px "${TEXT_FONT}"`
  const m = ctx.measureText('Ag')
  const content = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
  return ((TEXT_LINE_HEIGHT * 100 - content) / 2 + m.fontBoundingBoxAscent) / 100
}
