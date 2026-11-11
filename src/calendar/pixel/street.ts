import { noise2 } from '../../../shared/pixel'
import type { TownColors } from '../../../shared/zen'
import { lampsOn, sunShown } from '../../../shared/zen'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky } from './sky'
import { brickAt, cobbleAt, fallingLeaves, fillPoly, glow, LAMP, lit, MATERIAL, patchy, poly, tileAt } from './town'

const HORIZON = 700
const FAR = 690
/** The street is drawn this much higher, in scene units, so plenty of cobblestones show below it. */
const LIFT = 120
/** The same view, moved up by LIFT. */
const lifted = (view: View): View => ({ ...view, h: view.h - Math.round(LIFT * view.s) })
const rect = (view: View, x0: number, y0: number, x1: number, y1: number) => poly(view, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])

/** The face of the sunlit building on the right, which runs away from us: its top and its foot at each x. */
const rightTop = (x: number) => 330 - (x - 600) * 0.63
const rightFoot = (x: number) => 760 + (x - 600) * 0.17

/** Arched windows along the right building: from x, to x, and from/to as parts of the wall's height. */
const RIGHT_WINDOWS: [number, number, number, number][] = [
  [622, 640, 0.3, 0.52], [664, 686, 0.28, 0.52], [714, 742, 0.26, 0.52], [778, 812, 0.24, 0.52], [860, 900, 0.22, 0.52],
  [626, 642, 0.74, 0.92], [668, 690, 0.74, 0.92], [720, 750, 0.73, 0.94], [790, 824, 0.72, 0.95]
]

/** An old cobbled lane between brick buildings: red ivy on the left, the warm sun on the right, a lamp between them. */
export function streetScene(): PixelScene {
  let land: Raster | null = null
  let key = ''
  return {
    draw(r, real, colors, minute, t) {
      const view = lifted(real)
      const c = paletteOf(colors as TownColors)
      const now = `${real.w}x${real.h}@${minute}`
      if (!land || key !== now) {
        land = new Raster(real.w, real.h)
        key = now
        drawLand(land, view, real, c, minute)
      }
      drawSky(r, real, c, HORIZON - LIFT, minute, t, [])
      r.over(land)
      const lamps = lampsOn(minute)
      glow(r, px(view, 562), py(view, 470), 110 * view.s, LAMP, lamps)
      glow(r, px(view, 560), py(view, 790), 260 * view.s, LAMP, lamps * 0.7, 0.3)
      fallingLeaves(r, view, t, 6, 60, 480, 330, 920, MATERIAL.ivy.map((m) => lit(m, mix(c.shade, c.sun, 0.5))), 21)
    }
  }
}

function drawLand(r: Raster, view: View, real: View, c: Palette<keyof TownColors>, minute: number): void {
  const shine = sunShown(minute)
  const sunlit = mix(c.shade, c.sun, shine)
  const soft = mix(c.shade, c.sun, 0.4 * shine)
  const shade = mix(c.shade, c.sun, 0.15 * shine)
  const lamps = lampsOn(minute)

  // Cobblestones everywhere below the buildings, with fallen red leaves near the ivy.
  fillPoly(r, rect(view, 0, FAR - 4, 1200, 800 + LIFT + 10), (x, y) => {
    const X = unitX(view, x)
    const Y = unitY(view, y)
    if (X < 480 && noise2(X / 30, Y / 10, 4) > 0.8 && noise2(X / 6, Y / 4, 5) > 0.45) return lit(patchy(MATERIAL.ivy, X, Y, 4, 2), shade)
    // Stones get bigger towards the bottom of the card, which sits LIFT below the street's own bottom.
    return cobbleAt(real, x, y, FAR - LIFT, shade)
  })
  // A manhole cover.
  for (let y = Math.floor(py(view, 836)); y <= py(view, 880); y++) {
    for (let x = Math.floor(px(view, 690)); x <= px(view, 820); x++) {
      const d = Math.hypot((unitX(view, x + 0.5) - 755) / 64, (unitY(view, y + 0.5) - 858) / 22)
      if (d < 1) r.set(x, y, lit(d > 0.8 ? MATERIAL.rust[2] : (x + y) % 2 === 0 ? MATERIAL.iron : MATERIAL.stoneGap, shade, 1.2))
    }
  }

  // At the end of the lane: a low brick wall in the shade.
  fillPoly(r, rect(view, 470, 560, 620, FAR + 2), (x, y) => brickAt(x, y, shade, 8))

  // The sunlit building on the right, with a battlemented gable rising from it.
  fillPoly(r, poly(view, [[600, rightTop(600)], [1200, rightTop(1200)], [1200, rightFoot(1200)], [600, rightFoot(600)]]), (x, y) => brickAt(x, y, sunlit, 5))
  for (let k = 0; k < 4; k++) {
    const x = 604 + k * 16
    fillPoly(r, poly(view, [[x, rightTop(x) - 26], [x + 9, rightTop(x + 9) - 26], [x + 9, rightTop(x + 9) + 2], [x, rightTop(x) + 2]]), (px2, py2) => brickAt(px2, py2, sunlit, 6))
  }
  for (const [x0, x1, v0, v1] of RIGHT_WINDOWS) {
    const at = (x: number, v: number): [number, number] => [x, rightTop(x) + (rightFoot(x) - rightTop(x)) * v]
    const door = v0 > 0.7
    const points: [number, number][] = [at(x0, v1), at(x0, v0 + 0.03), at((x0 + x1) / 2, v0), at(x1, v0 + 0.03), at(x1, v1)]
    // A deep, darker reveal around the opening, then the glass or the door.
    fillPoly(r, poly(view, points), lit(MATERIAL.brickDark, mix(shade, sunlit, 0.3)))
    const inner = points.map(([x, y], i): [number, number] => [x + (i < 2 ? 3 : i > 2 ? -2 : 0), y + (i === 0 || i === 4 ? 0 : 4)])
    const lightOn = !door && (x0 === 664 || x0 === 778)
    fillPoly(r, poly(view, inner), door ? lit(MATERIAL.woodDark, shade, 1.2) : mix(lit(MATERIAL.glass, shade), LAMP, lightOn ? lamps * 0.8 : 0))
  }
  // The street sign.
  fillPoly(r, poly(view, [[770, 590], [826, 576], [826, 594], [770, 606]]), lit(MATERIAL.glass, shade, 0.9))
  for (let x = 776; x < 820; x += 6) r.set(Math.round(px(view, x)), Math.round(py(view, 596 - (x - 770) * 0.25)), lit(MATERIAL.white, shade, 1))

  // The building on the left, facing us at an angle: red tile roof, brick wall with small windows, red ivy over it.
  fillPoly(r, poly(view, [[0, 150], [430, 236], [500, 300], [0, 300]]), (x, y) => tileAt(x, y, soft))
  fillPoly(r, poly(view, [[0, 296], [500, 296], [500, 306], [0, 306]]), lit(MATERIAL.iron, shade, 1.5))
  fillPoly(r, rect(view, 452, 220, 500, 300), lit(MATERIAL.plaster, soft, 0.95))
  const wall = poly(view, [[0, 306], [500, 306], [500, 776], [0, 792]])
  fillPoly(r, wall, (x, y) => {
    const X = unitX(view, x)
    const Y = unitY(view, y)
    // The ivy: clusters of red leaves over the upper left, thinning out to the right and down.
    const reach = 1 - X / 520 - Math.max(0, (Y - 560) / 300)
    if (noise2(X / 26, Y / 20, 31) + reach * 0.55 > 0.78 && noise2(X / 5, Y / 4, 32) > 0.3) return lit(patchy(MATERIAL.ivy, X, Y, 5, 33), soft, 1.1)
    // A row of darker bricks halfway up, as on the photo.
    const band = Y > 548 && Y < 560
    return brickAt(x, y, band ? mix(soft, c.shade, 0.5) : soft, 2)
  })
  for (const [x0, y0, x1, y1] of [[110, 440, 136, 486], [290, 452, 314, 496], [150, 330, 186, 368]]) fillPoly(r, rect(view, x0, y0, x1, y1), lit(MATERIAL.glass, c.shade, 0.7))
  // The arched window with bars, and a cellar window low on the left.
  fillPoly(r, poly(view, [[246, 700], [246, 650], [290, 632], [334, 650], [334, 700]]), lit(MATERIAL.brickDark, soft))
  fillPoly(r, poly(view, [[254, 696], [254, 654], [290, 640], [326, 654], [326, 696]]), (x) => (Math.round(unitX(view, x)) % 12 < 4 ? lit(MATERIAL.iron, c.shade, 1.6) : mix(lit(MATERIAL.glass, c.shade), LAMP, lamps * 0.7)))
  fillPoly(r, rect(view, 0, 720, 60, 786), lit(MATERIAL.iron, c.shade, 1.1))
  // The downpipe down the corner.
  fillPoly(r, rect(view, 458, 306, 468, 784), lit(MATERIAL.rust[2], soft, 0.8))

  // The street lamp on its bracket, reaching out over the lane.
  fillPoly(r, rect(view, 500, 466, 552, 472), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[500, 492], [530, 472], [534, 474], [504, 496]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[548, 448], [578, 448], [574, 492], [552, 492]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[552, 454], [574, 454], [571, 486], [555, 486]]), mix(lit(MATERIAL.glass, sunlit, 1.2), LAMP, lamps))
  fillPoly(r, poly(view, [[544, 448], [563, 432], [582, 448]]), lit(MATERIAL.iron, c.shade, 1.4))
}
