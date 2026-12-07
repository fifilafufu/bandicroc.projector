// Text box sizes in page units, so a box is the same size on the page at every zoom. On a PDF page the middle size
// matches the page's own body text near the click; the toolbar's Small and Large are steps around it.

import { TEXT_SIZES } from './model'

/** One run of page text: its font size and the middle of its line, both in page units, and how many letters it has. */
export interface TextRun {
  y: number
  size: number
  letters: number
}

/** How far above and below the click page text counts as "near", in page units (PDF points). */
const NEAR = 90
/** Font sizes closer than this are counted as the same size (rounding in the PDF). */
const SAME = 0.6

/**
 * The body text size near `y`: among the runs within NEAR, the size that the most letters are set in, so headings
 * and small print don't win over the question text. Falls back to the whole page; undefined when it has no text.
 */
export function bodyTextSize(runs: TextRun[], y: number): number | undefined {
  const near = runs.filter((r) => Math.abs(r.y - y) <= NEAR)
  return mostLetters(near.length ? near : runs)
}

function mostLetters(runs: TextRun[]): number | undefined {
  const groups: { size: number; letters: number }[] = []
  for (const r of runs) {
    if (!(r.size > 0) || r.letters <= 0) continue
    const g = groups.find((x) => Math.abs(x.size - r.size) < SAME)
    if (g) g.letters += r.letters
    else groups.push({ size: r.size, letters: r.letters })
  }
  groups.sort((a, b) => b.letters - a.letters)
  return groups[0]?.size
}

/** Base size where a page has no text (images, scans): a fiftieth of the page width, about 12 pt on A4. */
export function plainBaseSize(pageWidth: number): number {
  return pageWidth / 50
}

/** The middle toolbar size; the others are this many times larger or smaller. */
const MIDDLE = TEXT_SIZES[1].value

/** The font size of a text box in page units: the base size stepped by the size picked in the toolbar. */
export function textBoxSize(base: number, picked: number): number {
  return (base * picked) / MIDDLE
}
