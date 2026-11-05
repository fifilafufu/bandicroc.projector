import { paletteAccent } from '../../shared/colors'

/** Sets the accent of a palette. tokens.css picks the light or dark one, so it follows Windows by itself. */
export function applyAccent(palette: string): void {
  const { dark, light } = paletteAccent(palette)
  const root = document.documentElement.style
  root.setProperty('--accent-on-dark', dark.accent)
  root.setProperty('--accent-ink-on-dark', dark.ink)
  root.setProperty('--accent-on-light', light.accent)
  root.setProperty('--accent-ink-on-light', light.ink)
}
