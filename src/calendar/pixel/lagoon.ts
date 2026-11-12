import { bayer, hash, noise2, type Rgb } from '../../../shared/pixel'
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
const NEAR: Ridge = { base: 590, rise: 34, span: 160, seed: 73, fog: 0.35, tilt: 120 }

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

/** A warm tropical lagoon, painted in soft washes: turquoise shallows, a sandy beach with palms that sway, green peaks and drifting clouds. */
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
        drawRidge(hills, view, { ...FAR, patches: [[c.near, 0.3]] }, c.far, c.skyLow, c.glow)
        drawRidge(hills, view, { ...NEAR, patches: [[c.nearLit, 0.3]], specks: c.frondDark }, c.near, c.far, c.glow)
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

/** The water: one smooth wash from deep blue far out to bright turquoise in the shallows, with soft wave lines rolling in, and drifting glints. */
function drawSea(r: Raster, view: View, c: C, minute: number, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const near = Math.min(1, (Y - HORIZON) / 200)
    const shore = coast(Y)
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x + 0.5)
      const out = Math.max(0, X - shore)
      // 0 is the shallows by the beach and in front, 1 the deep water towards the horizon.
      const deep = Math.min(1, Math.max(0, (1 - near) * 0.8 + Math.min(1, out / 500) * 0.4 - 0.1))
      let color = deep < 0.5 ? mix(c.shallow, c.sea, deep / 0.5) : mix(c.sea, c.deep, (deep - 0.5) / 0.5)
      // Wave lines, roughly along the shore, rolling slowly in: a soft lighter streak on each crest.
      const crest = Math.sin(Y / 9 - t * 0.9 + X / 160 + Math.sin(X / 90) * 0.8)
      if (crest > 0.8) color = mix(color, c.foam, ((crest - 0.8) / 0.2) * 0.3 * near)
      r.set(x, y, color)
    }
    if (y === top) for (let x = 0; x < r.w; x++) r.blend(x, y, c.light, 0.2)
  }

  // The white line of a reef far out, in soft dabs.
  const reef = Math.round(py(view, 632))
  const step = Math.floor(t * 2)
  for (let x = Math.round(px(view, 560)); x < px(view, 920); x++) {
    if (hash(x, reef, step) > 0.35) r.blend(x, reef, c.foam, 0.6)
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

/** The land on the left, painted in masses: jungle coming down from the hills, and the beach in front of it. Only drawn when the minute changes. */
function drawLand(layer: Raster, view: View, c: C): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  for (let y = top; y < layer.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = coast(Y)
    const sandFrom = shore - sandWidth(Y)
    for (let x = 0; x < layer.w; x++) {
      const X = unitX(view, x + 0.5)
      if (X > shore) break
      // The edge of the jungle swings gently, as bushes reaching onto the sand.
      const edge = sandFrom + (noise2(X / 140, Y / 50, 8) - 0.5) * 60
      if (X < edge) {
        // Lit on its upper slopes, a slow drift of greens, darker where it meets the sand.
        const drift = noise2(X / 200, Y / 90, 9)
        let green = mix(c.frond, c.nearLit, Math.max(0, drift - 0.4) * 1.2)
        green = mix(green, c.frondDark, Math.min(1, (Y - HORIZON) / 220) * 0.5)
        green = mix(green, c.frondDark, Math.max(0, 1 - (edge - X) / 40) * 0.45)
        layer.set(x, y, green)
      } else {
        // Paler by the water, warmer and shaded under the jungle.
        const fromWater = Math.min(1, (shore - X) / Math.max(1, shore - edge))
        layer.set(x, y, mix(mix(c.sand, c.light, (1 - fromWater) * 0.15), c.sandShade, fromWater * fromWater * 0.6))
      }
    }
  }
}

/** Waves running up the sand and back: wet sand behind them, and foam that fades out towards the water. */
function drawSurf(r: Raster, view: View, c: C, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)) + 1)
  const wet = mix(c.sand, c.sandShade, 0.7)
  const wetTo = Math.round(px(view, 24))
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = Math.round(px(view, coast(Y)))
    const reach = Math.max(1, Math.round(px(view, waveReach(Y, t))))
    // How far the last wave reached: the sand stays wet a little beyond the foam.
    for (let x = shore - wetTo; x < shore - reach; x++) r.blend(x, y, wet, (0.6 * (x - (shore - wetTo))) / Math.max(1, wetTo - reach))
    for (let x = shore - reach; x < shore + reach; x++) r.blend(x, y, c.foam, 0.85 * (1 - (x - (shore - reach)) / (2 * reach)) ** 1.5)
  }
}

/** Which way each frond points from the top, in radians (0 is right, up is positive), and how long it is. */
const FRONDS: [number, number][] = [
  [-0.25, 1], [0.35, 0.95], [0.95, 0.8], [1.55, 0.6], [2.2, 0.8], [2.8, 0.95], [3.4, 1], [3.95, 0.7]
]

/** A stroke of paint from one point to another, shading from one colour to the other. */
function stroke(r: Raster, x0: number, y0: number, x1: number, y1: number, from: Rgb, to: Rgb): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
  for (let i = 0; i <= steps; i++) r.set(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), mix(from, to, i / steps))
}

/**
 * A palm, painted: a slim trunk shaded from its lit side to its dark side, curving out over the water, and a crown
 * of solid drooping fronds, lit along the spine and darkening to their tips, that sway in the wind.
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

  for (let j = 0; j <= Math.ceil(H); j++) {
    const p = j / H
    const { x: cx, y: cy } = at(p)
    const half = thick(p) / 2
    const from = Math.round(cx - half)
    const to = Math.round(cx + half)
    for (let i = from; i <= to; i++) {
      const across = to === from ? 0.5 : (i - from) / (to - from)
      r.set(i, Math.round(cy), mix(c.trunk, c.trunkDark, sunLeft ? across : 1 - across))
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
    // Twice as many strokes as pixels along the spine, so the frond is solid.
    const steps = Math.max(8, Math.ceil(long * 2))
    for (let k = 1; k <= steps; k++) {
      const u = k / steps
      const p = point(u)
      const q = point(Math.max(0, u - 1 / steps))
      let nx = -(p.y - q.y)
      let ny = p.x - q.x
      if (ny < 0) (nx = -nx), (ny = -ny)
      const norm = Math.hypot(nx, ny) || 1
      nx /= norm
      ny /= norm
      // Widest a third of the way out, tapering to a point; the leaves hang mostly below the spine.
      const leaf = Math.max(1, long * 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)))
      stroke(r, p.x, p.y, p.x + nx * leaf, p.y + ny * leaf, c.frond, mix(c.frond, c.frondDark, 0.4 + 0.6 * u))
      stroke(r, p.x, p.y, p.x - nx * leaf * 0.35, p.y - ny * leaf * 0.35, c.frond, mix(c.frond, c.frondLit, 0.5))
      r.set(Math.round(p.x), Math.round(p.y), mix(c.frondLit, c.frond, u))
    }
  })
}
