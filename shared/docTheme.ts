// Theme follows the document: the app's colours taken from the file open in the viewer. Only colours that are in
// the file are used (the usual contrast check may still nudge one to keep text readable); fonts, roundness and the
// finish stay the chosen theme's. A black-and-white file gets its own black-and-white look; only a file with a
// single colour (or none) keeps the chosen theme.

import { contrast } from './colors'
import { editTheme, type Theme } from './theme'

/** A colour seen in the file and how much of it: pixels of a page, or the area or text it covers. */
export interface ColorSample {
  /** #rrggbb */
  color: string
  weight: number
}

/** The four colours a theme is made from, as taken from a document. */
export interface DocColors {
  bg: string
  panel: string
  text: string
  accent: string
}

const channels = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

/** How colourful a colour is, 0 (grey) to 1 (fully saturated): the spread of its channels. */
export function chroma(hex: string): number {
  const rgb = channels(hex)
  return (Math.max(...rgb) - Math.min(...rgb)) / 255
}

/** Close enough to count as the same colour: within this distance per channel bucket. */
const STEP = 24
/** A colour that covers less than this share of the samples is noise (anti-aliasing, a tiny icon). */
const LEAST_SHARE = 0.004
/** Colourful enough to be an accent. */
const ACCENT_CHROMA = 0.28
/** Text has to stand out from the background at least this much (the usual body-text minimum). */
const TEXT_CONTRAST = 4.5
/** A panel colour is a second background: close to the page's, but not the same. */
const PANEL_CONTRAST = 1.6

/**
 * The colours of a document, most used first: samples close together count as one colour, shown as its most used
 * exact shade (always a colour that is in the file), so anti-aliased edges and gradients don't count on their own.
 */
export function mainColors(samples: ColorSample[]): { color: string; share: number }[] {
  const groups = new Map<string, { shades: Map<string, number>; weight: number }>()
  let total = 0
  for (const { color, weight } of samples) {
    if (!/^#[0-9a-f]{6}$/i.test(color) || !(weight > 0)) continue
    const exact = color.toLowerCase()
    const key = channels(exact).map((v) => Math.floor(v / STEP)).join(',')
    const group = groups.get(key) ?? { shades: new Map<string, number>(), weight: 0 }
    group.shades.set(exact, (group.shades.get(exact) ?? 0) + weight)
    group.weight += weight
    groups.set(key, group)
    total += weight
  }
  if (total === 0) return []
  return [...groups.values()]
    .map((g) => ({ color: [...g.shades].sort((a, b) => b[1] - a[1])[0][0], share: g.weight / total }))
    .filter((c) => c.share >= LEAST_SHARE)
    .sort((a, b) => b.share - a.share)
}

/**
 * The theme colours of a document: its most used colour as the background, its main text colour, its most used
 * colourful one as the accent, and a second background colour for panels (the background again when there is none).
 * Null when the file has no text colour to build on (empty, or a single colour).
 */
export function docColors(samples: ColorSample[]): DocColors | null {
  const colors = mainColors(samples)
  if (colors.length === 0) return null
  const bg = colors[0].color
  // The accent first: the most used colourful colour that isn't the background.
  const colourful = colors.find((c) => c.color !== bg && chroma(c.color) >= ACCENT_CHROMA && contrast(c.color, bg) >= 1.3)?.color
  // The text: the most used plain colour that reads on the background; else any other that does; else the one that
  // stands out most.
  const others = colors.filter((c) => c.color !== bg && c.color !== colourful)
  const reads = others.filter((c) => contrast(c.color, bg) >= TEXT_CONTRAST)
  const text = reads.find((c) => chroma(c.color) < ACCENT_CHROMA)?.color ?? reads[0]?.color ?? [...others].sort((a, b) => contrast(b.color, bg) - contrast(a.color, bg))[0]?.color
  if (!text || contrast(text, bg) < 1.5) return null
  // A file with no colour of its own (black on white) still has its look: the accent is its most used other shade
  // that stands out from the background (a grey), or else its text colour. Never a colour that isn't in the file.
  const accent = colourful ?? colors.find((c) => c.color !== bg && c.color !== text && contrast(c.color, bg) >= 1.6)?.color ?? text
  const panel = colors.find((c) => c.color !== bg && c.color !== accent && c.color !== text && contrast(c.color, bg) < PANEL_CONTRAST)?.color ?? bg
  return { bg, panel, text, accent }
}

/**
 * The chosen theme in the document's colours: its fonts, roundness, overlay and finish stay, the four colours are
 * the document's, and nothing follows the time of day, Mode or the calendar palette (the document decides light or
 * dark). The exact colours derived from the old ones are worked out again from the new.
 */
export function documentTheme(base: Theme, colors: DocColors): Theme {
  const theme = editTheme(base, { bg: colors.bg, panel: colors.panel, text: colors.text, accent: colors.accent })
  delete theme.night
  return { ...theme, followDay: false, followPalette: false }
}

/**
 * The document's look kept as one of my own themes: the theme on screen in the viewer (`documentTheme`) with its
 * own id and name, so it stays after the file is closed. Not a day theme: no zen scene to tint it.
 */
export function savedDocTheme(base: Theme, colors: DocColors, id: string, name: string): Theme {
  const theme: Theme = { ...documentTheme(base, colors), id, name: name.trim() || 'My theme' }
  delete theme.scene
  return theme
}
