/** The fonts the app can use (PLAN 4.4). All but System are bundled (src/theme/fonts.css), so they work offline. */
export const FONTS = {
  System: "system-ui, 'Segoe UI', Roboto, sans-serif",
  Inter: "'Inter', system-ui, 'Segoe UI', sans-serif",
  Nunito: "'Nunito', system-ui, 'Segoe UI', sans-serif",
  'Atkinson Hyperlegible': "'Atkinson Hyperlegible', system-ui, 'Segoe UI', sans-serif",
  Lora: "'Lora', Georgia, serif",
  'Playfair Display': "'Playfair Display', Georgia, serif"
} as const

export type FontName = keyof typeof FONTS

export const FONT_NAMES = Object.keys(FONTS) as FontName[]

export const isFontName = (value: unknown): value is FontName => typeof value === 'string' && Object.hasOwn(FONTS, value)

/** The CSS font-family of a font; anything unknown (an old or hand-edited settings file) is System. */
export const fontStack = (name: unknown): string => (isFontName(name) ? FONTS[name] : FONTS.System)
