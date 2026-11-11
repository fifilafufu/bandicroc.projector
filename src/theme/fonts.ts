import { fontStack } from '../../shared/fonts'

/** Sets the interface and heading fonts. The font files are in fonts.css, linked in index.html. */
export function applyFonts(body: unknown, heading: unknown): void {
  const root = document.documentElement.style
  root.setProperty('--font-body', fontStack(body))
  root.setProperty('--font-heading', fontStack(heading ?? body))
}
