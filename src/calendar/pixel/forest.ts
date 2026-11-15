import { bayer, dabs, hash, toneOf } from '../../../shared/pixel'
import type { ForestColors } from '../../../shared/zen'
import { lightX, sunShown, type SkyBodies } from '../../../shared/zen'
import { paintRidge, type Ridge } from './land'
import { mix, paletteOf, px, py, Raster, repeats, sceneSpan, unitX, unitY, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky, drawSpruce, puffyClouds, windLean } from './sky'

const HORIZON = 640
const SHORE = 684

const FAR: Ridge = { base: 548, rise: 40, span: 300, seed: 3, fog: 0.25 }
const MID: Ridge = { base: 622, rise: 34, span: 210, seed: 8, fog: 0.4 }

/** Spruces on the near bank: where they stand, and how big, in scene units. */
const SPRUCES: [number, number, number][] = [
  [20, 812, 1.6], [50, 752, 1.3], [104, 736, 1], [162, 760, 1.5], [232, 760, 1.05], [292, 786, 1.2], [350, 800, 0.8]
]

/** Lines of light on the water: x, y and length in scene units. */
const RIPPLES: [number, number, number][] = [
  [420, 716, 90], [610, 734, 130], [820, 712, 70], [980, 744, 110], [520, 762, 80], [740, 780, 140], [1080, 772, 90], [900, 790, 70], [660, 700, 60]
]

/** The near bank: low on the left, curving down into the water. */
function bankTop(x: number): number {
  const t = x / 640
  return 714 - 12 * Math.sin(Math.PI * Math.min(t, 1) * 0.7) + 96 * t * t
}

/** A quiet lake under hills: the water mirrors the sky and the hills, and shimmers. */
export function forestScene(): PixelScene {
  const clouds = puffyClouds(2)
  let hills: Raster | null = null
  let bank: Raster | null = null
  let key = ''
  return {
    draw(r, view, colors, minute, t, _dt, _clock, sky) {
      const c = paletteOf(colors as ForestColors)
      const now = `${view.w}x${view.h}@${minute}`
      if (!hills || !bank || key !== now) {
        hills = new Raster(view.w, view.h)
        bank = new Raster(view.w, view.h)
        key = now
        paintRidge(hills, view, FAR, [mix(c.far, c.mid, 0.4), c.far, mix(c.far, c.glow, 0.15), mix(c.far, c.glow, 0.3)], c.skyLow, [80, 34])
        paintRidge(hills, view, MID, [c.forestA, mix(c.mid, c.forestA, 0.45), c.mid, mix(c.mid, c.forestB, 0.35)], c.skyLow, [56, 26])
        drawBank(bank, view, c)
      }
      drawSky(r, view, c, HORIZON, minute, t, clouds, sky)
      r.over(hills)
      drawWater(r, view, c, minute, t, sky)
      r.over(bank)
      // The spruces are drawn every frame, so they can sway.
      const sunX = lightX(sky) * sceneSpan(view)
      for (const [x, base, scale] of SPRUCES) {
        const lean = windLean(t, x) * Math.max(1, 100 * scale * view.s * 0.045)
        drawSpruce(r, Math.round(px(view, x)), Math.round(py(view, base)), 100 * scale * view.s, 13 * scale * view.s + 1, c.pine, c.pineRim, sunX < x, x, lean)
      }
    }
  }
}

/** The near bank in four greens laid in clusters: lit along its top edge, deepening towards the front. */
function drawBank(layer: Raster, view: View, c: ReturnType<typeof paletteOf<keyof ForestColors>>): void {
  const tones = [mix(c.forestA, c.pine, 0.35), c.forestA, c.bank, mix(c.bank, c.forestB, 0.4)]
  for (let x = 0; x < layer.w; x++) {
    const X = unitX(view, x + 0.5)
    if (X > 640) break
    const line = bankTop(X)
    for (let y = Math.max(0, Math.round(py(view, line))); y < layer.h; y++) {
      const below = unitY(view, y + 0.5) - line
      layer.set(x, y, tones[toneOf(0.8 - below / 110, dabs(X / 40, below / 12, 4), 0.3, 4)])
    }
  }
}

/** The lake mirrors what's above it, a little darker and wavering, with lines of light that come and go, and a glitter under the sun and moon. */
function drawWater(r: Raster, view: View, c: ReturnType<typeof paletteOf<keyof ForestColors>>, minute: number, t: number, sky: SkyBodies): void {
  const top = Math.round(py(view, SHORE))
  for (let y = Math.max(0, top); y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const below = (Y - SHORE) / 116
    const mirrored = Math.round(py(view, SHORE - (Y - SHORE) * 1.3))
    const wobble = (y - top) % 2 === 0 ? Math.round(Math.sin(y * 0.7 + t * 1.3)) : 0
    const tint = 0.3 + below * 0.25
    for (let x = 0; x < r.w; x++) r.set(x, y, mix(r.get(x + wobble, mirrored), c.water, tint))
    if (y === top) for (let x = 0; x < r.w; x++) r.blend(x, y, c.light, 0.15)
  }
  RIPPLES.flatMap(([x, y, length]) => repeats(view).map((dx): [number, number, number] => [x + dx, y, length])).forEach(([x, y, length], i) => {
    const phase = Math.sin((t / 9 + i * 0.19) * Math.PI * 2)
    const amount = 0.2 + 0.3 * (phase + 1)
    const shift = phase * 10
    const row = Math.round(py(view, y))
    const from = Math.round(px(view, x + shift))
    const to = Math.round(px(view, x + shift + length))
    for (let i2 = from; i2 < to; i2++) r.blend(i2, row, c.light, amount * 0.45)
  })
  // A path of glitter under the sun, and a fainter one under the moon, as bright as it is full and the sky is dark.
  const paths = [
    ...(sky.sun ? [{ x: sky.sun.x, chance: 0.18, amount: 0.75 }] : []),
    ...(sky.moon ? [{ x: sky.moon.x, chance: 0.08 * sky.moon.lit * (1 - sunShown(minute)) * (1 - sky.moon.low), amount: 0.5 }] : [])
  ]
  const spread = 34 * view.s + 2
  const step = Math.floor(t * 3)
  for (const path of paths) {
    const sunX = px(view, path.x * sceneSpan(view))
    for (let y = Math.max(0, top + 1); y < r.h; y++) {
      for (let x = Math.floor(sunX - spread); x <= sunX + spread; x++) {
        const near = 1 - Math.abs(x + 0.5 - sunX) / spread
        if (hash(x, y, step) > 1 - near * path.chance && bayer(x, y) < 0.9) r.blend(x, y, c.light, path.amount)
      }
    }
  }
}
