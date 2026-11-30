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

/** "Ada Lovelace Answers" with my name (Sign my work); the name as it is with none, or when it starts with it already. */
export function signedBase(base: string, owner: string): string {
  const name = owner.replace(BAD, ' ').replace(/\s+/g, ' ').trim()
  if (!name || base.toLowerCase().startsWith(`${name} `.toLowerCase())) return base
  return `${name} ${base}`
}

/** The name without my name in front, when it has it. */
export function unsignedBase(base: string, owner: string): string {
  const name = owner.replace(BAD, ' ').replace(/\s+/g, ' ').trim()
  return name && base.length > name.length + 1 && base.toLowerCase().startsWith(`${name} `.toLowerCase()) ? base.slice(name.length + 1) : base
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
 * works over every program. Null for no key, one without Ctrl or Alt (it would take that key from every program), or
 * one with both (AltGr).
 */
export function snipAccelerator(key: string): string | null {
  if (!key) return null
  const parts = key.endsWith('++') ? [...key.slice(0, -2).split('+'), '+'] : key.split('+')
  const main = parts.pop()!
  // Ctrl or Alt, not both: Ctrl+Alt is AltGr, which types letters such as ś.
  if (parts.includes('Ctrl') === parts.includes('Alt')) return null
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

/** What the pop-up after a snip shows: the file, its name and a small picture of it (a data URL). */
export interface SnipCardInfo {
  path: string
  name: string
  thumb: string
}

/** Why a snip can't be renamed to this (without .png), or null when it can. */
export function snipRenameProblem(name: string): string | null {
  if (!name) return 'Type a name.'
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(name)) return 'A name can’t have any of \\ / : * ? " < > |'
  if (/[. ]$/.test(name)) return 'A name can’t end with a dot or a space.'
  if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) return 'Windows keeps that name for itself.'
  if (name.length > 200) return 'That name is too long.'
  return null
}
