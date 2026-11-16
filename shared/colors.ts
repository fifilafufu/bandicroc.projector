/** A block keeps a colour tag such as purple-mid. The palette in use says what that looks like. */
export const HUES = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'] as const
export const SHADES = ['light', 'mid', 'dark'] as const

export type Hue = (typeof HUES)[number]
export type Shade = (typeof SHADES)[number]

/** Each palette's own mid shade of every hue, in the order of HUES. In a palette of one family, a hue only stands for a shade of that family. */
export const BLOCK_PALETTES: { name: string; mids: string[]; family?: boolean; complement?: string }[] = [
  { name: 'Classic', mids: ['#e06c6c', '#e0a458', '#e3c84f', '#6fbf73', '#4fc4b0', '#5f9fe8', '#a97be8', '#e887b8'] },
  { name: 'Neon', mids: ['#ff5a5f', '#ff9f1c', '#ffd93d', '#3ddc84', '#1fd6c4', '#3a9bff', '#a45cff', '#ff5fa8'] },
  { name: 'Preppy pink', mids: ['#e8788f', '#f2a27e', '#f5d27a', '#9fd8a0', '#86d3c8', '#8fb8ee', '#c09be8', '#f08fc0'] },
  { name: 'Midnight', mids: ['#d9606f', '#d98a4f', '#d6b84a', '#4fb88c', '#3fb4c4', '#5b7be0', '#7f6be8', '#c05fb8'] },
  { name: 'Meadow', mids: ['#c46a5a', '#cf9450', '#c9b45c', '#6f9f6f', '#6fa89a', '#6f93a8', '#8f80a8', '#b87f98'] },
  { name: 'Sunset', mids: ['#e8694a', '#f08a3d', '#f2b15c', '#b5a84f', '#4f9f9a', '#6a5a9a', '#a8558f', '#d9577f'] },
  { name: 'Muted', mids: ['#c9797a', '#d49a6a', '#d9c27e', '#8fae8b', '#7fb0a8', '#85a3c4', '#a890c4', '#d498b0'] },
  { name: 'Light pink', mids: ['#e8768f', '#f2958f', '#f7b7a8', '#e6a4b4', '#d9a0c0', '#c9a0d6', '#d884c0', '#f48fb8'], family: true, complement: '#5cc8b0' },
  { name: 'Bubblegum', mids: ['#ff5c9e', '#ff7eb0', '#ffa3c7', '#ff8fd0', '#f76fc0', '#d97ae8', '#e85fd0', '#ff94c2'], family: true, complement: '#3fd6a0' },
  { name: 'Sage', mids: ['#8a9a6f', '#a3a86f', '#bcc08a', '#7fa37a', '#7aa596', '#8aa8a0', '#93a08f', '#a6b89a'], family: true, complement: '#c48aa8' },
  { name: 'Peach', mids: ['#f0876a', '#f5a26f', '#f7c65f', '#e8c77a', '#f2b98a', '#f0a890', '#e89a7f', '#f7b49a'], family: true, complement: '#6aa8e8' }
]

/** The accent of a palette with all colours: it stays out of their way. */
const NEUTRAL_ON_DARK = '#c9cad0'
const NEUTRAL_ON_LIGHT = '#55565c'
/** A complement is made for a dark background. On a light one it's this much darker, to stay readable. */
const COMPLEMENT_ON_LIGHT_MIX = 0.4
const ACCENT_DARK_INK = '#1b1a1f'

const LIGHT_MIX = 0.35
const DARK_MIX = 0.28
/** How close the text of a block has to be to black or white at least. It never gets there. */
const INK_MIX = 0.78
const INK_MAX = 0.98
const INK_CONTRAST = 4.5
/** A break inside a block, in HSL: a deeper shade (more saturated, darker) on a light theme, a paler one on a dark theme. */
const BREAK_DEEPER = { saturation: 0.06, lightness: -0.15 }
const BREAK_PALER = { saturation: 0.05, lightness: 0.12 }

export const colorTag = (hue: Hue, shade: Shade): string => `${hue}-${shade}`

const channels = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

/** `color` moved a part of the way to `target`. */
export function mix(color: string, target: string, amount: number): string {
  const to = channels(target)
  const mixed = channels(color).map((c, i) => Math.round(c + (to[i] - c) * amount))
  return `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('')}`
}

function shaded(mid: string, shade: Shade): string {
  if (shade === 'light') return mix(mid, '#ffffff', LIGHT_MIX)
  return shade === 'dark' ? mix(mid, '#000000', DARK_MIX) : mid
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
  const complement = BLOCK_PALETTES.find((p) => p.name === paletteName)?.complement
  return {
    dark: withInk(complement ?? NEUTRAL_ON_DARK),
    light: withInk(complement ? mix(complement, '#000000', COMPLEMENT_ON_LIGHT_MIX) : NEUTRAL_ON_LIGHT)
  }
}

/** The colour of a goal on the calendar: it has to stand out, so the palette's red, or in one family the complement. */
export function goalColor(paletteName: string): string {
  return BLOCK_PALETTES.find((p) => p.name === paletteName)?.complement ?? blockColor('red-mid', paletteName)
}

/** Text for a block: a very dark or very light tint of its own colour, whichever reads better. */
export function blockInk(color: string): string {
  const target = contrast(color, '#000000') >= contrast(color, '#ffffff') ? '#000000' : '#ffffff'
  let amount = INK_MIX
  while (amount < INK_MAX && contrast(color, mix(color, target, amount)) < INK_CONTRAST) amount += 0.02
  return mix(color, target, amount)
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

/**
 * A break inside a block: the same hue as the block, deeper on a light theme and paler on a dark one, never toward grey.
 * A shade in the middle can be hard to read on: it goes a little further until its text reads well.
 */
export function breakShades(color: string): { light: string; lightInk: string; dark: string; darkInk: string } {
  const [h, s, l] = toHsl(color)
  const shade = ({ saturation, lightness }: { saturation: number; lightness: number }) => {
    let step = 1
    let band = ''
    do {
      band = fromHsl([h, Math.min(1, s + saturation), Math.min(0.94, Math.max(0.12, l + lightness * step))])
      step += 0.15
    } while (step < 2.5 && contrast(band, blockInk(band)) < INK_CONTRAST)
    return band
  }
  const light = shade(BREAK_DEEPER)
  const dark = shade(BREAK_PALER)
  return { light, lightInk: blockInk(light), dark, darkInk: blockInk(dark) }
}

/** The CSS variables of a block in `color`: its colour and text, and its breaks' colour and text, which follow the theme's light or dark `color-scheme`. */
export function blockVars(color: string): Record<string, string> {
  const b = breakShades(color)
  return {
    '--block-color': color,
    '--block-ink': blockInk(color),
    '--break-color': `light-dark(${b.light}, ${b.dark})`,
    '--break-ink': `light-dark(${b.lightInk}, ${b.darkInk})`
  }
}
