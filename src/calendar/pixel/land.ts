import { fractal, hash, noise2, type Rgb } from '../../../shared/pixel'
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
  /** Patches of other colours on the slope: [colour, how much of the slope] from rarest to most. */
  patches?: [Rgb, number][]
  /** Specks of a darker colour, as single trees. */
  specks?: Rgb
  /** How much higher the ridge rises at the left edge of the scene, less and less towards the right. */
  tilt?: number
}

/** The height of a ridge line at one place, in scene units. */
export function ridgeTop(ridge: Ridge, x: number): number {
  let top = ridge.base - ridge.rise * (fractal(x / ridge.span, ridge.seed) - 0.5) * 2.4
  if (ridge.tilt) top -= ridge.tilt * Math.max(0, 1 - x / 1200) ** 1.5
  if (ridge.treetops) {
    const cell = Math.floor(x / 6)
    const f = (x / 6) % 1
    top -= ridge.treetops * (1 - Math.abs(f * 2 - 1)) * (0.4 + 0.6 * hash(cell, 0, ridge.seed))
  }
  return top
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * One ridge from its line down to the bottom of the card, painted in broad masses: a softly lit crest, slopes that
 * face the light a little lighter and the others a little darker (towards `specks`), a slow drift towards the
 * `patches` colour, and haze that thickens smoothly into the valley below. No single trees or specks.
 */
export function drawRidge(r: Raster, view: View, ridge: Ridge, color: Rgb, haze: Rgb, edge: Rgb): void {
  const depth = 90
  const drift = ridge.patches?.[ridge.patches.length - 1]?.[0]
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const line = ridgeTop(ridge, X)
    const top = Math.round(py(view, line))
    // Rising to the right, the slope faces the light from the left.
    const facing = Math.max(-1, Math.min(1, (ridgeTop(ridge, X - 50) - ridgeTop(ridge, X + 50)) / 70))
    let column = facing > 0 ? mix(color, edge, facing * 0.22) : ridge.specks ? mix(color, ridge.specks, -facing * 0.3) : color
    for (let y = Math.max(0, top); y < r.h; y++) {
      const Y = unitY(view, y + 0.5)
      const below = Y - line
      let c = column
      if (drift) c = mix(c, drift, smoothstep(0.35, 0.75, noise2(X / 260, Y / 110, ridge.seed + 5)) * 0.45)
      c = mix(c, edge, 0.3 * Math.exp(-below / 10))
      c = mix(c, haze, Math.min(1, (below / depth) * ridge.fog) * 0.6)
      r.set(x, y, c)
    }
    column = color
  }
}

/** Low bushes along the bottom as one soft mass, lit along the top and darkening downwards. */
export function drawBushes(r: Raster, view: View, top: number, color: Rgb, dark: Rgb, seed: number): void {
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const line = Math.round(py(view, top - 26 * fractal(X / 60, seed, 2)))
    for (let y = Math.max(0, line); y < r.h; y++) r.set(x, y, mix(color, dark, Math.min(1, (y - line) / Math.max(3, 30 * view.s))))
  }
}
