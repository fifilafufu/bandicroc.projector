// The room an answer box has on a worksheet: the box's own line and the empty lines the teacher left under it. With
// Grow off, every extra line the answer takes uses up the empty line right under it, so the cell keeps its number of
// lines on screen and in the saved file (where a used-up line is left out).

/** An empty line left for an answer, under a box, not typed in itself. */
export const isSpare = (el: Element | null): boolean => el instanceof HTMLElement && el.dataset.spare === '1'
/** A spare line an answer above has used up: hidden on screen, left out of the saved file. */
export const isUsedUp = (el: HTMLElement): boolean => el.dataset.usedUp === '1'
/** An empty line taken out with Backspace or Delete: hidden on screen, left out of the saved file. */
export const isDeleted = (el: Element | null): boolean => el instanceof HTMLElement && el.dataset.deleted === '1'
/** A line holding a page or section break: it looks empty, but is never room for an answer nor taken out. */
export const isFixed = (el: Element | null): boolean => el instanceof HTMLElement && el.dataset.fixed === '1'

/** Takes an empty line out, as Backspace or Delete does in Word. */
export function deleteLine(line: HTMLElement): void {
  line.dataset.deleted = '1'
  // No longer room under a box: the box above never shows it again.
  delete line.dataset.spare
  delete line.dataset.usedUp
  line.style.display = 'none'
  line.removeAttribute('contenteditable')
  line.classList.remove('fill-spot', 'fill-empty')
}

/** The line shown right before or after `el` in its cell or page: hidden lines are skipped. */
export function lineBeside(el: HTMLElement, side: 'before' | 'after'): HTMLElement | null {
  let next = side === 'before' ? el.previousElementSibling : el.nextElementSibling
  while (next instanceof HTMLElement && (isDeleted(next) || isUsedUp(next))) next = side === 'before' ? next.previousElementSibling : next.nextElementSibling
  return next instanceof HTMLElement && next.tagName === 'P' ? next : null
}

/** The empty lines under a box, up to the next box or text. */
export function sparesUnder(box: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = []
  let next = box.nextElementSibling
  while (isSpare(next) || isDeleted(next)) {
    if (isSpare(next)) out.push(next as HTMLElement)
    next = next!.nextElementSibling
  }
  return out
}

/** One line of a paragraph's text, in pixels. */
function lineHeight(el: HTMLElement): number {
  const style = getComputedStyle(el)
  return parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2
}

/** An empty line stands as tall as a line of text, as in Word: the screen would otherwise show it shorter. */
export function sizeSpare(spare: HTMLElement): void {
  spare.style.minHeight = `${lineHeight(spare)}px`
}

/** How many lines a box's answer takes now, wrapped lines included (at least one). */
function linesOf(box: HTMLElement): number {
  return Math.max(1, Math.round(box.offsetHeight / lineHeight(box)))
}

const show = (spare: HTMLElement) => {
  delete spare.dataset.usedUp
  spare.style.display = ''
}
const takeUp = (spare: HTMLElement) => {
  spare.dataset.usedUp = '1'
  spare.style.display = 'none'
}

/**
 * Lays out a box's empty lines for its answer. Grow on: all of them stay, so the cell grows with the answer. Grow off:
 * each extra line of the answer uses up the empty line right under the box, from the top down.
 */
export function fitBox(box: HTMLElement, grows: boolean): void {
  const spares = sparesUnder(box)
  const taken = grows ? 0 : Math.min(spares.length, linesOf(box) - 1)
  spares.forEach((spare, i) => (i < taken ? takeUp(spare) : show(spare)))
}

/** Whether a box's answer can take one more line within its room: its own line and the empty lines under it. */
export const hasRoomForLine = (box: HTMLElement): boolean => linesOf(box) < 1 + sparesUnder(box).length

/**
 * Shift+Enter: the first free empty line under a box becomes a box of its own, right under the answer. The lines the
 * old box has used up stay its own; the new box takes the empty lines after it. Null when no free line is left.
 */
export function splitBox(box: HTMLElement): HTMLElement | null {
  const free = sparesUnder(box).find((s) => !isUsedUp(s))
  if (!free) return null
  delete free.dataset.spare
  free.style.minHeight = ''
  return free
}
