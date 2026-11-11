import { contrast, mix, paletteAccent } from './colors'
import { FONTS, fontStack, isFontName, type FontName } from './fonts'

/**
 * Theme engine (VISUALS.md "Theme engine"). Pure logic: a theme of 4 main colours plus font,
 * radius and overlay style becomes the full set of CSS variables, with contrast fixed where needed.
 * `themeCss` turns the chosen theme into one stylesheet: the main process serves it before first
 * paint (cm-theme://), and the Appearance dialog puts the same CSS in a <style> for live preview.
 */

export { FONTS, type FontName }
export type OverlayStyle = 'dark' | 'light'

export interface Theme {
  id: string
  name: string
  bg: string
  panel: string
  text: string
  accent: string
  bodyFont: FontName
  headingFont: FontName
  /** Corner roundness, 0 to 24. */
  radius: number
  overlay: OverlayStyle
  /** The accent comes from the calendar palette (3.8c) instead of `accent`. On for Classic. */
  followPalette?: boolean
  /** Optional exact values instead of the derived ones (the presets in VISUALS.md give some). Still contrast-checked. */
  surface2?: string
  border?: string
  text2?: string
  muted?: string
  accentInk?: string
  accentText?: string
  danger?: string
}

/** A colour the contrast fix had to change. */
export interface Adjustment {
  token: string
  label: string
  from: string
  to: string
  /** Contrast after the fix, and what it had to reach. */
  ratio: number
  target: number
  /** False when even pure black or white couldn't reach the target. */
  reached: boolean
}

export interface DerivedTheme {
  scheme: 'dark' | 'light'
  tokens: Record<string, string>
  adjusted: Adjustment[]
}

/** Contrast targets on the panel colour (accent-ink on the accent). */
export const CONTRAST = { text: 7, text2: 4.5, muted: 4.4, accentInk: 4.5, accentText: 3, danger: 3 } as const

export const RADIUS_MIN = 0
export const RADIUS_MAX = 24
export const RADIUS_DEFAULT = 10
export const FIX_STEP = 0.05

const BLACK = '#000000'
const WHITE = '#ffffff'
const NEAR_BLACK_INK = '#1b1a1f'
const DANGER = { dark: '#e06c6c', light: '#c94f4f' }

const HEAT = {
  dark: ['#5c4426', '#8a6330', '#b8823d', '#f0b465'],
  light: ['#f3d7ae', '#e4ae67', '#c47f26', '#8a530e']
}

const OVERLAY: Record<OverlayStyle, Record<string, string>> = {
  dark: {
    '--overlay-bg': 'rgba(24, 25, 28, 0.88)',
    '--overlay-border': 'rgba(255, 255, 255, 0.08)',
    '--overlay-text': '#ececee',
    '--overlay-hover': 'rgba(255, 255, 255, 0.08)',
    '--overlay-sep': 'rgba(255, 255, 255, 0.12)',
    '--stage-bg': '#111214'
  },
  light: {
    '--overlay-bg': 'rgba(255, 255, 255, 0.93)',
    '--overlay-border': 'rgba(0, 0, 0, 0.08)',
    '--overlay-text': '#1f1d1e',
    '--overlay-hover': 'rgba(0, 0, 0, 0.06)',
    '--overlay-sep': 'rgba(0, 0, 0, 0.1)',
    '--stage-bg': '#f2f0ef'
  }
}

/** Dark when white reads better on it than black. */
export const isDark = (color: string): boolean => contrast(color, WHITE) > contrast(color, BLACK)

const isHex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

export const clampRadius = (radius: number): number =>
  Number.isFinite(radius) ? Math.round(Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, radius))) : RADIUS_DEFAULT

/** xs R-4, sm R-2, base R, lg R+4 (never below 0). */
export function radiusScale(radius: number): { xs: number; sm: number; base: number; lg: number } {
  const r = clampRadius(radius)
  return { xs: Math.max(0, r - 4), sm: Math.max(0, r - 2), base: r, lg: r + 4 }
}

/**
 * Moves `color` toward black or white (whichever is away from `against`) in 5% steps until it
 * reaches `target`. If even the end can't, it takes black or white, whichever reads better.
 */
export function fixContrast(color: string, against: string, target: number): { color: string; ratio: number; reached: boolean } {
  let ratio = contrast(color, against)
  if (ratio >= target) return { color, ratio, reached: true }
  const away = isDark(against) ? WHITE : BLACK
  for (let step = 1; step * FIX_STEP <= 1 + 1e-9; step++) {
    const next = mix(color, away, Math.min(1, step * FIX_STEP))
    ratio = contrast(next, against)
    if (ratio >= target) return { color: next, ratio, reached: true }
  }
  const best = contrast(BLACK, against) >= contrast(WHITE, against) ? BLACK : WHITE
  return { color: best, ratio: contrast(best, against), reached: false }
}

/** Turns a theme into every CSS variable the app uses, fixing colours that read too poorly. */
export function deriveTheme(theme: Theme): DerivedTheme {
  const adjusted: Adjustment[] = []
  const checked = (token: string, label: string, color: string, against: string, target: number): string => {
    const fix = fixContrast(color, against, target)
    if (fix.color !== color) adjusted.push({ token, label, from: color, to: fix.color, ratio: fix.ratio, target, reached: fix.reached })
    return fix.color
  }

  const bg = theme.bg.toLowerCase()
  const panel = theme.panel.toLowerCase()
  const scheme = isDark(bg) ? 'dark' : 'light'
  const dark = scheme === 'dark'

  const text = checked('--text', 'Text', theme.text.toLowerCase(), panel, CONTRAST.text)
  const surface2 = theme.surface2 ?? mix(panel, text, dark ? 0.06 : 0.04)
  const border = theme.border ?? mix(panel, text, dark ? 0.12 : 0.14)
  const text2 = checked('--text-2', 'Secondary text', theme.text2 ?? mix(text, panel, 0.28), panel, CONTRAST.text2)
  const muted = checked('--muted', 'Muted text', theme.muted ?? mix(text, panel, 0.42), panel, CONTRAST.muted)

  // Accent-ink is near-black or white; if neither is enough, the accent moves away from the ink.
  let accent = theme.accent.toLowerCase()
  const ink = theme.accentInk ?? (contrast(accent, NEAR_BLACK_INK) >= contrast(accent, WHITE) ? NEAR_BLACK_INK : WHITE)
  accent = checked('--accent', 'Accent', accent, ink, CONTRAST.accentInk)
  const accentText = checked('--accent-text', 'Accent text', theme.accentText ?? accent, panel, CONTRAST.accentText)
  const danger = checked('--danger', 'Danger', theme.danger ?? DANGER[scheme], panel, CONTRAST.danger)

  const radius = radiusScale(theme.radius)
  const heat = HEAT[scheme]

  const tokens: Record<string, string> = {
    '--bg': bg,
    '--surface': panel,
    '--surface-2': surface2,
    '--border': border,
    '--text': text,
    '--text-2': text2,
    '--muted': muted,
    '--accent': accent,
    '--accent-ink': ink,
    '--accent-text': accentText,
    '--danger': danger,
    '--selected-bg': mix(surface2, accent, 0.24),
    '--heat-0': surface2,
    '--heat-1': heat[0],
    '--heat-2': heat[1],
    '--heat-3': heat[2],
    '--heat-4': heat[3],
    ...OVERLAY[theme.overlay],
    '--radius': `${radius.base}px`,
    '--radius-xs': `${radius.xs}px`,
    '--radius-sm': `${radius.sm}px`,
    '--radius-lg': `${radius.lg}px`,
    '--font-body': fontStack(theme.bodyFont),
    '--font-heading': fontStack(isFontName(theme.headingFont) ? theme.headingFont : theme.bodyFont)
  }
  return { scheme, tokens, adjusted }
}

/** Checks a theme read from a file; anything missing or wrong is refused. */
export function isTheme(value: unknown): value is Theme {
  if (!value || typeof value !== 'object') return false
  const t = value as Record<string, unknown>
  const optional = ['surface2', 'border', 'text2', 'muted', 'accentInk', 'accentText', 'danger']
  return (
    typeof t.id === 'string' &&
    typeof t.name === 'string' &&
    [t.bg, t.panel, t.text, t.accent].every(isHex) &&
    isFontName(t.bodyFont) &&
    isFontName(t.headingFont) &&
    typeof t.radius === 'number' &&
    (t.overlay === 'dark' || t.overlay === 'light') &&
    (t.followPalette === undefined || typeof t.followPalette === 'boolean') &&
    optional.every((key) => t[key] === undefined || isHex(t[key]))
  )
}

/** Built-in themes (VISUALS.md). Classic gives its exact values, so the app looks the same once the engine drives it. */
export const PRESET_THEMES: Theme[] = [
  {
    id: 'classic-dark', name: 'Classic dark', bg: '#18191c', panel: '#222327', text: '#ececee', accent: '#c9cad0',
    surface2: '#2b2c31', border: '#36373d', text2: '#b4b5bb', muted: '#8a8b92', accentInk: '#1b1a1f', danger: '#e06c6c',
    bodyFont: 'System', headingFont: 'System', radius: 10, overlay: 'dark', followPalette: true
  },
  {
    id: 'classic-light', name: 'Classic light', bg: '#f3f2ef', panel: '#ffffff', text: '#1c1c1e', accent: '#55565c',
    surface2: '#f0efeb', border: '#dcdad4', text2: '#45464b', muted: '#74757b', accentInk: '#ffffff',
    bodyFont: 'System', headingFont: 'System', radius: 10, overlay: 'light', followPalette: true
  },
  {
    id: 'preppy-pink', name: 'Preppy pink', bg: '#fdf5f8', panel: '#ffffff', text: '#2e2329', accent: '#f4bccc',
    accentInk: '#3b2230', accentText: '#ad4a74', border: '#f2d8e1',
    bodyFont: 'Nunito', headingFont: 'Playfair Display', radius: 16, overlay: 'light'
  },
  {
    id: 'midnight', name: 'Midnight', bg: '#0e1320', panel: '#161d2d', text: '#e7eaf3', accent: '#7fa7ff',
    bodyFont: 'Inter', headingFont: 'Inter', radius: 10, overlay: 'dark'
  },
  {
    id: 'sage', name: 'Sage', bg: '#f1f4ee', panel: '#ffffff', text: '#1d2820', accent: '#3d7651',
    bodyFont: 'Inter', headingFont: 'Lora', radius: 12, overlay: 'light'
  }
]

// ---- Choosing and showing a theme (PLAN 4.5) ----

export type ThemeMode = 'system' | 'light' | 'dark'
export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark']

/** Classic is one card with a dark and a light version; Mode picks between them. Every other theme has one. */
export const CLASSIC = 'classic'
export const CLASSIC_DARK = 'classic-dark'
export const CLASSIC_LIGHT = 'classic-light'
export const DEFAULT_THEME = CLASSIC

const presetOf = (id: string): Theme | undefined => PRESET_THEMES.find((t) => t.id === id)
export const isPresetId = (id: string): boolean => PRESET_THEMES.some((t) => t.id === id)

/** A theme as saved: an edited built-in is kept in themes.json under the built-in's id, so it wins over the preset. */
export function savedTheme(id: string, saved: Theme[]): Theme | undefined {
  return saved.find((t) => t.id === id) ?? presetOf(id)
}

/** The cards of the theme grid: Classic, the other built-ins, then the user's own in the order they were made. */
export function themeCards(saved: Theme[]): { id: string; name: string; custom: boolean }[] {
  const builtIn = [{ id: CLASSIC, name: 'Classic', custom: false }, ...PRESET_THEMES.filter((t) => !t.id.startsWith('classic')).map((t) => ({ id: t.id, name: savedTheme(t.id, saved)!.name, custom: false }))]
  return [...builtIn, ...saved.filter((t) => !isPresetId(t.id)).map((t) => ({ id: t.id, name: t.name, custom: true }))]
}

/** The colours shown for a card: Classic in one scheme, or the card's own theme. Unknown ids are Classic. */
export function themeFor(id: string, saved: Theme[], scheme: 'dark' | 'light'): Theme {
  if (id === CLASSIC || id === CLASSIC_DARK || id === CLASSIC_LIGHT || !savedTheme(id, saved)) {
    return savedTheme(scheme === 'dark' ? CLASSIC_DARK : CLASSIC_LIGHT, saved)!
  }
  return savedTheme(id, saved)!
}

/**
 * What Windows' light/dark should be for the app (Electron's nativeTheme.themeSource): the Mode for Classic,
 * otherwise the theme's own, since Midnight is always dark and Sage always light.
 */
export function themeSource(id: string, saved: Theme[], mode: ThemeMode): ThemeMode {
  if (id === CLASSIC || !savedTheme(id, saved)) return mode
  return isDark(savedTheme(id, saved)!.bg) ? 'dark' : 'light'
}

/** The theme with the palette's accent put in, when it follows the palette. */
export function withPaletteAccent(theme: Theme, palette: string): Theme {
  if (!theme.followPalette) return theme
  const { dark, light } = paletteAccent(palette)
  const { accent, ink } = isDark(theme.bg) ? dark : light
  return { ...theme, accent, accentInk: ink, accentText: undefined }
}

/** Changes made in the editor. Editing a colour drops the exact values that came from it, so they're derived again. */
export function editTheme(theme: Theme, patch: Partial<Theme>): Theme {
  const next: Theme = { ...theme, ...patch }
  if (['bg', 'panel', 'text'].some((k) => k in patch)) {
    delete next.surface2
    delete next.border
    delete next.text2
    delete next.muted
  }
  if ('accent' in patch) {
    delete next.accentInk
    delete next.accentText
    next.followPalette = false
  }
  if ('panel' in patch) delete next.danger
  return next
}

// html:root outranks the :root defaults in tokens.css, whatever order the build puts the sheets in.
const block = (tokens: Record<string, string>, scheme: string): string =>
  `html:root{color-scheme:${scheme};${Object.entries(tokens).map(([k, v]) => `${k}:${v}`).join(';')}}`

/**
 * The stylesheet of the chosen theme. Classic gives both versions, the light one in a media query, so it
 * follows prefers-color-scheme (which Mode drives). `draft` is an unsaved edit shown live in its place.
 */
export function themeCss({ themeId, saved, palette, draft }: { themeId: string; saved: Theme[]; palette: string; draft?: Theme | null }): string {
  const pick = (id: string) => (draft && draft.id === id ? draft : savedTheme(id, saved)!)
  const css = (theme: Theme) => {
    const { scheme, tokens } = deriveTheme(withPaletteAccent(theme, palette))
    return block(tokens, scheme)
  }
  if (themeId === CLASSIC || !savedTheme(themeId, saved)) {
    return `${css(pick(CLASSIC_DARK))}
@media (prefers-color-scheme: light){${css(pick(CLASSIC_LIGHT))}}
`
  }
  return `${css(pick(themeId))}
`
}

/** Background of the window before the page paints. */
export function windowBackground(themeId: string, saved: Theme[], dark: boolean): string {
  return themeFor(themeId, saved, dark ? 'dark' : 'light').bg
}

/** Reads themes.json: anything that isn't a valid theme is left out. */
export const cleanThemes = (value: unknown): Theme[] => (Array.isArray(value) ? value.filter(isTheme) : [])

export const cleanThemeMode = (value: unknown): ThemeMode => (THEME_MODES.includes(value as ThemeMode) ? (value as ThemeMode) : 'system')
