import { contrast, mix } from '../../shared/colors'

/**
 * Theme engine (VISUALS.md "Theme engine"). Pure logic: a theme of 4 main colours plus font,
 * radius and overlay style becomes the full set of CSS variables, with contrast fixed where needed.
 * Applying the variables to the window comes with the Appearance dialog (PLAN 4.5).
 */

export const FONTS = {
  System: "system-ui, 'Segoe UI', Roboto, sans-serif",
  Inter: "'Inter', system-ui, 'Segoe UI', sans-serif",
  Nunito: "'Nunito', system-ui, 'Segoe UI', sans-serif",
  'Atkinson Hyperlegible': "'Atkinson Hyperlegible', system-ui, 'Segoe UI', sans-serif",
  Lora: "'Lora', Georgia, serif",
  'Playfair Display': "'Playfair Display', Georgia, serif"
} as const

export type FontName = keyof typeof FONTS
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
    '--font-body': FONTS[theme.bodyFont] ?? FONTS.System,
    '--font-heading': FONTS[theme.headingFont] ?? FONTS[theme.bodyFont] ?? FONTS.System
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
    typeof t.bodyFont === 'string' && t.bodyFont in FONTS &&
    typeof t.headingFont === 'string' && t.headingFont in FONTS &&
    typeof t.radius === 'number' &&
    (t.overlay === 'dark' || t.overlay === 'light') &&
    optional.every((key) => t[key] === undefined || isHex(t[key]))
  )
}

/** Built-in themes (VISUALS.md). Classic gives its exact values, so the app looks the same once the engine drives it. */
export const PRESET_THEMES: Theme[] = [
  {
    id: 'classic-dark', name: 'Classic dark', bg: '#18191c', panel: '#222327', text: '#ececee', accent: '#c9cad0',
    surface2: '#2b2c31', border: '#36373d', text2: '#b4b5bb', muted: '#8a8b92', accentInk: '#1b1a1f', danger: '#e06c6c',
    bodyFont: 'System', headingFont: 'System', radius: 10, overlay: 'dark'
  },
  {
    id: 'classic-light', name: 'Classic light', bg: '#f3f2ef', panel: '#ffffff', text: '#1c1c1e', accent: '#55565c',
    surface2: '#f0efeb', border: '#dcdad4', text2: '#45464b', muted: '#74757b', accentInk: '#ffffff',
    bodyFont: 'System', headingFont: 'System', radius: 10, overlay: 'light'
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
