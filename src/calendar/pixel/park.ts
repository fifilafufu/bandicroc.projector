import { fractal, hexRgb, noise2, raggedBand, type Rgb } from '../../../shared/pixel'
import type { TownColors } from '../../../shared/zen'
import { lampsOn, skyBody, sunShown } from '../../../shared/zen'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky } from './sky'
import { fallingLeaves, fillPoly, glow, LAMP, lit, MATERIAL, patchy, poly } from './town'

const HORIZON = 600
const GROUND = 612

/** Trunks: base x, base y, top x, top y, width at the base and at the top, in scene units. */
const TRUNKS: [number, number, number, number, number, number][] = [
  [110, 668, 150, 60, 48, 30],
  [300, 642, 272, 80, 36, 24],
  [446, 640, 472, 190, 30, 20],
  [655, 724, 560, 40, 72, 40],
  [886, 652, 902, 120, 40, 26],
  [1080, 704, 1060, 40, 56, 36]
]
/** Big branches: from x, y to x, y, and how thick. */
const BRANCHES: [number, number, number, number, number][] = [
  [466, 330, 560, 140, 16], [604, 360, 770, 150, 26], [140, 260, 30, 150, 18], [280, 300, 380, 170, 14], [895, 330, 990, 200, 18], [1068, 300, 1170, 210, 22]
]
const SUN_TOP = 280

/** The lower edge of the leaves overhead, in scene units: high in the middle, where the sun shines through. */
function canopyBottom(x: number): number {
  const gap = Math.exp(-(((x - 640) / 170) ** 2))
  return 250 + 120 * fractal(x / 220, 61) - gap * 90
}

const LEAF_COLORS = [...MATERIAL.gold, ...MATERIAL.green.slice(0, 2), MATERIAL.rust[1]]
const LITTER = [MATERIAL.rust[2], MATERIAL.rust[0], MATERIAL.rust[1], MATERIAL.gold[1]]
const FLARE: Rgb = hexRgb('#b8f0c4')

/** Low sun through a row of old trees, long shadows on the fallen leaves, and leaves drifting down. */
export function parkScene(): PixelScene {
  let land: Raster | null = null
  let key = ''
  return {
    draw(r, view, colors, minute, t) {
      const c = paletteOf(colors as TownColors)
      const now = `${view.w}x${view.h}@${minute}`
      if (!land || key !== now) {
        land = new Raster(view.w, view.h)
        key = now
        drawLand(land, view, c, minute)
      }
      drawSky(r, view, c, HORIZON, minute, t, [])
      r.over(land)
      // Lamp light is blended over what's drawn, so it goes on after the land.
      const lamp = lampsOn(minute)
      glow(r, px(view, 845), py(view, 462), 120 * view.s, LAMP, lamp)
      glow(r, px(view, 845), py(view, 690), 160 * view.s, LAMP, lamp * 0.7, 0.3)
      const shine = sunShown(minute)
      if (shine > 0) drawSunlight(r, view, c, minute, t, shine)
      const leaves = [lit(MATERIAL.gold[0], c.sun), lit(MATERIAL.rust[1], c.sun), lit(MATERIAL.rust[0], mix(c.sun, c.shade, 0.5))]
      fallingLeaves(r, view, t, 10, 40, 1150, 200, 790, leaves, 12)
    }
  }
}

function sunAt(view: View, minute: number): { x: number; y: number } {
  const body = skyBody(minute)
  return { x: px(view, body.x * 1200), y: py(view, Math.max(SUN_TOP, body.y * 800)) }
}

function drawLand(r: Raster, view: View, c: Palette<keyof TownColors>, minute: number): void {
  const shine = sunShown(minute)
  const sun = sunAt(view, minute)
  const sunlight = mix(c.shade, c.sun, shine)
  const ground = py(view, GROUND)

  // Far away, against the light: a hazy hedge and the road on the left.
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const hedge = Math.round(py(view, 572 - 24 * fractal(X / 60, 4, 3)))
    for (let y = Math.max(0, hedge); y < ground; y++) r.set(x, y, mix(lit(MATERIAL.hedge, sunlight), c.glow, 0.45 - 0.2 * ((y - hedge) / (ground - hedge + 1))))
  }

  // The ground: fallen leaves in clusters, a path on the right, and the long shadows of the trunks towards us.
  const bases = TRUNKS.map(([bx, by, , , w]) => ({ x: px(view, bx), y: py(view, by), half: (w * view.s) / 2 }))
  for (let y = Math.max(0, Math.floor(ground)); y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x + 0.5)
      let shadow = false
      for (const b of bases) {
        const dx = b.x - sun.x
        const dy = b.y - sun.y
        const qx = x + 0.5 - b.x
        const qy = y + 0.5 - b.y
        const along = (qx * dx + qy * dy) / (dx * dx + dy * dy)
        if (along <= 0) continue
        const side = Math.abs(qx * dy - qy * dx) / Math.hypot(dx, dy)
        if (side < b.half * (1 + along * 1.4)) {
          shadow = true
          break
        }
      }
      // Patches of light through the leaves overhead.
      const dapple = noise2(X / 30, Y / 12, 33) > 0.62
      const light = shadow || dapple ? c.shade : sunlight
      const pathEdge = 760 + (Y - GROUND) * 1.6 + 10 * noise2(Y / 9, 0, 3)
      let material: Rgb
      if (X > pathEdge && X < pathEdge + 90 + (Y - GROUND) * 0.6) material = noise2(X / 8, Y / 5, 8) > 0.72 ? MATERIAL.rust[1] : mix(MATERIAL.stone[1], MATERIAL.white, 0.15)
      // Mostly brown leaves; the orange and gold ones show in clusters, brightest where the sun falls.
      else if (noise2(X / 7, Y / 4, 21) > 0.58) material = mix(patchy(LITTER, X, Y, 9, 22), MATERIAL.ground, 0.25)
      else material = mix(MATERIAL.ground, MATERIAL.rust[2], noise2(X / 5, Y / 3, 24) > 0.5 ? 0.3 : 0)
      r.set(x, y, lit(material, light, shadow ? 0.95 : 1.15))
    }
  }

  // A park lamp by the path, its light only shows at night.
  fillPoly(r, poly(view, [[842, 666], [848, 666], [848, 470], [842, 470]]), lit(MATERIAL.iron, c.shade))
  fillPoly(r, poly(view, [[834, 470], [856, 470], [852, 452], [838, 452]]), lit(MATERIAL.iron, c.shade))
  const lamp = lampsOn(minute)
  r.disc(px(view, 845), py(view, 462), Math.max(1, 5 * view.s), mix(lit(MATERIAL.glass, c.shade), LAMP, lamp))

  // Trunks and branches: dark against the light, with a thin rim of sun on the side facing it.
  const bark = (x: number, y: number) => {
    const X = unitX(view, x)
    const Y = unitY(view, y)
    return lit(mix(MATERIAL.trunk, [0, 0, 0], noise2(X / 5, Y / 40, 9) > 0.6 ? 0.25 : 0), c.shade, 0.9)
  }
  for (const [x1, y1, x2, y2, w] of BRANCHES) {
    const nx = ((y2 - y1) / Math.hypot(x2 - x1, y2 - y1)) * (w / 2)
    const ny = (-(x2 - x1) / Math.hypot(x2 - x1, y2 - y1)) * (w / 2)
    fillPoly(r, poly(view, [[x1 + nx, y1 + ny], [x2 + nx * 0.4, y2 + ny * 0.4], [x2 - nx * 0.4, y2 - ny * 0.4], [x1 - nx, y1 - ny]]), bark)
  }
  for (const [bx, by, tx, ty, wb, wt] of TRUNKS) {
    const points = poly(view, [[bx - wb / 2 - 8, by], [tx - wt / 2, ty], [tx + wt / 2, ty], [bx + wb / 2 + 8, by]])
    fillPoly(r, points, bark)
    // The rim of light, one pixel on the side of the sun.
    if (shine > 0) {
      const toward = sun.x > px(view, bx) ? 1 : -1
      for (let y = Math.max(0, Math.round(py(view, ty))); y < Math.round(py(view, by)); y++) {
        const along = (y - py(view, ty)) / (py(view, by) - py(view, ty))
        const edge = px(view, tx + ((bx - tx) * along)) + toward * ((wt + (wb - wt) * along) / 2) * view.s
        r.blend(Math.round(edge) - (toward > 0 ? 1 : 0), y, lit(MATERIAL.gold[2], c.sun), 0.6 * shine)
      }
    }
  }

  // Leaves overhead, with gaps of sky. Near the sun they're lit from behind and glow gold.
  for (let x = 0; x < r.w; x++) {
    const X = unitX(view, x + 0.5)
    const edge = py(view, canopyBottom(X) + 18 * noise2(X / 14, 0, 5))
    for (let y = 0; y < Math.min(r.h, edge); y++) {
      const Y = unitY(view, y + 0.5)
      const holes = noise2(X / 34, Y / 26, 41) + (y > edge - 12 ? 0.12 : 0)
      if (holes > 0.66) continue
      const near = Math.hypot(x - sun.x, y - sun.y) / (260 * view.s)
      const backlit = Math.max(0, Math.min(3, raggedBand((1 - near) * 3 * shine, x, 17, 0.6)))
      const leaf = patchy(LEAF_COLORS, X, Y, 11, 43)
      r.set(x, y, backlit > 0 ? lit(leaf, mix(c.shade, c.sun, 0.45 + backlit * 0.2), 1.1 + backlit * 0.08) : lit(leaf, c.shade, 0.85))
    }
  }
}

/** The sun's glare, its rays and a ring of light, as through a phone camera. They breathe slowly. */
function drawSunlight(r: Raster, view: View, c: Palette<keyof TownColors>, minute: number, t: number, shine: number): void {
  const sun = sunAt(view, minute)
  const reach = 420 * view.s
  const rays = [0.35, 0.9, 1.25, 1.6, 1.95, 2.35, 2.8, 3.6, 4.4, 5.3]
  const breathe = 0.85 + 0.15 * Math.sin((t / 9) * Math.PI * 2)
  for (let y = Math.max(0, Math.floor(sun.y - reach)); y < Math.min(r.h, sun.y + reach); y++) {
    for (let x = Math.max(0, Math.floor(sun.x - reach)); x < Math.min(r.w, sun.x + reach); x++) {
      const dx = x + 0.5 - sun.x
      const dy = y + 0.5 - sun.y
      const d = Math.hypot(dx, dy)
      if (d > reach) continue
      const near = d / reach
      // The glare: flat rings, brightest at the sun.
      const band = Math.max(0, raggedBand((1 - near) * 4, x + y, 5, 0.5))
      let amount = band * 0.07
      // The rays: thin wedges that fade with distance.
      const angle = Math.atan2(dy, dx)
      for (const ray of rays) {
        const off = Math.abs(Math.atan2(Math.sin(angle - ray - t * 0.004), Math.cos(angle - ray - t * 0.004)))
        if (off * d < 1.2 + d * 0.02) amount += 0.22 * (1 - near) * breathe
      }
      if (amount > 0) r.blend(x, y, c.light, Math.min(0.85, amount * shine))
    }
  }
  // The ring and the little spots of a lens flare, on the line from the sun through the middle of the picture.
  r.ring(sun.x, sun.y + 40 * view.s, 230 * view.s, mix(c.light, FLARE, 0.6), 0.35 * shine)
  const cx = r.w / 2
  const cy = r.h / 2
  for (const [at, size] of [[1.4, 4], [1.8, 2.5]]) {
    const fx = sun.x + (cx - sun.x) * at
    const fy = sun.y + (cy - sun.y) * at
    for (let y = Math.floor(fy - size); y <= fy + size; y++) for (let x = Math.floor(fx - size); x <= fx + size; x++) if (Math.hypot(x + 0.5 - fx, y + 0.5 - fy) < size) r.blend(x, y, FLARE, 0.35 * shine)
  }
}
