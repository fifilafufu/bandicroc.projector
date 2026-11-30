/** A block keeps a colour tag such as purple-mid. The palette in use says what that looks like. */
export const HUES = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const
export const SHADES = ['light', 'mid', 'dark'] as const

export type Hue = (typeof HUES)[number]
export type Shade = (typeof SHADES)[number]

/** Each palette's own mid shade of every hue, in the order of HUES. In a palette of one family, a hue only stands for a shade of that family. */
export const BLOCK_PALETTES: { name: string; mids: string[]; family?: boolean; complement?: string; fromTheme?: 'colours' | 'family' }[] = [
  { name: 'Classic', mids: ['#e06c6c', '#e0a458', '#e3c84f', '#6fbf73', '#4fc4b0', '#5f9fe8', '#a97be8', '#e887b8'] },
  { name: 'Neon', mids: ['#ff5a5f', '#ff9f1c', '#ffd93d', '#3ddc84', '#1fd6c4', '#3a9bff', '#a45cff', '#ff5fa8'] },
  { name: 'Preppy pink', mids: ['#e8788f', '#f2a27e', '#f5d27a', '#9fd8a0', '#86d3c8', '#8fb8ee', '#c09be8', '#f08fc0'] },
  { name: 'Midnight', mids: ['#d9606f', '#d98a4f', '#d6b84a', '#4fb88c', '#3fb4c4', '#5b7be0', '#7f6be8', '#c05fb8'] },
  { name: 'Meadow', mids: ['#c46a5a', '#cf9450', '#c9b45c', '#6f9f6f', '#6fa89a', '#6f93a8', '#8f80a8', '#b87f98'] },
  { name: 'Sunset', mids: ['#e8694a', '#f08a3d', '#f2b15c', '#b5a84f', '#4f9f9a', '#6a5a9a', '#a8558f', '#d9577f'] },
  { name: 'Muted', mids: ['#c9797a', '#d49a6a', '#d9c27e', '#8fae8b', '#7fb0a8', '#85a3c4', '#a890c4', '#d498b0'] },
  // The two palettes made from the chosen theme by applyThemePalette (App.tsx): colourful here, one family below.
  { name: 'My theme', mids: [], fromTheme: 'colours' },
  { name: 'Light pink', mids: ['#e8768f', '#f2958f', '#f7b7a8', '#e6a4b4', '#d9a0c0', '#c9a0d6', '#d884c0', '#f48fb8'], family: true, complement: '#5cc8b0' },
  { name: 'Bubblegum', mids: ['#ff5c9e', '#ff7eb0', '#ffa3c7', '#ff8fd0', '#f76fc0', '#d97ae8', '#e85fd0', '#ff94c2'], family: true, complement: '#3fd6a0' },
  { name: 'Sage', mids: ['#8a9a6f', '#a3a86f', '#bcc08a', '#7fa37a', '#7aa596', '#8aa8a0', '#93a08f', '#a6b89a'], family: true, complement: '#c48aa8' },
  { name: 'My theme tones', mids: [], family: true, fromTheme: 'family' },
  { name: 'Peach', mids: ['#f0876a', '#f5a26f', '#f7c65f', '#e8c77a', '#f2b98a', '#f0a890', '#e89a7f', '#f7b49a'], family: true, complement: '#6aa8e8' }
]

/** The accent of a palette with all colours: it stays out of their way. */
const NEUTRAL_ON_DARK = '#c9cad0'
const NEUTRAL_ON_LIGHT = '#55565c'
/** A complement is made for a dark background. On a light one it's this much darker, to stay readable. */
const COMPLEMENT_ON_LIGHT_MIX = 0.4
const ACCENT_DARK_INK = '#1b1a1f'

/**
 * The five values of a hue, lightest first. A block is given one of the middle three (SHADES); the lightest is only
 * for the breaks of a light block and the deepest only for the edge of a dark one.
 */
const VALUES = ['lighter', 'light', 'mid', 'dark', 'darker'] as const
type Value = (typeof VALUES)[number]
/** Lighter values go toward white. */
const TINT: Partial<Record<Value, number>> = { lighter: 0.64, light: 0.35 }
/**
 * Deeper values lose light but not colour: mixing with black would take the colour out with the light and leave mud, so
 * `chroma` is how much of the mid's colour strength (the gap between its strongest and weakest channel) a deeper value has.
 */
const DEEPEN: Partial<Record<Value, { light: number; chroma: number }>> = { dark: { light: 0.76, chroma: 1.2 }, darker: { light: 0.56, chroma: 1.25 } }
/** Yellows go toward orange as they deepen (in turns of the hue circle), or they turn olive. */
const YELLOWS = [38 / 360, 72 / 360]
const YELLOW_TURN = -0.035
/** How close the text of a block has to be to black or white at least. It never gets there. */
const INK_MIX = 0.78
const INK_MAX = 0.98
const INK_CONTRAST = 4.5
/**
 * The eight colours of the palette made from a theme, as steps around its accent: how far round the colour circle (in
 * turns) and how much lighter or darker. Close enough to read as the theme, far enough apart to tell blocks apart.
 */
const THEME_STEPS: [number, number][] = [
  [-0.075, 0.04],
  [-0.05, -0.1],
  [-0.025, 0.09],
  [0, 0],
  [0.025, -0.07],
  [0.05, 0.1],
  [0.075, -0.03],
  [0.1, 0.05]
]
/** Blocks must stand out from the page and keep some colour: the accent's strength and lightness are kept inside these. */
const THEME_SATURATION = [0.4, 0.85]
const THEME_LIGHTNESS = [0.4, 0.74]
/** An accent weaker than this is a grey: it says nothing about colour, so the family is made from this blue. */
const GREY = 0.12
const GREY_FAMILY = '#5f9fe8'
export const THEME_PALETTE = 'My theme'
export const THEME_FAMILY = 'My theme tones'
/**
 * The family made from a theme, as steps from its accent: a small turn round the colour circle, a step lighter or
 * darker, and how much of the accent's strength is kept. It varies mostly in lightness and strength, as Sage and Peach do.
 */
// The accent itself is the third (yellow's place), so the two palettes made from a theme never share a colour.
const FAMILY_STEPS: [number, number, number][] = [
  [-0.04, -0.13, 0.95],
  [-0.025, 0.09, 0.85],
  [0, 0, 1],
  [-0.012, -0.05, 0.7],
  [0.012, 0.13, 0.8],
  [0.025, -0.09, 0.6],
  [0.035, 0.05, 0.95],
  [0.045, -0.17, 0.8]
]
const FAMILY_SATURATION = [0.45, 0.85]
const FAMILY_LIGHTNESS = [0.42, 0.66]
/** A grey family sits around this lightness (light enough for dark block text), its steps spread wider to tell the greys apart. */
const GREY_FAMILY_LIGHT = 0.62
const GREY_FAMILY_SPREAD = 1.35
/** How far the deepest and the lightest steps lean toward the theme's darkest and lightest colour (its text and background). */
const FAMILY_LEAN = { dark: 0.12, light: 0.1 }

const themeHsl = (accent: string): [number, number, number] => {
  const hsl = /^#[0-9a-f]{6}$/i.test(accent) ? toHsl(accent) : null
  return hsl && hsl[1] >= GREY ? hsl : toHsl(GREY_FAMILY)
}

/** The colourful palette made from a theme: the accent and its neighbours further round the colour circle, at about its strength and lightness. */
export function themeMids(accent: string): string[] {
  const [h, s, l] = themeHsl(accent)
  const clamp = (v: number, [lo, hi]: number[]) => Math.min(hi, Math.max(lo, v))
  const saturation = clamp(s, THEME_SATURATION)
  const light = clamp(l, THEME_LIGHTNESS)
  return THEME_STEPS.map(([turn, step]) => fromHsl([(h + turn + 1) % 1, saturation, clamp(light + step, [0.34, 0.8])]))
}

/**
 * The one colour family made from a theme: close to the accent's hue, varying in lightness and strength, the deeper
 * ones leaning toward the theme's darker colour (text or background) and the lighter ones toward its lighter one.
 */
export function themeFamilyMids(accent: string, text: string, bg: string): string[] {
  const clamp = (v: number, [lo, hi]: number[]) => Math.min(hi, Math.max(lo, v))
  const hex = (c: string, fallback: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c : fallback)
  const [t, b] = [hex(text, '#000000'), hex(bg, '#ffffff')]
  const [darkEnd, lightEnd] = contrast(t, '#000000') < contrast(b, '#000000') ? [t, b] : [b, t]
  const deepest = Math.min(...FAMILY_STEPS.map(([, step]) => step))
  const lightest = Math.max(...FAMILY_STEPS.map(([, step]) => step))
  const lean = (color: string, step: number): string => (step < 0 ? mix(color, darkEnd, FAMILY_LEAN.dark * (step / deepest)) : step > 0 ? mix(color, lightEnd, FAMILY_LEAN.light * (step / lightest)) : color)
  // A grey accent (a minimal, grey theme) makes a family of greys: its own faint tint, told apart by lightness alone.
  const own = /^#[0-9a-f]{6}$/i.test(accent) ? toHsl(accent) : null
  if (own && own[1] < GREY) {
    const [gh, gs] = own
    return FAMILY_STEPS.map(([, step]) => lean(fromHsl([gh, gs, clamp(GREY_FAMILY_LIGHT + step * GREY_FAMILY_SPREAD, [0.3, 0.86])]), step))
  }
  const [h, s, l] = themeHsl(accent)
  const saturation = clamp(s, FAMILY_SATURATION)
  const light = clamp(l, FAMILY_LIGHTNESS)
  return FAMILY_STEPS.map(([turn, step, strength]) => {
    const color = fromHsl([(h + turn + 1) % 1, Math.max(0.35, saturation * strength), clamp(light + step, [0.3, 0.8])])
    return lean(color, step)
  })
}

/** The complement of a palette made from a theme: the opposite of the accent, for goals (and, in the family, an accent that follows the palette). */
function themeComplement(accent: string): string {
  return fromHsl([(themeHsl(accent)[0] + 0.5) % 1, 0.6, 0.63])
}

/** Sets the palettes made from a theme to that theme's colours. */
export function applyThemePalette({ accent, text, bg }: { accent: string; text: string; bg: string }): void {
  for (const palette of BLOCK_PALETTES) {
    if (!palette.fromTheme) continue
    palette.mids = palette.fromTheme === 'family' ? themeFamilyMids(accent, text, bg) : themeMids(accent)
    palette.complement = themeComplement(accent)
  }
}

export const colorTag = (hue: Hue, shade: Shade): string => `${hue}-${shade}`

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `color` moved a part of the way to `target`. */
export function mix(color: string, target: string, amount: number): string {
  const to = channels(target)
  const mixed = channels(color).map((c, i) => Math.round(c + (to[i] - c) * amount))
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

function shaded(mid: string, value: Value): string {
  const tint = TINT[value]
  if (tint !== undefined) return mix(mid, '#ffffff', tint)
  const deepen = DEEPEN[value]
  if (!deepen) return mid
  const [h, sat, l] = toHsl(mid)
  const light = l * deepen.light
  // In HSL, saturation is the colour strength as a part of the most that lightness can hold.
  const room = (lightness: number) => 1 - Math.abs(2 * lightness - 1)
  const saturation = Math.min(1, (sat * room(l) * deepen.chroma) / room(light))
  const yellow = h >= YELLOWS[0] && h <= YELLOWS[1]
  return fromHsl([yellow ? h + YELLOW_TURN * (1 - deepen.light) * 2.5 : h, saturation, light])
}

const isTag = (value: string): boolean => {
  const [hue, shade] = value.split('-')
  return HUES.includes(hue as Hue) && SHADES.includes(shade as Shade)
}

/** The tag of a saved colour. Blocks saved before tags have a plain colour: they get the closest tag of the first palette. */
export function tagOf(value: string): string {
  if (isTag(value) || !/^#[0-9a-f]{6}$/i.test(value)) return isTag(value) ? value : colorTag('blue', 'mid')
  const from = channels(value)
  const distance = (hex: string) => channels(hex).reduce((sum, c, i) => sum + (c - from[i]) ** 2, 0)
  const tags = HUES.flatMap((hue, i) => SHADES.map((shade) => ({ tag: colorTag(hue, shade), hex: shaded(BLOCK_PALETTES[0].mids[i], shade) })))
  return tags.reduce((best, next) => (distance(next.hex) < distance(best.hex) ? next : best)).tag
}

/** What a tag, or a colour saved before tags, looks like in a palette. */
export function blockColor(value: string, paletteName: string): string {
  const [hue, shade] = tagOf(value).split('-') as [Hue, Shade]
  const palette = BLOCK_PALETTES.find((p) => p.name === paletteName) ?? BLOCK_PALETTES[0]
  return shaded(palette.mids[HUES.indexOf(hue)], shade)
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const withInk = (accent: string) => ({ accent, ink: contrast(accent, ACCENT_DARK_INK) >= contrast(accent, '#ffffff') ? ACCENT_DARK_INK : '#ffffff' })

/** The accent of the app with a palette, on a dark and a light background: neutral, or the opposite of a colour family. */
export function paletteAccent(paletteName: string) {
  const palette = BLOCK_PALETTES.find((p) => p.name === paletteName)
  // Only a family's complement colours the app; a colourful palette's (My theme) is only for goals.
  const complement = palette?.family ? palette.complement : undefined
  return {
    dark: withInk(complement ?? NEUTRAL_ON_DARK),
    light: withInk(complement ? mix(complement, '#000000', COMPLEMENT_ON_LIGHT_MIX) : NEUTRAL_ON_LIGHT)
  }
}

/** The colour of a goal on the calendar: it has to stand out, so the palette's red, or its complement when it has one (a family, My theme). */
export function goalColor(paletteName: string): string {
  return BLOCK_PALETTES.find((p) => p.name === paletteName)?.complement ?? blockColor('red-mid', paletteName)
}

/** The lightest or darkest tint of `color` toward `target` it needs to read on it, or null when even the last one doesn't. */
function inkToward(color: string, target: string): string | null {
  for (let amount = INK_MIX; amount <= INK_MAX + 1e-9; amount += 0.02) {
    const ink = mix(color, target, amount)
    if (contrast(color, ink) >= INK_CONTRAST) return ink
  }
  return null
}

/** Text for a block: a very dark tint of its own colour, the same on every block; a very light one only where dark can't reach 4.5:1. */
export function blockInk(color: string): string {
  return inkToward(color, '#000000') ?? inkToward(color, '#ffffff') ?? mix(color, contrast(color, '#000000') >= contrast(color, '#ffffff') ? '#000000' : '#ffffff', INK_MAX)
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = channels(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function fromHsl([h, s, l]: [number, number, number]): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const part = (t: number) => {
    t = (t + 1) % 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  const rgb = s === 0 ? [l, l, l] : [part(h + 1 / 3), part(h), part(h - 1 / 3)]
  return `#${rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('')}`
}

/** A block's colour with the value one step lighter (its breaks) and one step deeper (its edge), all of one hue. */
export interface BlockShades {
  color: string
  lighter: string
  darker: string
}

/** A colour that isn't a tag (a goal's): its own steps, made the way the palette's values are. */
function stepsOf(color: string): BlockShades {
  return { color, lighter: shaded(color, 'light'), darker: shaded(color, 'dark') }
}

/** What a tag looks like in a palette, with its neighbours on the ladder of five values. */
export function blockShades(value: string, paletteName: string): BlockShades {
  const [hue, shade] = tagOf(value).split('-') as [Hue, Shade]
  const palette = BLOCK_PALETTES.find((p) => p.name === paletteName) ?? BLOCK_PALETTES[0]
  const mid = palette.mids[HUES.indexOf(hue)]
  const at = VALUES.indexOf(shade)
  return { color: shaded(mid, shade), lighter: shaded(mid, VALUES[at - 1]), darker: shaded(mid, VALUES[at + 1]) }
}

/** The panel colour of the theme on screen, with "Block text in the panel colour" on (applyInkPanel, App.tsx); null when off. */
let inkPanel: string | null = null
export function applyInkPanel(panel: string | null): void {
  inkPanel = panel && /^#[0-9a-f]{6}$/i.test(panel) ? panel : null
}

/** Text on a block colour: the panel's colour when that setting is on, else a tint of the block's own colour. */
export function inkOn(color: string): string {
  return inkPanel ?? blockInk(color)
}

/** The CSS variables of a block: its colour and text, its edge (one value deeper) and its breaks (one value lighter) with their text. */
export function blockVars(block: string | BlockShades): Record<string, string> {
  const { color, lighter, darker } = typeof block === 'string' ? stepsOf(block) : block
  return {
    '--block-color': color,
    '--block-ink': inkOn(color),
    '--block-edge': darker,
    '--break-color': lighter,
    '--break-ink': inkOn(lighter)
  }
}

applyThemePalette({ accent: '#4a8fd0', text: '#1c1c1e', bg: '#f3f2ef' })
