// Snips: a part of the screen saved as a PNG the moment the box is let go (electron/snip.ts does the capture).

/** The folder in the app folder that snips go to. */
export const SCREENSHOTS_FOLDER = 'Screenshots'

/** Letters Windows doesn't allow in a file name. */
const BAD = /[<>:"/\\|?*\u0000-\u001f]/g

/** The file a snip is named after, without its folder and extension: "Answers" for ...\Answers.docx; "Screenshot" with none. */
export function snipBase(file: string | null | undefined): string {
  const name = (file ?? '').split(/[\\/]/).pop() ?? ''
  const bare = name.replace(/\.[^.]*$/, '').replace(BAD, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '')
  return bare || 'Screenshot'
}

const two = (n: number): string => String(n).padStart(2, '0')

/** The day as MM.DD.YY: 30 November 2026 is "11.30.26". */
export const snipDate = (day: Date): string => `${two(day.getMonth() + 1)}.${two(day.getDate())}.${two(day.getFullYear() % 100)}`

/** "Answers.11.30.26.png", or "Answers.11.30.26 (2).png" and up when that name is taken in the folder (any case). */
export function snipFileName(base: string, date: string, taken: string[]): string {
  const used = new Set(taken.map((name) => name.toLowerCase()))
  const stem = `${base}.${date}`
  if (!used.has(`${stem}.png`.toLowerCase())) return `${stem}.png`
  let n = 2
  while (used.has(`${stem} (${n}).png`.toLowerCase())) n++
  return `${stem} (${n}).png`
}

/**
 * A shortcut as kept in settings ("Ctrl+Alt+S", "Alt+Left", "+") written as an Electron accelerator for a key that
 * works over every program. Null for no key, or one without Ctrl or Alt, which would take that key from every program.
 */
export function snipAccelerator(key: string): string | null {
  if (!key) return null
  const parts = key.endsWith('++') ? [...key.slice(0, -2).split('+'), '+'] : key.split('+')
  const main = parts.pop()!
  if (!parts.includes('Ctrl') && !parts.includes('Alt')) return null
  return [...parts, main === '+' ? 'Plus' : main].join('+')
}

/** A dragged box on one screen, in the overlay's own pixels, with the overlay's size to scale it by. */
export interface SnipBox {
  x: number
  y: number
  width: number
  height: number
  viewWidth: number
  viewHeight: number
}

/** The box in the captured picture's pixels, kept inside it. Null when it's too small to be a snip. */
export function snipCrop(box: SnipBox, image: { width: number; height: number }): { x: number; y: number; width: number; height: number } | null {
  if (![box.x, box.y, box.width, box.height, box.viewWidth, box.viewHeight].every(Number.isFinite) || box.viewWidth <= 0 || box.viewHeight <= 0) return null
  const sx = image.width / box.viewWidth
  const sy = image.height / box.viewHeight
  const left = Math.max(0, Math.round(box.x * sx))
  const top = Math.max(0, Math.round(box.y * sy))
  const right = Math.min(image.width, Math.round((box.x + box.width) * sx))
  const bottom = Math.min(image.height, Math.round((box.y + box.height) * sy))
  if (right - left < 3 || bottom - top < 3) return null
  return { x: left, y: top, width: right - left, height: bottom - top }
}
