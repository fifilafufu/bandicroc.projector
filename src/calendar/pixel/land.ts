import { dabs, fractal, hash, toneOf, type Rgb } from '../../../shared/pixel'
import { mix, py, unitX, unitY, type Raster, type View } from './raster'

export interface Ridge {
  /** Height of the ridge line, in scene units, before the noise. */
  base: number
  /** How far the ridge line rises above `base` and dips below it. */
  rise: number
  /** How wide one hill is, in scene units. */
  span: number
  seed: number
  /** How much the valley under the ridge fills with haze, from 0 up to 1. */
  fog: number
  /** Tree tops along the line, this tall in scene units. */
  treetops?: number
  /** How much higher the ridge rises at the left edge of the scene, less and less towards the right. */
  tilt?: number
  /** How far to the right the tilt reaches, in scene units (all the way across when left out). */
  tiltSpan?: number
}

/** The height of a ridge line at one place, in scene units. */
export function ridgeTop(ridge: Ridge, x: number): number {
  let top = ridge.base - ridge.rise * (fractal(x / ridge.span, ridge.seed) - 0.5) * 2.4
  if (ridge.tilt) top -= ridge.tilt * Math.max(0, 1 - x / (ridge.tiltSpan ?? 1200)) ** 1.5
  if (ridge.treetops) {
    const cell = Math.floor(x / 6)
    const f = (x / 6) % 1
    top -= ridge.treetops * (1 - Math.abs(f * 2 - 1)) * (0.4 + 0.6 * hash(cell, 0, ridge.seed))
  }
  return top
}

/** Low bushes along the bottom in four tones, lit along their tops and darker below, laid in clusters. */
export function paintBushes(r: Raster, view: View, top: number, tones: Rgb[], seed: number): void {
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const line = top - 26 * fractal(X / 45, seed, 3)
    for (let y = Math.max(0, Math.round(py(view, line))); y < r.h; y++) {
      const below = unitY(view, y + 0.5) - line
      r.set(x, y, tones[toneOf(0.85 - below / 30, dabs(X / 18, below / 7, seed), 0.3, tones.length)])
    }
  }
}

/**
 * A ridge painted in clusters, like dabs of paint: four `tones` from dark to lit, placed by the light (a lit crest,
 * slopes facing the light from the left lighter, deeper down darker) and nudged by brush dabs `cell` scene units big,
 * so the tones meet in angular clusters instead of specks or smooth gradients. Haze settles into the valley in two steps.
 */
export function paintRidge(r: Raster, view: View, ridge: Ridge, tones: Rgb[], haze: Rgb, cell: [number, number]): void {
  const [sx, sy] = cell
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const line = ridgeTop(ridge, X)
    const top = Math.round(py(view, line))
    const facing = Math.max(-1, Math.min(1, (ridgeTop(ridge, X - 50) - ridgeTop(ridge, X + 50)) / 70))
    for (let y = Math.max(0, top); y < r.h; y++) {
      const Y = unitY(view, y + 0.5)
      const below = Y - line
      // The light decides the tone; the dabs only break up the edges between tones into clusters.
      const light = 0.45 + facing * 0.3 + 0.35 * Math.exp(-below / 16) - Math.min(0.3, below / 350)
      const dab = 0.7 * dabs(X / sx, Y / sy, ridge.seed) + 0.3 * dabs(X / (sx * 0.5), Y / (sy * 0.5), ridge.seed + 7)
      let c = tones[toneOf(light, dab, 0.3, tones.length)]
      const fog = toneOf(Math.min(1, (below / 90) * ridge.fog), dabs(X / sx, Y / sy, ridge.seed + 3), 0.5, 3)
      if (fog > 0) c = mix(c, haze, fog * 0.22)
      r.set(x, y, c)
    }
  }
}
