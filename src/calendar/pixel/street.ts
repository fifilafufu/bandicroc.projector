import { hash, noise2, type Rgb } from '../../../shared/pixel'
import type { TownColors } from '../../../shared/zen'
import { lampsOn, sunShown } from '../../../shared/zen'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky, puffyClouds } from './sky'
import { cobbleAt, fallingLeaves, fillPoly, glow, LAMP, lit, MATERIAL, patchy, poly } from './town'

/*
 * The street in two-point perspective, in scene units.
 * The lane and the wall on the right run to VP (left of the middle, at eye level), so a wide wedge of sky opens
 * above them. The building on the left faces us almost straight on: its courses run to VP2, far off to the right.
 */
const VX = 430
const VY = 560
const VP2X = 3500
/** For the right wall, which stands 1 unit to the right of the eye: x = VX + F / depth. */
const F = 900
const NEAR = F / (1200 - VX)
const FAR = 10
/** The right wall's foot and top, in units above (or below) eye level. */
const FOOT = -0.89
const TOP = 1.11
/** Brick course height and brick length on the right wall, in the same units. */
const COURSE = 0.015
const BRICK = 0.045

/** A point on the right wall: its depth and its height above eye level, as a point in the scene. */
const wall = (depth: number, height: number): [number, number] => [VX + F / depth, VY - (height * F) / depth]

/** The left building's front: courses run to VP2. A line through VP2 with height `at330` at its corner. */
const CORNER = 330
const leftLine = (at330: number) => (x: number) => VY - ((VY - at330) * (VP2X - x)) / (VP2X - CORNER)
const eave = leftLine(318)
const foot = leftLine(702)
const ridge = leftLine(186)
/** Rows and brick length of the left wall: rows are (VY - y) / (VP2X - x) * LEFT_ROWS, columns LEFT_COLS / (VP2X - x). */
const LEFT_ROWS = 287
const LEFT_COLS = 520000

/** Arched windows and doors on the right wall: depth from/to, height from/to, and whether it lights up at night. */
const RIGHT_OPENINGS: [number, number, number, number, boolean][] = [
  [1.45, 1.7, 0.2, 0.62, false], [1.95, 2.25, 0.2, 0.62, false], [2.7, 3.05, 0.22, 0.62, true], [3.9, 4.4, 0.22, 0.62, false], [5.6, 6.2, 0.24, 0.62, true], [7.8, 8.6, 0.24, 0.62, false],
  [1.5, 1.75, FOOT, -0.38, false], [2.0, 2.3, -0.78, -0.42, false], [2.8, 3.15, FOOT, -0.36, false], [4.0, 4.5, -0.76, -0.42, false], [5.8, 6.5, FOOT, -0.34, false]
]

/** An old cobbled lane between brick buildings: red ivy on the left, the warm sun on the right, a lamp between them. */
export function streetScene(): PixelScene {
  const clouds = puffyClouds(5)
  let land: Raster | null = null
  let key = ''
  let ivy: Leaf[] = []
  return {
    draw(r, view, colors, minute, t) {
      const c = paletteOf(colors as TownColors)
      const now = `${view.w}x${view.h}@${minute}`
      if (!land || key !== now) {
        land = new Raster(view.w, view.h)
        key = now
        ivy = drawLand(land, view, c, minute)
      }
      drawSky(r, view, c, VY, minute, t, clouds)
      r.over(land)
      flutter(r, ivy, t)
      const lamps = lampsOn(minute)
      glow(r, px(view, 403), py(view, 456), 110 * view.s, LAMP, lamps)
      glow(r, px(view, 420), py(view, 720), 230 * view.s, LAMP, lamps * 0.7, 0.3)
      fallingLeaves(r, view, t, 6, 20, 320, 320, 790, MATERIAL.ivy.map((m) => lit(m, mix(c.shade, c.sun, 0.5))), 21)
    }
  }
}

/** One pixel of an ivy leaf on the wall: where it is, its colour, and its colour turned over to the lighter side. */
interface Leaf {
  x: number
  y: number
  color: Rgb
  under: Rgb
}

/**
 * The ivy moving in the wind: gusts run across the wall from the left, and where one passes, the loose leaves
 * turn their lighter side up or lift a pixel. Only some leaves are loose, so the wall stays calm.
 */
function flutter(r: Raster, ivy: Leaf[], t: number): void {
  for (const leaf of ivy) {
    const loose = hash(leaf.x, leaf.y, 61)
    if (loose > 0.35) continue
    const gust = Math.sin((t / 7 - leaf.x * 0.025 + leaf.y * 0.008) * Math.PI * 2)
    if (gust < 0.35) continue
    const shiver = Math.sin(t * 5.5 + loose * 40)
    if (shiver > 0.55) r.set(leaf.x, leaf.y, leaf.under)
    else if (shiver < -0.6 && gust > 0.7) {
      // The leaf lifts: it shows a pixel higher, and the wall behind it peeks through.
      r.set(leaf.x, leaf.y - 1, leaf.color)
      r.set(leaf.x, leaf.y, mix(leaf.color, [0, 0, 0], 0.35))
    }
  }
}

/** The colour of one brick, chosen from a few close colours, now and then a dark one. */
function brickColor(row: number, col: number, light: Rgb, seed: number): Rgb {
  const pick = hash(col, row, seed)
  return lit(pick < 0.07 ? MATERIAL.brickDark : MATERIAL.brick[Math.floor(pick * 31) % 3], light)
}

/** Far away, where bricks would be smaller than pixels: an even brick colour, with the courses showing while they still can. */
function distantBrick(light: Rgb, courseLine: boolean, row: number): Rgb {
  const base = mix(MATERIAL.brick[0], MATERIAL.mortar, 0.22)
  return lit(courseLine ? mix(base, MATERIAL.mortar, 0.45) : mix(base, MATERIAL.brick[1], hash(row, 0, 4) * 0.5), light)
}

/**
 * A brick wall in perspective, pixel by pixel. `row` and `col` give where a point of the wall falls among the
 * courses and bricks (whole numbers change at the joints). A pixel is mortar where the course or the brick changes
 * from its neighbour above or to the side, so joints are always one pixel wide and follow the perspective.
 */
function perspectiveBrick(view: View, x: number, y: number, row: (X: number, Y: number) => number, col: (X: number, Y: number) => number, light: Rgb, seed: number): Rgb {
  const X = unitX(view, x + 0.5)
  const Y = unitY(view, y + 0.5)
  const step = 1 / view.s
  const r = row(X, Y)
  const course = Math.floor(r)
  const rowPixels = 1 / Math.abs(row(X, Y + step) - r)
  const courseLine = Math.floor(row(X, Y - step)) !== course
  // Where bricks get too small, each course switches to the distant look at its own point, so there's no straight seam.
  if (rowPixels < 1.8 + hash(course, 1, seed) * 0.9) return distantBrick(light, rowPixels >= 1.2 && courseLine, course)
  if (courseLine) return lit(MATERIAL.mortar, light, 1)
  const shift = course % 2 === 0 ? 0 : 0.5
  const c = col(X, Y) + shift
  const colPixels = 1 / Math.abs(col(X + step, Y) - col(X, Y))
  if (colPixels >= 2.2 && Math.floor(col(X - step, Y) + shift) !== Math.floor(c)) return lit(MATERIAL.mortar, light, 1)
  return brickColor(course, Math.floor(c), light, seed)
}

/** Rows and bricks of the right wall: height above eye level and depth, both read back from the point. */
const rightRow = (X: number, Y: number) => (VY - Y) / (X - VX) / COURSE
const rightCol = (X: number) => F / (X - VX) / BRICK
/** Rows and bricks of the left building's front. */
const leftRow = (X: number, Y: number) => ((VY - Y) / (VP2X - X)) * LEFT_ROWS
const leftCol = (X: number) => LEFT_COLS / (VP2X - X)

/** Draws everything that stands still, and gives back the ivy's leaf pixels so they can move. */
function drawLand(r: Raster, view: View, c: Palette<keyof TownColors>, minute: number): Leaf[] {
  const ivy: Leaf[] = []
  const shine = sunShown(minute)
  const sunlit = mix(c.shade, c.sun, shine)
  const soft = mix(c.shade, c.sun, 0.4 * shine)
  const shade = mix(c.shade, c.sun, 0.15 * shine)
  const lamps = lampsOn(minute)

  // The cobbled ground, running to the vanishing point, with fallen red leaves by the ivy.
  fillPoly(r, poly(view, [[0, VY], [1200, VY], [1200, 810], [0, 810]]), (x, y) => {
    const X = unitX(view, x)
    const Y = unitY(view, y)
    if (X < CORNER && noise2(X / 30, Y / 10, 4) > 0.8 && noise2(X / 6, Y / 4, 5) > 0.45) return lit(patchy(MATERIAL.ivy, X, Y, 4, 2), shade)
    return cobbleAt(view, x, y, VY + 20, shade, VX)
  })
  // A manhole cover, an ellipse lying on the ground.
  for (let y = Math.floor(py(view, 742)); y <= py(view, 778); y++) {
    for (let x = Math.floor(px(view, 470)); x <= px(view, 600); x++) {
      const d = Math.hypot((unitX(view, x + 0.5) - 535) / 62, (unitY(view, y + 0.5) - 760) / 17)
      if (d < 1) r.set(x, y, lit(d > 0.8 ? MATERIAL.rust[2] : (x + y) % 2 === 0 ? MATERIAL.iron : MATERIAL.stoneGap, shade, 1.2))
    }
  }

  // At the end of the lane, a low wall facing us, far away and in the shade.
  const [, endTop] = wall(FAR, 0.4)
  const [, endFoot] = wall(FAR, FOOT)
  fillPoly(r, poly(view, [[CORNER - 10, endTop], [VX + F / FAR, endTop], [VX + F / FAR, endFoot], [CORNER - 10, endFoot]]), (_x, y) => distantBrick(shade, y % 2 === 0, y))

  // The sunlit wall on the right, running away from us, with battlements along its top.
  fillPoly(r, poly(view, [wall(FAR, TOP), wall(NEAR, TOP), wall(NEAR, FOOT), wall(FAR, FOOT)]), (x, y) => perspectiveBrick(view, x, y, rightRow, rightCol, sunlit, 5))
  for (let depth = 2.2; depth < FAR; depth *= 1.13) {
    fillPoly(r, poly(view, [wall(depth, TOP - 0.01), wall(depth, TOP + 0.09), wall(depth * 1.055, TOP + 0.09), wall(depth * 1.055, TOP - 0.01)]), (x, y) => perspectiveBrick(view, x, y, rightRow, rightCol, sunlit, 6))
  }
  for (const [d0, d1, h0, h1, lights] of RIGHT_OPENINGS) {
    const arch = (h1 - h0) * 0.18
    const mid = (d0 + d1) / 2
    // A thin frame of darker bricks around the opening.
    const frame = [wall(d0 * 0.985, h0), wall(d0 * 0.985, h1), wall(mid, h1 + arch + 0.02), wall(d1 * 1.015, h1), wall(d1 * 1.015, h0)]
    fillPoly(r, poly(view, frame), lit(MATERIAL.brickDark, mix(c.shade, sunlit, 0.5)))
    const door = h0 === FOOT
    // The opening sits back in the wall. Looking along the wall, we see the inside of its far jamb (towards the
    // vanishing point), lit like the wall but a little darker; the glass or door fills the rest.
    fillPoly(r, poly(view, [wall(d0, h0), wall(d0, h1), wall(mid, h1 + arch), wall(d1, h1), wall(d1, h0)]), lit(MATERIAL.brick[1], mix(c.shade, sunlit, 0.55)))
    const inner = [wall(d0, h0 + (door ? 0 : 0.015)), wall(d0, h1), wall(mid * 0.99, h1 + arch - 0.01), wall(d1 * 0.95, h1), wall(d1 * 0.95, h0 + (door ? 0 : 0.015))]
    fillPoly(r, poly(view, inner), door ? lit(MATERIAL.woodDark, shade, 1.2) : mix(lit(MATERIAL.glass, shade), LAMP, lights ? lamps * 0.8 : 0))
  }
  // The street sign, flat on the wall.
  fillPoly(r, poly(view, [wall(2.9, 0.08), wall(3.35, 0.08), wall(3.35, -0.01), wall(2.9, -0.01)]), lit(MATERIAL.glass, shade, 0.9))
  for (let d = 2.95; d < 3.3; d += 0.06) {
    const [x, y] = wall(d, 0.035)
    r.set(Math.round(px(view, x)), Math.round(py(view, y)), lit(MATERIAL.white, shade, 1))
  }

  // The building on the left, almost straight on: tile roof, brick front with red ivy, small windows.
  fillPoly(r, poly(view, [[-20, ridge(-20)], [CORNER + 12, ridge(CORNER + 12)], [CORNER + 12, eave(CORNER + 12)], [-20, eave(-20)]]), (x, y) => {
    const X = unitX(view, x + 0.5)
    const Y = unitY(view, y + 0.5)
    // Rows of tiles run to VP2 like the courses below them.
    const row = Math.floor(((VY - Y) / (VP2X - X)) * 150)
    const line = Math.floor(((VY - (Y - 1 / view.s)) / (VP2X - X)) * 150) !== row
    const tile = Math.floor((LEFT_COLS * 0.7) / (VP2X - X) + (row % 2) * 0.5)
    return lit(line || hash(tile, row, 3) < 0.12 ? MATERIAL.tileDark : MATERIAL.tile, soft)
  })
  fillPoly(r, poly(view, [[-20, eave(-20) - 6], [CORNER + 14, eave(CORNER + 14) - 6], [CORNER + 14, eave(CORNER + 14) + 4], [-20, eave(-20) + 4]]), lit(MATERIAL.iron, shade, 1.5))
  fillPoly(r, poly(view, [[CORNER - 30, ridge(CORNER - 30) + 22], [CORNER + 6, ridge(CORNER + 6) + 22], [CORNER + 6, eave(CORNER + 6)], [CORNER - 30, eave(CORNER - 30)]]), lit(MATERIAL.plaster, soft, 0.95))
  fillPoly(r, poly(view, [[-20, eave(-20) + 4], [CORNER, eave(CORNER) + 4], [CORNER, foot(CORNER)], [-20, foot(-20)]]), (x, y) => {
    const X = unitX(view, x + 0.5)
    const Y = unitY(view, y + 0.5)
    // The ivy: clusters of red leaves over the upper left, thinning out to the right and down.
    const reach = 1 - X / 360 - Math.max(0, (Y - 560) / 260)
    if (noise2(X / 24, Y / 20, 31) + reach * 0.55 > 0.78 && noise2(X / 5, Y / 4, 32) > 0.3) {
      const leaf = patchy(MATERIAL.ivy, X, Y, 5, 33)
      const color = lit(leaf, soft, 1.1)
      ivy.push({ x, y, color, under: lit(mix(leaf, MATERIAL.rust[1], 0.45), soft, 1.25) })
      return color
    }
    // A band of darker bricks a little above eye level, following the courses.
    const course = Math.floor(leftRow(X, Y))
    return perspectiveBrick(view, x, y, leftRow, leftCol, course >= 6 && course <= 7 ? mix(soft, c.shade, 0.5) : soft, 2)
  })
  // Windows on the left front, placed as parts of the wall between its eave and its foot.
  const at = (x: number, part: number): [number, number] => [x, eave(x) + (foot(x) - eave(x)) * part]
  for (const [x0, x1, p0, p1] of [[66, 88, 0.3, 0.4], [226, 246, 0.32, 0.42], [134, 164, 0.08, 0.16]]) {
    fillPoly(r, poly(view, [at(x0, p0), at(x1, p0), at(x1, p1), at(x0, p1)]), lit(MATERIAL.glass, c.shade, 0.7))
  }
  // The arched window with bars, and a cellar window low on the left.
  fillPoly(r, poly(view, [at(160, 0.86), at(160, 0.72), at(198, 0.68), at(236, 0.72), at(236, 0.86)]), lit(MATERIAL.brickDark, soft))
  fillPoly(r, poly(view, [at(166, 0.85), at(166, 0.73), at(198, 0.695), at(230, 0.73), at(230, 0.85)]), (x) => (Math.round(unitX(view, x)) % 12 < 4 ? lit(MATERIAL.iron, c.shade, 1.6) : mix(lit(MATERIAL.glass, c.shade), LAMP, lamps * 0.7)))
  fillPoly(r, poly(view, [at(-20, 0.88), at(36, 0.88), at(36, 1), at(-20, 1)]), lit(MATERIAL.iron, c.shade, 1.1))
  // The downpipe down the corner.
  fillPoly(r, poly(view, [[CORNER - 14, eave(CORNER - 14)], [CORNER - 6, eave(CORNER - 6)], [CORNER - 6, foot(CORNER - 6) - 4], [CORNER - 14, foot(CORNER - 14) - 4]]), lit(MATERIAL.rust[2], soft, 0.8))

  // The street lamp on its bracket, reaching out over the lane from the corner.
  fillPoly(r, poly(view, [[CORNER, 446], [396, 446], [396, 452], [CORNER, 452]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[CORNER, 474], [362, 452], [366, 454], [CORNER, 480]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[390, 432], [416, 432], [412, 476], [394, 476]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, poly(view, [[394, 438], [412, 438], [409, 470], [397, 470]]), mix(lit(MATERIAL.glass, sunlit, 1.2), LAMP, lamps))
  fillPoly(r, poly(view, [[386, 432], [403, 418], [420, 432]]), lit(MATERIAL.iron, c.shade, 1.4))
  return ivy
}
