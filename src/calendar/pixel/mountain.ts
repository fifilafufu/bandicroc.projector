import type { MountainColors } from '../../../shared/zen'
import { skyBody } from '../../../shared/zen'
import { drawBushes, drawRidge, type Ridge } from './land'
import { mix, paletteOf, px, py, Raster, type View } from './raster'
import { drawSky, drawSpruce, streakyClouds, windLean } from './sky'
import type { PixelScene } from './scene'

const HORIZON = 560

const RIDGES: { key: 'far' | 'far2' | 'mid' | 'near'; ridge: Ridge; forest?: boolean }[] = [
  { key: 'far', ridge: { base: 540, rise: 34, span: 420, seed: 11, fog: 0.3 } },
  { key: 'far2', ridge: { base: 585, rise: 46, span: 260, seed: 23, fog: 0.55 } },
  { key: 'mid', ridge: { base: 640, rise: 62, span: 190, seed: 37, fog: 0.6, treetops: 3 }, forest: true },
  { key: 'near', ridge: { base: 712, rise: 66, span: 150, seed: 51, fog: 0.35, treetops: 7 }, forest: true }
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
    draw(r, view, colors, minute, t) {
      const c = paletteOf(colors as MountainColors)
      const key = `${view.w}x${view.h}@${minute}`
      if (!land || landKey !== key) {
        land = new Raster(view.w, view.h)
        landKey = key
        drawLand(land, view, c, minute)
      }
      drawSky(r, view, c, HORIZON, minute, t, clouds)
      r.over(land)
      // The spruces are drawn every frame, so they can sway.
      const sunX = skyBody(minute).x * 1200
      for (const [x, height] of SPRUCES) {
        const lean = windLean(t, x) * Math.max(1, height * view.s * 0.045)
        drawSpruce(r, Math.round(px(view, x)), Math.round(py(view, 812)), height * view.s, height * 0.17 * view.s + 1, c.pine, c.pineRim, sunX < x, x, lean)
      }
    }
  }
}

function drawLand(layer: Raster, view: View, c: ReturnType<typeof paletteOf<keyof MountainColors>>, minute: number): void {
  for (const { key, ridge, forest } of RIDGES) {
    drawRidge(
      layer,
      view,
      forest ? { ...ridge, patches: [[c.forestB, 0.16], [mix(c[key], c.forestA, 0.5), 0.3]], specks: c.forestA } : ridge,
      c[key],
      c.haze,
      c.glow
    )
  }
  drawBushes(layer, view, 790, c.shrub, c.pine, 9)
}
