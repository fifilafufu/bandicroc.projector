import { bayer, dabs, hash, noise2, toneOf, type Rgb } from '../../../shared/pixel'
import type { LagoonColors } from '../../../shared/zen'
import { skyBody, sunShown } from '../../../shared/zen'
import { paintRidge, type Ridge } from './land'
import { mix, paletteOf, px, py, Raster, unitX, unitY, type Palette, type View } from './raster'
import type { PixelScene } from './scene'
import { drawSky, puffyClouds, windLean } from './sky'

type C = Palette<keyof LagoonColors>

/** Where the sea meets the sky. */
const HORIZON = 600

/** A green headland in the far left corner, dropping into the sea, so the rest of the horizon is open water. */
const FAR: Ridge = { base: 640, rise: 16, span: 180, seed: 61, fog: 0.4, tilt: 260, tiltSpan: 520 }
const NEAR: Ridge = { base: 640, rise: 12, span: 120, seed: 73, fog: 0.3, tilt: 130, tiltSpan: 300 }

/** Palms on the beach: where the trunk stands, how tall, and how far its top leans out over the water, in scene units. */
const PALMS: [number, number, number, number][] = [
  [150, 702, 230, 90],
  [238, 716, 180, 55]
]

/** Lines of light on the water: x, y and length in scene units. They drift slowly. */
const SPARKLES: [number, number, number][] = [
  [620, 640, 70], [820, 628, 110], [1000, 650, 80], [700, 690, 120], [940, 700, 90], [580, 730, 100], [1100, 720, 70], [800, 760, 140], [640, 785, 80]
]

/** The waterline: beach left of it, water right of it. It starts under the headland and sweeps out wide towards the front. */
function coast(Y: number): number {
  const u = Math.max(0, (Y - HORIZON) / 200)
  return 140 + 620 * u ** 1.15
}

/** Where the bit of jungle at the foot of the headland gives way to sand, with a bushy, clustered edge. */
const jungleEdge = (X: number, Y: number) => 150 - (Y - HORIZON) * 1.1 + (noise2(X / 90, Y / 40, 8) - 0.5) * 30 + (dabs(X / 20, Y / 10, 8) - 0.5) * 16

/** How far a wave runs up the sand at time `t`, in scene units: slow sets that come and go, a little out of step along the shore. */
const waveReach = (Y: number, t: number) => 10 + 9 * Math.sin((t / 7) * Math.PI * 2 + Y * 0.03) + 4 * Math.sin((t / 3.1) * Math.PI * 2 + Y * 0.05)

/**
 * A warm tropical lagoon, painted in clusters of a few tones like dabs of paint: turquoise shallows, a sandy beach with
 * palms that sway and cast dappled shade, green peaks and drifting clouds.
 */
export function lagoonScene(): PixelScene {
  const clouds = puffyClouds(5)
  let hills: Raster | null = null
  let land: Raster | null = null
  let sand: Uint8Array | null = null
  let key = ''
  return {
    draw(r, view, colors, minute, t) {
      const c = paletteOf(colors as LagoonColors)
      const now = `${view.w}x${view.h}@${minute}`
      if (!hills || !land || !sand || key !== now) {
        hills = new Raster(view.w, view.h)
        land = new Raster(view.w, view.h)
        sand = new Uint8Array(view.w * view.h)
        key = now
        // Hazy and blue-green with distance, so the palms in front stand apart from them.
        paintRidge(hills, view, FAR, [0.55, 0.42, 0.3, 0.18].map((haze) => mix(c.far, c.skyLow, haze)), c.skyLow, [80, 36])
        paintRidge(hills, view, NEAR, [0.5, 0.36, 0.24, 0.12].map((haze, i) => mix([c.frondDark, c.near, c.near, c.nearLit][i], c.far, haze)), c.far, [56, 26])
        drawLand(land, sand, view, c)
      }
      drawSky(r, view, c, HORIZON, minute, t, clouds)
      r.over(hills)
      drawSea(r, view, c, minute, t)
      r.over(land)
      drawSurf(r, view, c, t)
      const sunX = skyBody(minute).x * 1200
      drawShade(r, sand, view, c, minute, t, sunX)
      // The palms are drawn every frame, so they can sway.
      for (const [x, y, height, bend] of PALMS) drawPalm(r, view, c, x, y, height, bend, t, sunX < x + bend)
    }
  }
}

/**
 * The water in four tones, by depth: clear sandy shallows along the beach, bright turquoise, then blue further out and
 * deep blue at the horizon, with big dark patches of seagrass in the middle. Light lines of the wave crests roll in.
 */
function drawSea(r: Raster, view: View, c: C, minute: number, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  const sandy = mix(c.shallow, c.sand, 0.45)
  const grass = mix(c.sea, c.deep, 0.65)
  const crestTone = mix(c.shallow, c.foam, 0.4)
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const near = Math.min(1, (Y - HORIZON) / 200)
    const shore = coast(Y)
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x + 0.5)
      const out = Math.max(0, X - shore)
      // Ragged where two depths meet, as in the koi pond.
      const depth = out / 900 + (1 - near) * 0.72 + (noise2(x / 5, y / 2, 13) - 0.5) * 0.06
      let color = depth < 0.07 ? sandy : depth < 0.42 ? c.shallow : depth < 0.82 ? c.sea : c.deep
      if (depth > 0.2 && depth < 0.8 && noise2(X / 150, Y / 40, 4) + (noise2(x / 4, y / 2, 15) - 0.5) * 0.05 < 0.38) color = grass
      // Wave crests rolling in towards the beach.
      if (near > 0.3 && depth < 0.6 && Math.sin(Y / 8 - t * 0.9 + X / 220) > 0.93 && noise2(X / 30, Y / 6, 16) > 0.45) color = crestTone
      r.set(x, y, color)
    }
    if (y === top) for (let x = 0; x < r.w; x++) r.blend(x, y, c.light, 0.2)
  }

  // The white line of a reef far out.
  const reef = Math.round(py(view, 622))
  const step = Math.floor(t * 2)
  for (let x = Math.round(px(view, 420)); x < px(view, 820); x++) {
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

/**
 * A little jungle at the foot of the headland, and the wide beach: the tones follow the light, paler and drier further
 * from the water, shaded where the jungle meets it. Marks which pixels are sand, for the palm shade.
 */
function drawLand(layer: Raster, sand: Uint8Array, view: View, c: C): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)))
  const jungle = [mix(c.frondDark, c.trunkDark, 0.2), c.frondDark, c.near, c.frond]
  const beach = [mix(c.sandShade, c.frondDark, 0.15), c.sandShade, c.sand, mix(c.sand, c.light, 0.35)]
  for (let y = top; y < layer.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = coast(Y)
    for (let x = 0; x < layer.w; x++) {
      const X = unitX(view, x + 0.5)
      if (X > shore) break
      const edge = jungleEdge(X, Y)
      if (X < edge) {
        const light = 0.65 - Math.max(0, 1 - (edge - X) / 40) * 0.45
        layer.set(x, y, jungle[toneOf(light, dabs(X / 30, Y / 16, 31), 0.3, 4)])
      } else {
        const dry = Math.min(1, (shore - X) / 240)
        const light = 0.42 + dry * 0.5 - Math.max(0, 1 - (X - edge) / 50) * 0.4
        layer.set(x, y, beach[toneOf(light, dabs(X / 90, Y / 12, 33), 0.25, 4)])
        sand[y * layer.w + x] = 1
      }
    }
  }
}

/** Waves running up the sand and back: wet sand behind them and a line of foam on their edge. */
function drawSurf(r: Raster, view: View, c: C, t: number): void {
  const top = Math.max(0, Math.round(py(view, HORIZON)) + 1)
  const wet = mix(c.sand, c.sandShade, 0.75)
  const wash = mix(c.shallow, c.foam, 0.45)
  const wetTo = Math.round(px(view, 24))
  for (let y = top; y < r.h; y++) {
    const Y = unitY(view, y + 0.5)
    const shore = Math.round(px(view, coast(Y)))
    const reach = Math.max(1, Math.round(px(view, waveReach(Y, t))))
    // How far the last wave reached: the sand stays wet a little beyond the foam.
    for (let x = shore - wetTo; x < shore - reach; x++) r.set(x, y, wet)
    for (let x = shore - reach; x < shore; x++) r.set(x, y, wash)
    r.set(shore - reach, y, c.foam)
    r.set(shore - reach + 1, y, c.foam)
  }
}

/**
 * The shade of the palms on the sand, thrown away from the sun, with dapples of light coming through the fronds
 * that shift as they sway. It fades with the sun and is gone at night.
 */
function drawShade(r: Raster, sand: Uint8Array, view: View, c: C, minute: number, t: number, sunX: number): void {
  const sun = sunShown(minute)
  if (sun < 0.3) return
  const shade = mix(c.sandShade, c.frondDark, 0.32)
  for (const [x, y, height, bend] of PALMS) {
    const away = sunX < x + bend ? 1 : -1
    const cx = x + bend * 0.45 + away * height * 0.1
    const cy = y - 22
    const rx = height * 0.38
    const ry = height * 0.09
    const sway = windLean(t, x) * 10
    for (let j = Math.floor(py(view, cy - ry)); j <= py(view, cy + ry); j++) {
      for (let i = Math.floor(px(view, cx - rx)); i <= px(view, cx + rx); i++) {
        if (!r.inside(i, j) || !sand[j * r.w + i]) continue
        const X = unitX(view, i + 0.5)
        const Y = unitY(view, j + 0.5)
        const d = ((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2
        if (d > 1) continue
        // Light comes through in clusters, more of it towards the edge of the shade.
        if (dabs((X + sway) / 16, Y / 5, x) > 0.38 + (1 - d) * 0.3) continue
        r.set(i, j, shade)
      }
    }
  }
}

/** Which way each frond points from the top, in radians (0 is right, up is positive), and how long it is. */
const FRONDS: [number, number][] = [
  [-0.25, 1], [0.35, 0.95], [0.95, 0.8], [1.55, 0.6], [2.2, 0.8], [2.8, 0.95], [3.4, 1], [3.95, 0.7]
]

/** A stroke from one point to another, coloured pixel by pixel by `paint`, given how far along the stroke it is. */
function stroke(r: Raster, x0: number, y0: number, x1: number, y1: number, paint: (x: number, y: number, along: number) => Rgb): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps)
    const y = Math.round(y0 + ((y1 - y0) * i) / steps)
    r.set(x, y, paint(x, y, i / steps))
  }
}

/**
 * A palm in clusters of paint: a trunk in three tones, lit on the side of the sun with patches of light, and a crown
 * of solid drooping fronds, lit along the top and shaded underneath, with leafy edges, that sway in the wind.
 * `bend` is how far the top leans to the right, in scene units. `sunLeft` puts the lit side on the left.
 */
function drawPalm(r: Raster, view: View, c: C, x: number, y: number, height: number, bend: number, t: number, sunLeft: boolean): void {
  const bx = px(view, x)
  const by = py(view, y)
  const H = height * view.s
  const sway = windLean(t, x) * Math.max(1, H * 0.035)
  const reach = bend * view.s + sway
  const at = (p: number) => ({ x: bx + reach * p ** 1.7, y: by - H * p })
  const thick = (p: number) => Math.max(1, (16 - 7 * p) * view.s)
  const bark = [c.trunkDark, c.trunk, mix(c.trunk, c.light, 0.3)]

  for (let j = 0; j <= Math.ceil(H); j++) {
    const p = j / H
    const { x: cx, y: cy } = at(p)
    const half = thick(p) / 2
    const from = Math.round(cx - half)
    const to = Math.round(cx + half)
    for (let i = from; i <= to; i++) {
      const across = to === from ? 0.5 : (i - from) / (to - from)
      const light = sunLeft ? 1 - across : across
      r.set(i, Math.round(cy), bark[toneOf(light * 0.9, dabs(i / 1.5, (by - cy) / 3, x), 0.35, 3)])
    }
  }

  const crown = at(1)
  const length = H * 0.42
  // Coconuts hang just under the crown.
  const nut = Math.max(1, 5 * view.s)
  for (const dx of [-1.2, 0.4, 1.6]) r.disc(crown.x + dx * nut, crown.y + nut * 1.2, nut, c.trunkDark)

  const leaves = [mix(c.frondDark, c.trunkDark, 0.3), c.frondDark, c.frond, c.frondLit]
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
      // Widest a third of the way out, tapering to a point, with a leafy edge in clusters.
      const leafy = 0.7 + 0.5 * dabs(k / (steps / 9), i, 51)
      const leaf = Math.max(1, long * 0.2 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * leafy)
      const paint = (side: number) => (px2: number, py2: number, along: number) => leaves[toneOf(0.8 - along * 0.55 * side - u * 0.25, dabs(px2 / 3, py2 / 3, 52 + i), 0.3, 4)]
      stroke(r, p.x, p.y, p.x + nx * leaf, p.y + ny * leaf, paint(1))
      stroke(r, p.x, p.y, p.x - nx * leaf * 0.35, p.y - ny * leaf * 0.35, paint(-0.3))
    }
  })
}
