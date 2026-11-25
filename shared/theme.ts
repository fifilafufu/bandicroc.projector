import { contrast, mix, paletteAccent } from './colors'
import { FONTS, fontStack, isFontName, type FontName } from './fonts'
import { finishCss, isFinish, type Finish } from './finish'
import { ZEN_SCENES, type ZenNights, type ZenScene } from './types'
import { zenColors } from './zen'

/**
 * Theme engine (VISUALS.md "Theme engine"). Pure logic: a theme of 4 main colours plus font,
 * radius and overlay style becomes the full set of CSS variables, with contrast fixed where needed.
 * `themeCss` turns the chosen theme into one stylesheet: the main process serves it before first
 * paint (cm-theme://), and the Appearance dialog puts the same CSS in a <style> for live preview.
 */

export { FONTS, type FontName, type Finish }
/** The floating toolbars and the background around a document. Auto: light with light colours, dark with dark ones. */
export type OverlayStyle = 'dark' | 'light' | 'auto'
/** The 4 main colours of a theme's night version. */
export interface NightColors {
  bg: string
  panel: string
  text: string
  accent: string
}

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
  /** How surfaces are drawn (`shared/finish.ts`): flat by default, gloss for Aero. */
  finish?: Finish
  /** The accent comes from the calendar palette (3.8c) instead of `accent`. On for Classic. */
  followPalette?: boolean
  /** Follows the time of day: dims in the evening and switches to `night` (or derived night colours) after sunset. */
  followDay?: boolean
  /** Night colours; without them they're derived from the theme. */
  night?: NightColors
  /** A day theme's zen scene: its sky (water for Koi) tints the background through the day. */
  scene?: ZenScene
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

const OVERLAY: Record<'dark' | 'light', Record<string, string>> = {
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
    // Lines that split content (section headings, setting rows, the folding sections): firmer than an edge, so they
    // show at a glance on every theme; the calendar grid keeps the quieter border.
    '--divider': mix(panel, text, dark ? 0.26 : 0.28),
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
    // One choice for the day and the night version alike; Auto follows the colours on screen.
    ...OVERLAY[theme.overlay === 'auto' ? scheme : theme.overlay],
    '--radius': `${radius.base}px`,
    '--radius-xs': `${radius.xs}px`,
    '--radius-sm': `${radius.sm}px`,
    '--radius-lg': `${radius.lg}px`,
    '--font-body': fontStack(theme.bodyFont),
    '--font-heading': fontStack(isFontName(theme.headingFont) ? theme.headingFont : theme.bodyFont)
  }
  return { scheme, tokens, adjusted }
}

const isNight = (value: unknown): boolean => {
  const n = value as Record<string, unknown> | null
  return !!n && typeof n === 'object' && [n.bg, n.panel, n.text, n.accent].every(isHex)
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
    (t.overlay === 'dark' || t.overlay === 'light' || t.overlay === 'auto') &&
    (t.finish === undefined || isFinish(t.finish)) &&
    (t.followPalette === undefined || typeof t.followPalette === 'boolean') &&
    (t.followDay === undefined || typeof t.followDay === 'boolean') &&
    (t.night === undefined || isNight(t.night)) &&
    (t.scene === undefined || ZEN_SCENES.includes(t.scene as ZenScene)) &&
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
    bodyFont: 'Nunito', headingFont: 'Playfair Display', radius: 16, overlay: 'auto',
    night: { bg: '#1d1519', panel: '#271c22', text: '#f4e4eb', accent: '#f4bccc' }
  },
  {
    id: 'midnight', name: 'Midnight', bg: '#0e1320', panel: '#161d2d', text: '#e7eaf3', accent: '#7fa7ff',
    bodyFont: 'Inter', headingFont: 'Inter', radius: 10, overlay: 'dark'
  },
  {
    id: 'sage', name: 'Sage', bg: '#f1f4ee', panel: '#ffffff', text: '#1d2820', accent: '#3d7651',
    bodyFont: 'Inter', headingFont: 'Lora', radius: 12, overlay: 'auto',
    night: { bg: '#111712', panel: '#19211b', text: '#e4ebe3', accent: '#86bb95' }
  },
  // The day themes: the mood of their zen scene, following the time of day.
  {
    id: 'koi', name: 'Koi', bg: '#eef5f3', panel: '#fbfdfc', text: '#163030', accent: '#c24f36',
    bodyFont: 'Nunito', headingFont: 'Nunito', radius: 14, overlay: 'auto', followDay: true, scene: 'koi',
    night: { bg: '#0b1820', panel: '#12232c', text: '#e2eeec', accent: '#f2a6b8' }
  },
  {
    id: 'forest', name: 'Forest', bg: '#eef3ec', panel: '#fbfcf9', text: '#18261d', accent: '#3f7a58',
    bodyFont: 'Inter', headingFont: 'Lora', radius: 10, overlay: 'auto', followDay: true, scene: 'forest',
    night: { bg: '#0d1120', panel: '#151a2c', text: '#e3e7f0', accent: '#8fbf9f' }
  },
  {
    id: 'mountain', name: 'Mountains', bg: '#f4f1e2', panel: '#fffdf3', text: '#262816', accent: '#b97d1e',
    bodyFont: 'Atkinson Hyperlegible', headingFont: 'Lora', radius: 8, overlay: 'auto', followDay: true, scene: 'mountain',
    night: { bg: '#0f141c', panel: '#171e28', text: '#efe8d6', accent: '#e3b25a' }
  },
  // Frutiger Aero: sky blue and aqua, glass and gloss (`shared/finish.ts`), Segoe UI through System.
  {
    id: 'aero', name: 'Aero', bg: '#d9eef9', panel: '#f6fbff', text: '#0e2a40', accent: '#3fb4ea',
    accentInk: '#08263a', accentText: '#0b74b0', border: '#b9dcef', muted: '#5e7080',
    bodyFont: 'System', headingFont: 'System', radius: 12, overlay: 'auto', finish: 'gloss',
    night: { bg: '#061a2c', panel: '#0c2740', text: '#e2f2fc', accent: '#4cc3f2' }
  }
]

// ---- Choosing and showing a theme (PLAN 4.5) ----

export type ThemeMode = 'system' | 'light' | 'dark'
export const THEME_MODES: ThemeMode[] = ['system', 'light', 'dark']

/** Classic is one card with a dark and a light version; Mode picks between them. Every other theme has one. */
export const CLASSIC = 'classic'
export const CLASSIC_DARK = 'classic-dark'
export const CLASSIC_LIGHT = 'classic-light'
const presetOf = (id: string): Theme | undefined => PRESET_THEMES.find((t) => t.id === id)
export const isPresetId = (id: string): boolean => PRESET_THEMES.some((t) => t.id === id)

/**
 * A theme as saved: an edited built-in is kept in themes.json under the built-in's id, so it wins over the preset.
 * An edit with the built-in's own four colours takes the exact values it lacks (such as a muted colour the built-in
 * gained after the edit was saved) from the built-in, so it looks as the built-in does now.
 */
export function savedTheme(id: string, saved: Theme[]): Theme | undefined {
  const own = saved.find((t) => t.id === id)
  const preset = presetOf(id)
  if (!own || !preset) return own ?? preset
  const sameColours = (['bg', 'panel', 'text', 'accent'] as const).every((k) => own[k].toLowerCase() === preset[k].toLowerCase())
  if (!sameColours) return own
  const filled: Theme = { ...own }
  for (const key of EXACT) if (filled[key] === undefined && preset[key] !== undefined) filled[key] = preset[key]
  return filled
}

/**
 * The theme on screen: the zen scene's own theme (Koi, Forest, Mountains) while the zen view is open and the
 * "Theme follows the zen scene" switch is on, otherwise the chosen one.
 */
export function shownThemeId(themeId: string, saved: Theme[], zenTheme: boolean, zenOpen: boolean, scene: ZenScene): string {
  return zenTheme && zenOpen && savedTheme(scene, saved) ? scene : themeId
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
 * Mode, for every theme that can be dark or light: Classic picks its dark or light version; a light theme shows
 * its night version on Dark, its day colours on Light (following the time of day if that's on), and on System
 * whichever Windows is set to. A theme that is only dark (Midnight) has no Mode.
 */
export const wantsNight = (mode: ThemeMode, windowsDark: boolean): boolean => mode === 'dark' || (mode === 'system' && windowsDark)

/** Whether Mode applies to a theme: Classic and the light themes, not one that is only dark. */
export const modeApplies = (id: string, saved: Theme[]): boolean => id === CLASSIC || !savedTheme(id, saved) || !isDark(savedTheme(id, saved)!.bg)

/** A theme as Mode and the time of day show it: its night version when Mode asks for it, else as `themeAt`. */
export function shownTheme(theme: Theme, minute: number, night: boolean, scene?: ZenScene, nights?: ZenNights): Theme {
  if (night && !isDark(theme.bg)) return nightVersion(theme)
  return themeAt(theme, minute, scene, nights)
}

/** A light theme's night version as it is: its night colours (its own, its built-in's, or derived), dark overlay. */
export function nightVersion(theme: Theme): Theme {
  const night: Theme = { ...theme, ...nightColors(theme), followPalette: false, followDay: false }
  for (const key of EXACT) delete night[key]
  return night
}

/**
 * What Windows' light/dark should be for the app (Electron's nativeTheme.themeSource): the Mode for Classic; for a
 * light theme System while Mode is System (so the app can tell what Windows is set to), else the theme as shown;
 * a theme that is only dark is dark.
 */
export function themeSource(id: string, saved: Theme[], mode: ThemeMode, minute = NOON): ThemeMode {
  if (id === CLASSIC || !savedTheme(id, saved)) return mode
  const theme = savedTheme(id, saved)!
  if (isDark(theme.bg)) return 'dark'
  if (mode !== 'light') return mode
  return isDark(themeAt(theme, minute).bg) ? 'dark' : 'light'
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
export function themeCss({ themeId, saved, palette, draft, minute = NOON, scene, nights, mode = 'light', windowsDark = false, fixed, gloss = false }: { themeId: string; saved: Theme[]; palette: string; draft?: Theme | null; minute?: number; scene?: ZenScene; nights?: ZenNights; mode?: ThemeMode; windowsDark?: boolean; fixed?: Theme | null; gloss?: boolean }): string {
  const night = wantsNight(mode, windowsDark)
  const pick = (id: string) => {
    const theme = draft && draft.id === id ? draft : savedTheme(id, saved)!
    // Classic's two versions are picked by the media query below; Mode turns every other light theme to its night.
    return id === CLASSIC_DARK || id === CLASSIC_LIGHT ? themeAt(theme, minute, scene, nights) : shownTheme(theme, minute, night, scene, nights)
  }
  const css = (theme: Theme) => {
    const { scheme, tokens } = deriveTheme(withPaletteAccent(theme, palette))
    return block(tokens, scheme) + finishCss(gloss ? 'gloss' : theme.finish, scheme, theme.finish === 'gloss')
  }
  // The document's theme (Theme follows the document) is shown as it is: it decides light or dark itself.
  if (fixed) return `${css(fixed)}
`
  if (themeId === CLASSIC || !savedTheme(themeId, saved)) {
    return `${css(pick(CLASSIC_DARK))}
@media (prefers-color-scheme: light){${css(pick(CLASSIC_LIGHT))}}
`
  }
  return `${css(pick(themeId))}
`
}

/**
 * The panel colour on screen, as themeCss shows it (Classic: its dark or light version by Mode). Block text takes it
 * where it reads.
 */
export function shownPanel({ themeId, saved, palette, draft, minute = NOON, scene, nights, mode = 'light', windowsDark = false, fixed }: { themeId: string; saved: Theme[]; palette: string; draft?: Theme | null; minute?: number; scene?: ZenScene; nights?: ZenNights; mode?: ThemeMode; windowsDark?: boolean; fixed?: Theme | null }): string {
  const night = wantsNight(mode, windowsDark)
  const classic = themeId === CLASSIC || !savedTheme(themeId, saved)
  const id = classic ? (night ? CLASSIC_DARK : CLASSIC_LIGHT) : themeId
  const theme = draft && draft.id === id ? draft : savedTheme(id, saved)!
  const shown = fixed ?? (classic ? themeAt(theme, minute, scene, nights) : shownTheme(theme, minute, night, scene, nights))
  return deriveTheme(withPaletteAccent(shown, palette)).tokens['--surface']
}

/** Background of the window before the page paints. `dark`: Windows (or Classic's Mode) is dark. */
export function windowBackground(themeId: string, saved: Theme[], dark: boolean, minute = NOON, mode: ThemeMode = 'light'): string {
  const theme = themeFor(themeId, saved, dark ? 'dark' : 'light')
  if (themeId === CLASSIC || !savedTheme(themeId, saved)) return themeAt(theme, minute).bg
  return shownTheme(theme, minute, wantsNight(mode, dark)).bg
}

/** Reads themes.json: anything that isn't a valid theme is left out. */
export const cleanThemes = (value: unknown): Theme[] => (Array.isArray(value) ? value.filter(isTheme) : [])

export const cleanThemeMode = (value: unknown): ThemeMode => (THEME_MODES.includes(value as ThemeMode) ? (value as ThemeMode) : 'system')


// ---- Following the time of day (PLAN 4.6) ----

/**
 * Minutes of the scenes' reference day (`shared/sun.ts`: the real time goes through the sun clock first).
 * Without a clock (tests, defaults) a theme shows its full day colours.
 */
export const NOON = 720
/** How far the day colours dim toward the night ones at most, and how much a fresh night lifts toward the day. */
export const DIM = 0.22
export const LIFT = 0.08
/** Day themes: how much of the scene's sky goes into the background and the panels. */
export const SCENE_TINT = { bg: 0.12, panel: 0.04 }
/** The background stays at least this far (contrast) from the colours at the edges of the zen scene. */
export const APART = 1.2

/**
 * How dark it is, from 0 (full day) to 1 (deep night), on the reference day: dimming from 16:00, switching to
 * the night version at SWITCH (20:15, just after sunset at 20:00), deepest from 21:45 to 04:30, and back the
 * same way around sunrise (switching to day at 06:00).
 */
export const SWITCH = 0.5
/** How much of the night's accent goes into the colours the day dims toward, so dusk keeps its colour instead of greying. */
export const DUSK_TINT = 0.5
const DARKNESS: [number, number][] = [[270, 1], [330, 0.65], [390, 0.35], [480, 0], [960, 0], [1185, 0.35], [1245, 0.65], [1305, 1]]

/** Straight lines between the points [minute, value]; the day wraps at midnight. */
function ramp(points: [number, number][], minute: number): number {
  const m = ((minute % 1440) + 1440) % 1440
  for (let i = 0; i < points.length; i++) {
    const [a, va] = points[i]
    const [b0, vb] = points[(i + 1) % points.length]
    const b = b0 <= a ? b0 + 1440 : b0
    const x = m < a ? m + 1440 : m
    if (x >= a && x <= b) return va + ((vb - va) * (x - a)) / (b - a)
  }
  return 0
}

export const darkness = (minute: number): number => ramp(DARKNESS, minute)

/** Past the switch: a day theme shows its night version (the app crossfades to it in a moment, see App.tsx). */
export const nightSide = (minute: number): boolean => darkness(minute) >= SWITCH

/** The night colours: the theme's own, its built-in's, or derived (near-black tinted with the accent). */
/** The night colours only (a theme file from an older version may carry more under `night`). */
function nightColors(theme: Theme): NightColors {
  const { bg, panel, text, accent } = nightOf(theme)
  return { bg, panel, text, accent }
}

export function nightOf(theme: Theme): NightColors {
  const preset = PRESET_THEMES.find((t) => t.id === theme.id)
  return theme.night ?? preset?.night ?? { bg: mix('#121216', theme.accent, 0.06), panel: mix('#1b1b20', theme.accent, 0.08), text: '#ececee', accent: theme.accent }
}

/** The colours at the edges of a zen scene: what the app's background meets. */
export function sceneEdges(scene: ZenScene, minute: number, nights?: ZenNights): string[] {
  const c = zenColors(scene, minute, nights).scene as Record<string, string>
  const keys = { koi: ['water', 'deep', 'shade'], forest: ['skyTop', 'skyLow', 'bank', 'pine'], mountain: ['skyTop', 'skyLow', 'near', 'pine', 'shrub'] }[scene]
  return keys.map((k) => c[k])
}

/**
 * How far apart the background can be asked to stay: APART, or as far as black (dark themes) or white (light
 * themes) gets from the closest edge, when even that isn't enough (a night sky is nearly black).
 */
export function apartTarget(edges: string[], dark: boolean, target = APART): number {
  const end = dark ? BLACK : WHITE
  return Math.min(target, Math.min(...edges.map((e) => contrast(end, e))) * 0.99)
}

/**
 * Moves `color` away from the zen scene's edges, as little as needed: darker for a dark theme, lighter for a
 * light one. Always the same way, so it moves smoothly as the scene changes through the day.
 */
export function keepApart(color: string, edges: string[], target = APART): string {
  const worst = (c: string) => Math.min(...edges.map((e) => contrast(c, e)))
  const dark = isDark(color)
  const goal = apartTarget(edges, dark, target)
  if (worst(color) >= goal) return color
  for (let step = 1; step <= 200; step++) {
    const next = mix(color, dark ? BLACK : WHITE, step / 200)
    if (worst(next) >= goal) return next
  }
  return dark ? BLACK : WHITE
}

const EXACT = ['surface2', 'border', 'text2', 'muted', 'accentInk', 'accentText', 'danger'] as const

/**
 * A theme as it looks at `minute` (reference day). One that doesn't follow the day is unchanged. One that does
 * dims toward its night colours in the evening, switches to its night version just after sunset and back around
 * sunrise, takes in its own scene's sky, and keeps its background apart from the zen scene in use (`scene`,
 * else its own, else Forest).
 */
export function themeAt(theme: Theme, minute: number, scene?: ZenScene, nights?: ZenNights): Theme {
  if (!theme.followDay) return theme
  const night = nightOf(theme)
  const d = darkness(minute)
  const edges = sceneEdges(scene ?? theme.scene ?? 'forest', minute, nights)
  const sky = theme.scene ? zenColors(theme.scene, minute, nights).sky : null
  // The scene's sky in, then the background apart from the scene.
  const dress = (t: Theme): Theme => {
    let shown = t
    if (sky) {
      shown = { ...t, bg: mix(t.bg, sky, SCENE_TINT.bg), panel: mix(t.panel, sky, SCENE_TINT.panel) }
      if (shown.surface2) shown.surface2 = mix(shown.surface2, sky, SCENE_TINT.panel)
      if (shown.border) shown.border = mix(shown.border, sky, SCENE_TINT.panel)
    }
    return { ...shown, bg: keepApart(shown.bg, edges) }
  }

  const nightTheme: Theme = { ...theme, ...nightColors(theme), followPalette: false }
  for (const key of EXACT) delete nightTheme[key]
  const dayTokens = deriveTheme(theme).tokens
  const nightTokens = deriveTheme(nightTheme).tokens
  // The day dims toward its night colours with some of the night accent in them, so it stays coloured, not grey.
  const dusk = (c: string): string => mix(c, night.accent, DUSK_TINT)
  const dimmed = (k: number): Theme => dress({ ...theme, bg: mix(theme.bg, dusk(night.bg), k), panel: mix(theme.panel, dusk(night.panel), k), surface2: mix(dayTokens['--surface-2'], dusk(nightTokens['--surface-2']), k), border: mix(dayTokens['--border'], dusk(nightTokens['--border']), k) })
  const lifted = (lift: number): Theme => {
    const t: Theme = { ...nightTheme, bg: mix(night.bg, theme.bg, lift), panel: mix(night.panel, theme.panel, lift) }
    const tokens = deriveTheme(t).tokens
    return dress({ ...t, surface2: tokens['--surface-2'], border: tokens['--border'] })
  }

  // No mid tones: the dimmed day until the switch, then the night version (lifted a little while it's fresh).
  if (d < SWITCH) return dimmed((d / SWITCH) * DIM)
  return lifted(((1 - d) / (1 - SWITCH)) * LIFT)
}

// ---- Theme files (PLAN 4.6) ----

export const THEME_FILE_KIND = 'bandicroc-theme'

/** A theme as a file, to carry it to another PC. */
export interface ThemeFile {
  kind: typeof THEME_FILE_KIND
  version: 1
  theme: Theme
}

export const makeThemeFile = (theme: Theme): ThemeFile => ({ kind: THEME_FILE_KIND, version: 1, theme })

/** Reads a theme file; null when it isn't one. */
export function readThemeFile(text: string): Theme | null {
  try {
    const data = JSON.parse(text) as Partial<ThemeFile>
    return data && data.kind === THEME_FILE_KIND && data.version === 1 && isTheme(data.theme) ? data.theme : null
  } catch {
    return null
  }
}

/** An imported theme becomes one of the user's own, with a new id and a name not taken yet. */
export function importedTheme(theme: Theme, saved: Theme[], id: string): Theme {
  const taken = new Set(themeCards(saved).map((c) => c.name.toLowerCase()))
  const base = theme.name.trim() || 'Imported theme'
  let name = base
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} ${n}`
  return { ...theme, id, name }
}
