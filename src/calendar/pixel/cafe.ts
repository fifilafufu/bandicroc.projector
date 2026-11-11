import { hexRgb, noise2, raggedBand, type Rgb } from '../../../shared/pixel'
import type { TownColors } from '../../../shared/zen'
import { lampsOn, sunShown } from '../../../shared/zen'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky, puffyClouds } from './sky'
import { brickAt, cobbleAt, fallingLeaves, fillPoly, glow, LAMP, lit, MATERIAL, patchy, poly, tileAt } from './town'

const HORIZON = 640
/** The café is drawn this much higher, in scene units, so cobblestones show in front of it. */
const LIFT = 70
const lifted = (view: View): View => ({ ...view, h: view.h - Math.round(LIFT * view.s) })
const rect = (view: View, x0: number, y0: number, x1: number, y1: number) => poly(view, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]])

/** The roof line of the brick café, sloping a little to the right. */
const roofAt = (x: number) => 596 + x * 0.025

const CLOTHES = { black: hexRgb('#24242c'), coat: hexRgb('#2c2c38'), jacket: hexRgb('#8a7a58'), jeans: hexRgb('#3a4a66'), skin: hexRgb('#e6b896'), hair: hexRgb('#2a2018'), cup: hexRgb('#f4f0e8'), phone: hexRgb('#9ec4ff') }

/** A café terrace by an old brick wall under a golden tree, with three people at the tables. */
export function cafeScene(): PixelScene {
  const clouds = puffyClouds(8)
  let back: Raster | null = null
  let front: Raster | null = null
  let key = ''
  return {
    draw(r, real, colors, minute, t) {
      const view = lifted(real)
      const c = paletteOf(colors as TownColors)
      const now = `${real.w}x${real.h}@${minute}`
      if (!back || !front || key !== now) {
        back = new Raster(real.w, real.h)
        front = new Raster(real.w, real.h)
        key = now
        drawBack(back, view, real, c, minute)
        drawFront(front, view, c)
      }
      drawSky(r, real, c, HORIZON - LIFT, minute, t, clouds)
      r.over(back)
      drawPeople(r, view, c, minute, t)
      r.over(front)
      const lamps = lampsOn(minute)
      if (lamps > 0) {
        for (const [x, y] of bulbs()) glow(r, px(view, x), py(view, y), 26 * view.s, LAMP, lamps)
        glow(r, px(view, 55), py(view, 712), 70 * view.s, LAMP, lamps * 0.8)
      }
      fallingLeaves(r, view, t, 7, 120, 700, 300, 860, [lit(MATERIAL.gold[0], c.sun), lit(MATERIAL.gold[2], c.sun), lit(MATERIAL.rust[1], c.sun)], 4)
    }
  }
}

/** Where the bulbs of the string lights hang: two sagging strings along the wall. */
function bulbs(): [number, number][] {
  const spots: [number, number][] = []
  for (const [from, to] of [[20, 200], [200, 400]]) {
    for (let i = 0; i <= 6; i++) {
      const x = from + ((to - from) * i) / 6
      spots.push([x, roofAt(x) + 34 + 14 * Math.sin((Math.PI * i) / 6)])
    }
  }
  return spots
}

function drawBack(r: Raster, view: View, real: View, c: Palette<keyof TownColors>, minute: number): void {
  const shine = sunShown(minute)
  const sunlight = mix(c.shade, c.sun, shine)
  const wallLight = mix(c.shade, c.sun, 0.3 * shine)
  const lamps = lampsOn(minute)

  // The big tree behind the café: gold on top where the low sun catches it, greener underneath.
  for (let y = 0; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    if (Y > 660) break
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x + 0.5)
      const dx = (X - 400) / 360
      const dy = (Y - 330) / 300
      const edge = 1 + (noise2(X / 46, Y / 46, 3) - 0.5) * 0.7
      if (dx * dx + dy * dy > edge || noise2(X / 22, Y / 20, 7) > 0.8) continue
      const level = Math.max(0, Math.min(3, raggedBand((0.6 + dx * 0.9 - dy * 0.9) * 1.6, x, 9, 0.6)))
      const leaf = mix(patchy(MATERIAL.gold, X, Y, 9, 11), MATERIAL.green[1], Math.max(0, Math.min(0.75, dy * 0.9 - 0.05)))
      r.set(x, y, lit(leaf, mix(c.shade, sunlight, 0.25 + level * 0.25), 0.95 + level * 0.08))
    }
  }
  // Its trunk and the base of a few branches, just above the roof.
  fillPoly(r, poly(view, [[372, 620], [384, 470], [404, 470], [416, 620]]), lit(MATERIAL.trunk, c.shade))

  // The white houses on the right: a gable end and a red tile roof.
  fillPoly(r, poly(view, [[900, 800], [900, 520], [1040, 380], [1180, 520], [1180, 800]]), lit(MATERIAL.plaster, mix(c.shade, sunlight, 0.6), 1))
  fillPoly(r, poly(view, [[640, 800], [640, 600], [760, 478], [880, 600], [880, 800]]), lit(MATERIAL.plaster, mix(c.shade, sunlight, 0.5), 1))
  fillPoly(r, poly(view, [[770, 470], [1200, 470], [1200, 700], [884, 700]]), (x, y) => tileAt(x, y, wallLight))
  fillPoly(r, poly(view, [[762, 470], [776, 470], [892, 604], [878, 604]]), lit(MATERIAL.iron, c.shade))
  fillPoly(r, rect(view, 990, 560, 1060, 610), lit(MATERIAL.glass, c.shade))
  fillPoly(r, poly(view, [[700, 480], [712, 480], [712, 600], [700, 600]]), lit(MATERIAL.stone[2], c.shade))
  // A lit window in the white house at night.
  fillPoly(r, rect(view, 994, 566, 1056, 606), mix(lit(MATERIAL.glass, c.shade), LAMP, lamps * 0.8))

  // The café: a long, low brick building with a flat roof.
  fillPoly(r, poly(view, [[0, 800], [0, roofAt(0)], [820, roofAt(820)], [820, 800]]), (x, y) => brickAt(x, y, wallLight, 3))
  fillPoly(r, poly(view, [[0, roofAt(0) - 12], [830, roofAt(830) - 12], [830, roofAt(830) + 4], [0, roofAt(0) + 4]]), lit(MATERIAL.iron, c.shade, 1.4))
  fillPoly(r, rect(view, 300, roofAt(300) - 34, 340, roofAt(300) - 12), lit(MATERIAL.stone[0], wallLight))
  // The downpipe.
  fillPoly(r, rect(view, 418, roofAt(418) + 4, 428, 790), lit(MATERIAL.iron, c.shade, 1.6))

  // The entrance: dark glass under a brick arch, with the café's sign that lights up in the evening.
  fillPoly(r, rect(view, 0, 676, 92, 790), lit(MATERIAL.glass, c.shade, 0.8))
  fillPoly(r, rect(view, 18, 700, 76, 712), mix(lit(MATERIAL.white, c.shade), LAMP, lamps))
  fillPoly(r, rect(view, 26, 724, 70, 728), lit(MATERIAL.white, c.shade, 0.8))
  // The big wooden door, with planks and a Z brace.
  const door = poly(view, [[100, 790], [100, 664], [330, 664], [330, 790]])
  fillPoly(r, door, (x) => lit(Math.floor(unitX(view, x) / 26) % 2 === 0 ? MATERIAL.wood : mix(MATERIAL.wood, MATERIAL.woodDark, 0.35), wallLight, 1.1))
  for (const y of [672, 724, 774]) fillPoly(r, rect(view, 104, y, 326, y + 10), lit(MATERIAL.woodDark, wallLight, 1.2))
  fillPoly(r, poly(view, [[110, 724], [312, 672], [320, 682], [118, 734]]), lit(MATERIAL.woodDark, wallLight, 1.2))
  fillPoly(r, poly(view, [[110, 774], [312, 724], [320, 734], [118, 784]]), lit(MATERIAL.woodDark, wallLight, 1.2))
  // The house number.
  fillPoly(r, rect(view, 346, 690, 376, 708), lit(MATERIAL.white, wallLight, 1))

  // The string lights, dark bulbs by day.
  for (const [x, y] of bulbs()) r.set(Math.round(px(view, x)), Math.round(py(view, y)), mix(lit(MATERIAL.glass, c.shade), LAMP, lamps))

  // Cobblestones in front, and the wooden terrace.
  fillPoly(r, rect(view, 0, 788, 1200, 800 + LIFT + 10), (x, y) => cobbleAt(real, x, y, 560, wallLight, 420, 1.4))
  fillPoly(r, poly(view, [[430, 800], [460, 764], [1000, 764], [1000, 800]]), (x, y) => lit(Math.floor(unitY(view, y) / 9) % 2 === 0 ? MATERIAL.wood : mix(MATERIAL.wood, MATERIAL.woodDark, 0.3), wallLight, 1.2))

  // The white umbrellas: their poles, and canopies with a scalloped edge.
  for (const [x, top, half] of [[600, 616, 170], [905, 628, 150]]) {
    fillPoly(r, rect(view, x - 3, top, x + 3, 790), lit(MATERIAL.wood, wallLight, 1.2))
    fillPoly(r, poly(view, [[x - half, top + 52], [x, top], [x + half, top + 52]]), (px2, py2) => {
      const X = unitX(view, px2)
      return lit(MATERIAL.white, X > x ? mix(c.shade, sunlight, 0.4) : sunlight, X > x ? 0.95 : 1.05)
    })
    for (let k = 0; k < 6; k++) {
      const sx = x - half + ((k + 0.5) * half * 2) / 6
      fillPoly(r, poly(view, [[sx - half / 6, top + 52], [sx + half / 6, top + 52], [sx, top + 62]]), lit(MATERIAL.white, mix(c.shade, sunlight, 0.5), 0.95))
    }
  }
}

/** What stands in front of the people: the table, the potted thujas and the rope along the terrace. */
function drawFront(r: Raster, view: View, c: Palette<keyof TownColors>): void {
  const shadeLit = (m: Rgb, gain = 1) => lit(m, c.shade, gain)
  // The table.
  fillPoly(r, rect(view, 640, 736, 740, 742), shadeLit(MATERIAL.iron, 1.5))
  fillPoly(r, rect(view, 686, 742, 692, 772), shadeLit(MATERIAL.iron, 1.5))
  // Two potted thujas: tall cones in wooden boxes.
  for (const [x, base, height] of [[388, 760, 220], [640, 786, 200]]) {
    fillPoly(r, rect(view, x - 30, base - 40, x + 30, base + 8), lit(MATERIAL.wood, c.shade, 1.3))
    fillPoly(r, poly(view, [[x - 36, base - 40], [x - 8, base - 40 - height], [x + 8, base - 40 - height], [x + 36, base - 40]]), (px2, py2) => {
      const X = unitX(view, px2)
      const Y = unitY(view, py2)
      return lit(patchy(MATERIAL.thuja, X, Y, 4, 8), c.shade, X > x ? 1.25 : 1)
    })
  }
  // The rope along the terrace, on small posts.
  for (const x of [470, 780, 990]) fillPoly(r, rect(view, x - 3, 730, x + 3, 790), lit(MATERIAL.wood, c.shade, 1.3))
  for (let x = 470; x < 990; x += 2) {
    const sag = Math.sin(((x - 470) % 310) / 310 * Math.PI) * 12
    r.set(Math.round(px(view, x)), Math.round(py(view, 736 + sag)), shadeLit(MATERIAL.iron, 1.2))
  }
}

/** Three people at the tables. One looks at a phone, one sips from a cup now and then, one talks and nods. */
function drawPeople(r: Raster, view: View, c: Palette<keyof TownColors>, minute: number, t: number): void {
  const light = mix(c.shade, c.sun, 0.35 * sunShown(minute))
  const paint = (m: Rgb, gain = 1) => lit(m, light, gain)
  const blob = (x: number, y: number, rx: number, ry: number, color: Rgb) => {
    for (let j = Math.floor(py(view, y - ry)); j <= py(view, y + ry); j++) {
      for (let i = Math.floor(px(view, x - rx)); i <= px(view, x + rx); i++) {
        if (((unitX(view, i + 0.5) - x) / rx) ** 2 + ((unitY(view, j + 0.5) - y) / ry) ** 2 <= 1) r.set(i, j, color)
      }
    }
  }
  const chair = (x: number) => {
    fillPoly(r, rect(view, x - 22, 740, x + 22, 746), paint(MATERIAL.iron, 1.4))
    for (const leg of [x - 20, x + 16]) fillPoly(r, rect(view, leg, 746, leg + 4, 790), paint(MATERIAL.iron, 1.4))
  }

  // The one in the black hoodie and cap, bent over a phone, head bobbing a little.
  const bob = Math.sin((t / 3.5) * Math.PI * 2) > 0.6 ? 2 : 0
  chair(520)
  fillPoly(r, poly(view, [[496, 742], [500, 690], [548, 690], [552, 742]]), paint(CLOTHES.black, 1.2))
  fillPoly(r, rect(view, 540, 742, 590, 756), paint(CLOTHES.black, 1.2))
  fillPoly(r, rect(view, 578, 756, 590, 790), paint(CLOTHES.black, 1.2))
  blob(528, 676 + bob, 15, 15, paint(CLOTHES.black, 1.3))
  fillPoly(r, rect(view, 530, 664 + bob, 552, 672 + bob), paint(CLOTHES.black, 1.6))
  const screen = mix(paint(CLOTHES.phone, 0.6), CLOTHES.phone, lampsOn(minute) * 0.8)
  fillPoly(r, rect(view, 552, 702, 562, 712), screen)

  // The woman with long dark hair: now and then she lifts her cup.
  chair(676)
  const sip = (t % 11) / 11
  const lifting = sip > 0.55 && sip < 0.8
  fillPoly(r, poly(view, [[656, 742], [660, 694], [698, 694], [702, 742]]), paint(CLOTHES.coat, 1.2))
  blob(678, 680, 14, 15, paint(CLOTHES.skin))
  fillPoly(r, poly(view, [[662, 670], [692, 664], [698, 720], [664, 724]]), paint(CLOTHES.hair, 1.3))
  if (lifting) {
    fillPoly(r, poly(view, [[696, 704], [704, 700], [700, 682], [692, 684]]), paint(CLOTHES.coat, 1.3))
    fillPoly(r, rect(view, 692, 676, 702, 686), paint(CLOTHES.cup, 1.05))
  } else {
    fillPoly(r, poly(view, [[696, 706], [720, 730], [714, 736], [692, 714]]), paint(CLOTHES.coat, 1.3))
    fillPoly(r, rect(view, 714, 726, 724, 736), paint(CLOTHES.cup, 1.05))
  }

  // The man in the light jacket, talking: his head nods and his hand moves.
  chair(752)
  const nod = Math.sin((t / 2.4) * Math.PI * 2) > 0.3 ? 2 : 0
  const hand = Math.sin((t / 1.7) * Math.PI * 2) > 0 ? 0 : 6
  fillPoly(r, poly(view, [[730, 742], [732, 690], [776, 690], [778, 742]]), paint(CLOTHES.jacket, 1.1))
  fillPoly(r, rect(view, 728, 742, 760, 756), paint(CLOTHES.jeans))
  fillPoly(r, rect(view, 728, 756, 740, 790), paint(CLOTHES.jeans))
  blob(754, 672 + nod, 14, 15, paint(CLOTHES.skin))
  fillPoly(r, poly(view, [[740, 664 + nod], [756, 656 + nod], [770, 664 + nod], [768, 672 + nod], [742, 672 + nod]]), paint(CLOTHES.hair, 1.4))
  fillPoly(r, poly(view, [[732, 708], [710, 722 - hand], [714, 730 - hand], [736, 718]]), paint(CLOTHES.jacket, 1.2))
  fillPoly(r, rect(view, 704, 718 - hand, 714, 728 - hand), paint(CLOTHES.skin))
}
