import { bayer, hash, noise2, raggedBand, type Rgb } from '../../../shared/pixel'
import type { LagoonColors } from '../../../shared/zen'
import { skyBody } from '../../../shared/zen'
import { drawRidge, type Ridge } from './land'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky, puffyClouds, windLean } from './sky'

type C = Palette<keyof LagoonColors>

/** Where the sea meets the sky. */
const HORIZON = 600

/** Green peaks behind the lagoon: tall on the left, sloping down to open sea on the right. */
const FAR: Ridge = { base: 545, rise: 80, span: 200, seed: 61, fog: 0.45, tilt: 230 }
const NEAR: Ridge = { base: 590, rise: 34, span: 160, seed: 73, fog: 0.35, treetops: 6, tilt: 120 }

/** Palms on the beach: where the trunk stands, how tall, and how far its top leans out over the water, in scene units. */
const PALMS: [number, number, number, number][] = [
  [262, 806, 380, 190],
  [372, 800, 300, 120],
  [196, 746, 230, 80],
  [470, 812, 210, 60]
]

/** Lines of light on the water: x, y and length in scene units. They drift slowly. */
const SPARKLES: [number, number, number][] = [
  [620, 640, 70], [820, 628, 110], [1000, 650, 80], [700, 690, 120], [940, 700, 90], [580, 730, 100], [1100, 720, 70], [800, 760, 140], [640, 785, 80]
]

/** The coastline: land is left of this, sea right of it. It comes out from the hills at the horizon and widens towards the front. */
function coast(Y: number): number {
  const u = Math.max(0, (Y - HORIZON) / 200)
  return 170 + 360 * u ** 1.3
}

/** How wide the sand is behind the waterline. Thin far away, wide in front. */
const sandWidth = (Y: number) => 30 + Math.max(0, Y - HORIZON) * 1.25

/** How far a wave runs up the sand at time `t`, in scene units: slow sets that come and go, a little out of step along the shore. */
const waveReach = (Y: number, t: number) => 10 + 9 * Math.sin((t / 7) * Math.PI * 2 + Y * 0.03) + 4 * Math.sin((t / 3.1) * Math.PI * 2 + Y * 0.05)

/** A warm tropical lagoon: turquoise shallows, a sandy beach with palms that sway, green peaks and drifting clouds. */
export function lagoonScene(): PixelScene {
  const clouds = puffyClouds(5)
  let hills: Raster | null = null
  let land: Raster | null = null
  let key = ''
  return {
    draw(r, view, colors, minute, t) {
      const c = paletteOf(colors as LagoonColors)
      const now = `${view.w}x${view.h}@${minute}`
      if (!hills || !land || key !== now) {
        hills = new Raster(view.w, view.h)
        land = new Raster(view.w, view.h)
        key = now
        drawRidge(hills, view, { ...FAR, patches: [[c.near, 0.1]] }, c.far, c.skyLow, c.glow)
        drawRidge(hills, view, { ...NEAR, patches: [[c.frondDark, 0.12], [c.nearLit, 0.28]], specks: c.frondDark }, c.near, c.far, c.glow)
        drawLand(land, view, c)
      }
      drawSky(r, view, c, HORIZON, minute, t, clouds)
      r.over(hills)
      drawSea(r, view, c, minute, t)
      r.over(land)
      drawSurf(r, view, c, t)
      // The palms are drawn every frame, so they can sway.
      const sunX = skyBody(minute).x * 1200
      for (const [x, y, height, bend] of PALMS) drawPalm(r, view, c, x, y, height, bend, t, sunX < x + bend)
    }
  }
}

/** The water: flat bands from deep blue far out to bright turquoise in the shallows, their edges slowly moving, with drifting glints. */
function drawSea(r: Raster, view: View, c: C, minute: number, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  const bands: Rgb[] = [c.shallow, mix(c.shallow, c.sea, 0.5), c.sea, mix(c.sea, c.deep, 0.5), c.deep]
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const near = Math.min(1, (Y - HORIZON) / 200)
    const shore = coast(Y)
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x + 0.5)
      const out = Math.max(0, X - shore)
      // Shallow by the beach and in front, deep towards the horizon; slow swells move the edges between the bands.
      const swell = 0.35 * Math.sin(X / 70 + t * 0.5 + Y / 18) + 0.25 * (noise2(X / 120 + t * 0.03, Y / 40, 4) - 0.5)
      const level = (1 - near) * 3.6 + Math.min(1, out / 420) * 1.6 + swell
      r.set(x, y, bands[Math.min(4, Math.max(0, raggedBand(level, x, 12, 0.5)))])
    }
    if (y === top) for (let x = 0; x < r.w; x++) r.blend(x, y, c.light, 0.2)
  }

  // The white line of a reef far out.
  const reef = Math.round(py(view, 632))
  const step = Math.floor(t * 2)
  for (let x = Math.round(px(view, 560)); x < px(view, 920); x++) {
    if (hash(x, reef, step) > 0.35) r.blend(x, reef, c.foam, 0.7)
  }

  SPARKLES.forEach(([x, y, length], i) => {
    const phase = Math.sin((t / 8 + i * 0.23) * Math.PI * 2)
    const amount = 0.25 + 0.3 * (phase + 1)
    const drift = ((t * 4 + i * 37) % 80) - 40
    const row = Math.round(py(view, y))
    const from = Math.round(px(view, x + drift))
    const to = Math.round(px(view, x + drift + length))
    for (let i2 = from; i2 < to; i2++) if (hash(i2, row, Math.floor(t * 1.5) + i) > 0.25) r.blend(i2, row, c.light, amount * 0.4)
  })

  // A glitter on the water under the sun or moon.
  const body = skyBody(minute)
  const sunX = px(view, body.x * 1200)
  const spread = 40 * view.s + 2
  const flicker = Math.floor(t * 3)
  for (let y = top + 1; y < r.h; y++) {
    for (let x = Math.floor(sunX - spread); x <= sunX + spread; x++) {
      const close = 1 - Math.abs(x + 0.5 - sunX) / spread
      if (hash(x, y, flicker) > 1 - close * (body.body === 'sun' ? 0.2 : 0.1) && bayer(x, y) < 0.9) r.blend(x, y, c.light, body.body === 'sun' ? 0.75 : 0.5)
    }
  }
}

/** The land on the left: jungle coming down from the hills, and the beach in front of it. Only drawn when the minute changes. */
function drawLand(layer: Raster, view: View, c: C): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  for (let y = top; y < layer.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = coast(Y)
    const sandFrom = shore - sandWidth(Y)
    for (let x = 0; x < layer.w; x++) {
      const X = unitX(view, x + 0.5)
      if (X > shore) break
      // The edge of the jungle is ragged, as bushes reaching onto the sand.
      const edge = sandFrom + (noise2(X / 30, Y / 12, 8) - 0.5) * 50
      if (X < edge) {
        const n = noise2(X / 14, Y / 8, 9)
        layer.set(x, y, n > 0.68 ? c.frondLit : n > 0.45 ? c.frond : n > 0.25 ? c.near : c.frondDark)
      } else {
        const grain = hash(x, y, 6)
        layer.set(x, y, grain > 0.9 ? mix(c.sand, c.sandShade, 0.5) : grain < 0.05 ? mix(c.sand, c.light, 0.4) : c.sand)
      }
    }
  }
}

/** Waves running up the sand and back: wet sand behind them and a line of foam on their edge. */
function drawSurf(r: Raster, view: View, c: C, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)) + 1)
  const wet = mix(c.sand, c.sandShade, 0.7)
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = Math.round(px(view, coast(Y)))
    const reach = Math.max(1, Math.round(px(view, waveReach(Y, t))))
    // How far the last wave reached: the sand stays wet a little beyond the foam.
    const wetTo = Math.round(px(view, 24))
    for (let x = shore - wetTo; x < shore - reach; x++) r.blend(x, y, wet, 0.6)
    for (let x = shore - reach; x < shore; x++) r.set(x, y, mix(c.shallow, c.foam, 0.35))
    r.set(shore - reach, y, c.foam)
    if (hash(y, 0, Math.floor(t * 2)) > 0.5) r.set(shore - reach + 1, y, c.foam)
  }
}

/** A line of single pixels from one point to another. */
function line(r: Raster, x0: number, y0: number, x1: number, y1: number, color: Rgb): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
  for (let i = 0; i <= steps; i++) r.set(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), color)
}

/** Which way each frond points from the top, in radians (0 is right, up is positive), and how long it is. */
const FRONDS: [number, number][] = [
  [-0.25, 1], [0.35, 0.95], [0.95, 0.8], [1.55, 0.6], [2.2, 0.8], [2.8, 0.95], [3.4, 1], [3.95, 0.7]
]

/**
 * A palm: a slim trunk with rings, curving out over the water, and a crown of drooping fronds that sway in the wind.
 * `bend` is how far the top leans to the right, in scene units. `sunLeft` puts the lit side of the trunk on the left.
 */
function drawPalm(r: Raster, view: View, c: C, x: number, y: number, height: number, bend: number, t: number, sunLeft: boolean): void {
  const bx = px(view, x)
  const by = py(view, y)
  const H = height * view.s
  const sway = windLean(t, x) * Math.max(1, H * 0.035)
  const reach = bend * view.s + sway
  const at = (p: number) => ({ x: bx + reach * p ** 1.7, y: by - H * p })
  const thick = (p: number) => Math.max(1, (16 - 7 * p) * view.s)

  // The trunk, row by row from the ground up.
  for (let j = 0; j <= Math.ceil(H); j++) {
    const p = j / H
    const { x: cx, y: cy } = at(p)
    const half = thick(p) / 2
    const from = Math.round(cx - half)
    const to = Math.round(cx + half)
    const ring = Math.floor(j / Math.max(2, Math.round(10 * view.s))) % 2 === 0
    for (let i = from; i <= to; i++) {
      const shade = sunLeft ? i === to : i === from
      r.set(i, Math.round(cy), shade || ring ? c.trunkDark : c.trunk)
    }
  }

  const crown = at(1)
  const length = H * 0.42
  // Coconuts hang just under the crown.
  const nut = Math.max(1, 5 * view.s)
  for (const dx of [-1.2, 0.4, 1.6]) r.disc(crown.x + dx * nut, crown.y + nut * 1.2, nut, c.trunkDark)

  FRONDS.forEach(([angle, size], i) => {
    const a = angle + windLean(t, x + i * 13) * 0.1
    const long = length * size
    const droop = 0.5 + 0.25 * Math.abs(Math.cos(a))
    const dx = Math.cos(a)
    const dy = -Math.sin(a)
    const point = (u: number) => ({ x: crown.x + dx * u * long, y: crown.y + dy * u * long + droop * u * u * long })
    const steps = Math.max(4, Math.ceil(long))
    for (let k = 1; k <= steps; k++) {
      const u = k / steps
      const p = point(u)
      const q = point(Math.max(0, u - 1 / steps))
      // The way down from the spine, square to it.
      let nx = -(p.y - q.y)
      let ny = p.x - q.x
      if (ny < 0) (nx = -nx), (ny = -ny)
      const norm = Math.hypot(nx, ny) || 1
      nx /= norm
      ny /= norm
      const leaf = Math.max(1, long * 0.24 * Math.sin(Math.PI * Math.min(1, u * 1.1)) * (1 - u * 0.4))
      // Leaflets hang down and a little forward, a shorter row on top.
      const tx = (p.x - q.x) * steps * 0.02
      const ty = (p.y - q.y) * steps * 0.02
      if (k % 2 === 0) line(r, p.x, p.y, p.x + (nx + tx) * leaf, p.y + (ny + ty) * leaf, c.frondDark)
      else line(r, p.x, p.y, p.x + (nx + tx) * leaf * 0.8, p.y + (ny + ty) * leaf * 0.8, c.frond)
      if (k % 3 === 0) line(r, p.x, p.y, p.x - nx * leaf * 0.35, p.y - ny * leaf * 0.35, c.frond)
      r.set(Math.round(p.x), Math.round(p.y), u < 0.75 ? c.frondLit : c.frond)
    }
  })
}
