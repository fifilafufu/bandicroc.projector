import { hash, hexRgb, noise2, raggedBand, type Rgb } from '../../../shared/pixel'
import { mix, px, py, type Raster, type View } from './raster'

/**
 * What things are made of, as they look in plain white light. The scenes light them with the sun or the shade of
 * the time of day, so one wall is warm orange at golden hour and dark blue at night.
 */
export const MATERIAL = {
  brick: ['#c8603c', '#bc583a', '#d06a44'].map(hexRgb),
  brickDark: hexRgb('#7e3c2c'),
  mortar: hexRgb('#cfa48a'),
  tile: hexRgb('#c4553a'),
  tileDark: hexRgb('#94402e'),
  wood: hexRgb('#6e3e28'),
  woodDark: hexRgb('#4c2a1c'),
  plaster: hexRgb('#ece6dc'),
  stone: ['#8c8884', '#9a8e88', '#7c7672', '#a2807a'].map(hexRgb),
  stoneGap: hexRgb('#4a4440'),
  gold: ['#e8c43a', '#d8b030', '#f0d458'].map(hexRgb),
  green: ['#6e8e2c', '#56762a', '#869e34'].map(hexRgb),
  rust: ['#c8642a', '#e09a3c', '#a05030'].map(hexRgb),
  ivy: ['#9a2a2a', '#b83a30', '#7a2228'].map(hexRgb),
  trunk: hexRgb('#3e342c'),
  ground: hexRgb('#6c5444'),
  grass: hexRgb('#5c7c32'),
  hedge: hexRgb('#3e6a2e'),
  thuja: ['#2e5a2a', '#3a6a30'].map(hexRgb),
  iron: hexRgb('#26262a'),
  glass: hexRgb('#3a4250'),
  white: hexRgb('#f2f0ea')
}

export const LAMP: Rgb = hexRgb('#ffcf7a')

/** A material in a light: the light's colour times the material, a little brighter so sunlit things glow. */
export function lit(material: Rgb, light: Rgb, gain = 1.15): Rgb {
  return [Math.min(255, (material[0] * light[0] * gain) / 255), Math.min(255, (material[1] * light[1] * gain) / 255), Math.min(255, (material[2] * light[2] * gain) / 255)]
}

/** Fills a polygon given in pixels, row by row. `paint` says the colour of each pixel inside. */
export function fillPoly(r: Raster, points: [number, number][], paint: Rgb | ((x: number, y: number) => Rgb | null)): void {
  const top = Math.max(0, Math.floor(Math.min(...points.map((p) => p[1]))))
  const bottom = Math.min(r.h - 1, Math.ceil(Math.max(...points.map((p) => p[1]))))
  for (let y = top; y <= bottom; y++) {
    const cy = y + 0.5
    const xs: number[] = []
    for (let i = 0; i < points.length; i++) {
      const [x1, y1] = points[i]
      const [x2, y2] = points[(i + 1) % points.length]
      if ((y1 <= cy && y2 > cy) || (y2 <= cy && y1 > cy)) xs.push(x1 + ((cy - y1) / (y2 - y1)) * (x2 - x1))
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(r.w, Math.round(xs[k + 1])); x++) {
        const c = typeof paint === 'function' ? paint(x, y) : paint
        if (c) r.set(x, y, c)
      }
    }
  }
}

/** A polygon in scene units. */
export const poly = (view: View, points: [number, number][]): [number, number][] => points.map(([x, y]) => [px(view, x), py(view, y)])

/**
 * The colour of a brick wall at one pixel: bricks 4 by 2 pixels with 1 pixel of mortar, every other row shifted,
 * each brick a slightly different colour and now and then a dark one. `light` is the sun or the shade.
 */
export function brickAt(x: number, y: number, light: Rgb, seed: number): Rgb {
  const row = Math.floor(y / 3)
  const shifted = x + (row % 2 === 0 ? 0 : 2)
  if (y % 3 === 2 || shifted % 5 === 4) return lit(MATERIAL.mortar, light, 1)
  const col = Math.floor(shifted / 5)
  const pick = hash(col, row, seed)
  const brick = pick < 0.08 ? MATERIAL.brickDark : MATERIAL.brick[Math.floor(pick * 31) % 3]
  return lit(brick, light)
}

/** Roof tiles: rows of rounded tiles, a darker line under each row. */
export function tileAt(x: number, y: number, light: Rgb): Rgb {
  const row = Math.floor(y / 2)
  if (y % 2 === 1 && (x + row) % 3 !== 0) return lit(MATERIAL.tileDark, light)
  return lit(MATERIAL.tile, light)
}

/**
 * Cobblestones: round stones of a few close colours with dark gaps between them, laid evenly on the ground and
 * seen in perspective, so they get smaller towards `far` (scene units) and the point `vanish` the lane runs to.
 * `size` makes all the stones bigger or smaller.
 */
export function cobbleAt(view: View, x: number, y: number, far: number, light: Rgb, vanish = 560, size = 1): Rgb {
  // How far below the horizon, in scene units: the bigger, the closer the ground.
  const below = Math.max(4, (y + 0.5 - py(view, far - 20)) / view.s)
  const gx = (((x + 0.5) / view.s - vanish) / below) * (7 / size)
  const gy = 2600 / below / size
  // The nearest of the stones around, each one a little off its grid point.
  let best = 9
  let second = 9
  let id = 0
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = Math.floor(gx) + i
      const cy = Math.floor(gy) + j
      const sx = cx + 0.2 + hash(cx, cy, 5) * 0.6
      const sy = cy + 0.2 + hash(cx, cy, 6) * 0.6
      const d = (gx - sx) ** 2 + (gy - sy) ** 2
      if (d < best) {
        second = best
        best = d
        id = hash(cx, cy, 7)
      } else if (d < second) second = d
    }
  }
  if (Math.sqrt(second) - Math.sqrt(best) < 0.16) return lit(MATERIAL.stoneGap, light, 1)
  const stone = MATERIAL.stone[Math.floor(id * 4) % 4]
  // A lighter top on each stone, as light catches it.
  return lit(best < 0.08 ? mix(stone, MATERIAL.white, 0.12) : stone, light, 1.05)
}

/** The warm glow around a lamp: a few flat rings, fainter outwards, with ragged edges. */
export function glow(r: Raster, cx: number, cy: number, radius: number, color: Rgb, amount: number, squash = 1): void {
  if (amount <= 0) return
  for (let y = Math.floor(cy - radius * squash); y <= cy + radius * squash; y++) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
      const d = Math.hypot((x + 0.5 - cx) / radius, (y + 0.5 - cy) / (radius * squash))
      if (d >= 1) continue
      const band = Math.max(0, raggedBand((1 - d) * 3, x + y, 77, 0.4))
      if (band > 0) r.blend(x, y, color, amount * band * 0.17)
    }
  }
}

/** Leaves drifting down from `top` to `bottom` (scene units) over the width, swaying as they fall. */
export function fallingLeaves(r: Raster, view: View, t: number, count: number, from: number, to: number, top: number, bottom: number, colors: Rgb[], seed: number): void {
  for (let i = 0; i < count; i++) {
    const seconds = 14 + hash(i, 1, seed) * 12
    const along = (((t / seconds + hash(i, 2, seed)) % 1) + 1) % 1
    const x = from + hash(i, 3, seed) * (to - from) + Math.sin(along * Math.PI * 6 + i) * 18 - along * 60
    const y = top + along * (bottom - top)
    const color = colors[i % colors.length]
    const X = Math.round(px(view, x))
    const Y = Math.round(py(view, y))
    r.set(X, Y, color)
    if (Math.sin(along * Math.PI * 12 + i) > 0) r.set(X + 1, Y, color)
    else r.set(X, Y + 1, mix(color, [0, 0, 0], 0.25))
  }
}

/** Patchy texture: which of a few close colours a pixel takes, in clusters. */
export function patchy(colors: Rgb[], x: number, y: number, scale: number, seed: number): Rgb {
  const n = noise2(x / scale, y / scale, seed)
  return colors[Math.min(colors.length - 1, Math.floor(n * colors.length * 1.2 - 0.1 * colors.length))] ?? colors[0]
}
