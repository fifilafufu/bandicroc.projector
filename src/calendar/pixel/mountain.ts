import type { MountainColors } from '../../../shared/zen'
import { lightX } from '../../../shared/zen'
import { paintBushes, paintRidge, type Ridge } from './land'
import { mix, paletteOf, px, py, Raster, sceneSpan, SCENE_WIDTH, type View } from './raster'
import { drawSky, drawSpruce, streakyClouds, windLean } from './sky'
import type { PixelScene } from './scene'

const HORIZON = 560

const RIDGES: { key: 'far' | 'far2' | 'mid' | 'near'; ridge: Ridge; forest?: boolean }[] = [
  { key: 'far', ridge: { base: 540, rise: 34, span: 420, seed: 11, fog: 0.3 } },
  { key: 'far2', ridge: { base: 585, rise: 46, span: 260, seed: 23, fog: 0.55 } },
  { key: 'mid', ridge: { base: 640, rise: 62, span: 190, seed: 37, fog: 0.6 }, forest: true },
  { key: 'near', ridge: { base: 712, rise: 66, span: 150, seed: 51, fog: 0.35 }, forest: true }
]

/** Spruces in front: where, how tall and how wide, in scene units. Mostly at the sides, so the middle stays open. */
const SPRUCES: [number, number][] = [
  [58, 250], [140, 330], [214, 210], [276, 150], [560, 160], [618, 215], [676, 140],
  [925, 230], [1000, 300], [1070, 240], [1140, 310], [1196, 250]
]

/** Layered ridges fading into haze, bands of cloud, and dark spruces in front: a mountain evening. */
export function mountainScene(): PixelScene {
  const clouds = streakyClouds(4)
  let land: Raster | null = null
  let landKey = ''
  return {
    draw(r, view, colors, minute, t, _dt, _clock, sky) {
      const c = paletteOf(colors as MountainColors)
      const key = `${view.w}x${view.h}@${minute}`
      if (!land || landKey !== key) {
        land = new Raster(view.w, view.h)
        landKey = key
        drawLand(land, view, c)
      }
      drawSky(r, view, c, HORIZON, minute, t, clouds, sky)
      r.over(land)
      // The spruces are drawn every frame, so they can sway.
      const span = sceneSpan(view)
      const sunX = lightX(sky) * span
      // On a wide card the groups keep their places: left at the left, middle in the middle, right at the right.
      const extra = span - SCENE_WIDTH
      for (const [at, height] of SPRUCES) {
        const x = at + (at > 800 ? extra : at > 400 ? extra / 2 : 0)
        const lean = windLean(t, x) * Math.max(1, height * view.s * 0.045)
        drawSpruce(r, Math.round(px(view, x)), Math.round(py(view, 812)), height * view.s, height * 0.17 * view.s + 1, c.pine, c.pineRim, sunX < x, x, lean)
      }
    }
  }
}

/** The ridges in four tones each, by the light: far ones from haze to a golden lit crest, near ones from deep green to yellow-green light. */
function drawLand(layer: Raster, view: View, c: ReturnType<typeof paletteOf<keyof MountainColors>>): void {
  for (const { key, ridge, forest } of RIDGES) {
    const b = c[key]
    const tones = forest ? [mix(b, c.forestA, 0.5), b, mix(b, c.forestB, 0.35), mix(b, c.forestB, 0.65)] : [mix(b, c.forestA, 0.2), b, mix(b, c.haze, 0.3), mix(b, c.glow, 0.4)]
    paintRidge(layer, view, ridge, tones, c.haze, forest ? [50, 24] : [80, 34])
  }
  paintBushes(layer, view, 790, [c.pine, mix(c.shrub, c.pine, 0.5), c.shrub, mix(c.shrub, c.forestB, 0.35)], 9)
}
