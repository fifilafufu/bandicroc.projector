import { hash, raggedBand, seeded, type Rgb } from '../../../shared/pixel'
import { starsShown, sunShown, type SkyBodies } from '../../../shared/zen'
import { mix, px, py, repeats, sceneSpan, unitY, type Palette, type Raster, type View } from './raster'

export type SkyKey = 'skyTop' | 'skyLow' | 'glow' | 'light' | 'halo' | 'cloud' | 'cloudLit' | 'cloudShade' | 'star'

/** One soft blob of a cloud, in scene units from the cloud's middle. */
interface Puff {
  x: number
  y: number
  rx: number
  ry: number
}

export interface Cloud {
  puffs: Puff[]
  /** Height of its middle, in scene units. */
  y: number
  /** How long one crossing takes. */
  seconds: number
  /** Where it is at the start, from 0 up to 1 of the crossing. */
  start: number
  /** Cut off flat below this, in scene units from its middle. */
  flatBelow?: number
}

/** Puffy clouds, as over the lake. */
export function puffyClouds(seed: number): Cloud[] {
  const random = seeded(seed)
  return [
    { y: 450, scale: 1, seconds: 170, start: 0.2 },
    { y: 400, scale: 0.65, seconds: 230, start: 0.62 },
    { y: 488, scale: 0.55, seconds: 280, start: 0.85 },
    { y: 330, scale: 0.8, seconds: 205, start: 0.45 }
  ].map(({ y, scale, seconds, start }) => {
    const puffs: Puff[] = [{ x: 0, y: 0, rx: 125 * scale, ry: 18 * scale }]
    for (let i = 0; i < 5; i++) {
      const x = (random() - 0.5) * 170 * scale
      const r = (22 + random() * 26) * scale
      puffs.push({ x, y: -r * 0.55, rx: r * 1.3, ry: r })
    }
    return { puffs, y, seconds, start, flatBelow: 6 * scale }
  })
}

/** Long, thin bands of cloud, as in a mountain sky. */
export function streakyClouds(seed: number): Cloud[] {
  const random = seeded(seed)
  return [
    { y: 300, length: 900, thick: 26, seconds: 300, start: 0.15 },
    { y: 360, length: 1250, thick: 20, seconds: 260, start: 0.5 },
    { y: 405, length: 700, thick: 13, seconds: 220, start: 0.8 },
    { y: 440, length: 1000, thick: 8, seconds: 190, start: 0.35 },
    { y: 205, length: 560, thick: 14, seconds: 340, start: 0.7 }
  ].map(({ y, length, thick, seconds, start }) => {
    const puffs: Puff[] = []
    const count = Math.round(length / 60)
    for (let i = 0; i < count; i++) {
      const along = (i / (count - 1) - 0.5) * length
      // Thicker in the middle, frayed at the ends, and a little slanted.
      const body = Math.sin((Math.PI * i) / (count - 1))
      puffs.push({ x: along, y: -along * 0.04 + (random() - 0.5) * thick * 0.8, rx: 50 + random() * 70, ry: thick * (0.35 + body * 0.75) * (0.6 + random() * 0.8) })
    }
    return { puffs, y, seconds, start }
  })
}

/** 0 nothing, 1 shaded underside, 2 cloud, 3 lit top, 4 softly lit, 5 softly shaded. */
interface CloudMask {
  w: number
  h: number
  left: number
  top: number
  cells: Uint8Array
}

function maskOf(cloud: Cloud, s: number): CloudMask {
  const left = Math.floor(Math.min(...cloud.puffs.map((p) => (p.x - p.rx) * s))) - 1
  const right = Math.ceil(Math.max(...cloud.puffs.map((p) => (p.x + p.rx) * s))) + 1
  const top = Math.floor(Math.min(...cloud.puffs.map((p) => (p.y - p.ry) * s))) - 1
  const bottom = Math.ceil(Math.max(...cloud.puffs.map((p) => (p.y + p.ry) * s))) + 1
  const w = right - left
  const h = bottom - top
  const solid = new Uint8Array(w * h)
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = (left + i + 0.5) / s
      const y = (top + j + 0.5) / s
      // Flat along the bottom, like a real cloud.
      if (cloud.flatBelow !== undefined && y > cloud.flatBelow) continue
      if (cloud.puffs.some((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 <= 1)) solid[j * w + i] = 1
    }
  }
  const cells = new Uint8Array(w * h)
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && solid[j * w + i] === 1
  // How far each pixel is from the top and the bottom of the cloud, for a few close shades in steps.
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (!at(i, j)) continue
      let fromTop = 0
      while (fromTop < 4 && at(i, j - fromTop - 1)) fromTop++
      let fromBottom = 0
      while (fromBottom < 4 && at(i, j + fromBottom + 1)) fromBottom++
      const step = hash(Math.floor(i / 2), 0, 3) < 0.5 ? 1 : 2
      cells[j * w + i] = fromTop === 0 ? 3 : fromTop <= step ? 4 : fromBottom === 0 ? 1 : fromBottom <= step ? 5 : 2
    }
  }
  return { w, h, left, top, cells }
}

const masks = new WeakMap<Cloud, { s: number; mask: CloudMask }>()

function cloudMask(cloud: Cloud, s: number): CloudMask {
  const cached = masks.get(cloud)
  if (cached && cached.s === s) return cached.mask
  const mask = maskOf(cloud, s)
  masks.set(cloud, { s, mask })
  return mask
}

const STARS = (() => {
  const random = seeded(7)
  return Array.from({ length: 70 }, () => ({ x: random() * 1200, y: random() * 470, bright: random() < 0.15, phase: random() * 7 }))
})()

/**
 * The sky from the top down to the horizon (and on behind the land): flat bands of close colours with ragged edges,
 * the stars, the sun and the real moon, and the clouds drifting by.
 */
export function drawSky(r: Raster, view: View, pal: Palette<SkyKey>, horizon: number, minute: number, t: number, clouds: Cloud[], sky: SkyBodies): void {
  const BANDS = 8
  // The top starts a little towards the horizon colour, so the bands sit close together in value.
  const top = mix(pal.skyTop, pal.skyLow, 0.18)
  const at = (u: number): Rgb => {
    const base = mix(top, pal.skyLow, Math.pow(u, 1.4))
    return u > 0.72 ? mix(base, pal.glow, ((u - 0.72) / 0.28) * 0.7) : base
  }
  const bands = Array.from({ length: BANDS + 2 }, (_, k) => at(Math.min(1, k / BANDS)))
  for (let y = 0; y < r.h; y++) {
    const v = Math.min(1, Math.max(0, unitY(view, y + 0.5) / horizon)) * BANDS
    for (let x = 0; x < r.w; x++) r.set(x, y, bands[Math.min(BANDS + 1, Math.max(0, raggedBand(v, x, 31, 0.3)))])
  }

  const stars = starsShown(minute)
  if (stars > 0) {
    for (const star of STARS.flatMap((s) => repeats(view).map((dx) => ({ ...s, x: s.x + dx })))) {
      const twinkle = 0.55 + 0.45 * Math.sin((t / 7 + star.phase) * Math.PI * 2)
      const amount = stars * twinkle
      const x = Math.round(px(view, star.x))
      const y = Math.round(py(view, star.y))
      r.blend(x, y, pal.star, amount)
      if (star.bright) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) r.blend(x + dx, y + dy, pal.star, amount * 0.45)
      }
    }
  }

  if (sky.sun) {
    const cx = px(view, sky.sun.x * sceneSpan(view))
    const cy = py(view, sky.sun.y * 800)
    const R = Math.max(3, 40 * view.s)
    for (let j = Math.floor(cy - R * 3); j <= cy + R * 3; j++) {
      for (let i = Math.floor(cx - R * 3); i <= cx + R * 3; i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R
        // Solid rings of light, fainter outwards, as in pixel art.
        if (d < 1.4) r.blend(i, j, pal.halo, 0.55)
        else if (d < 2) r.blend(i, j, pal.halo, 0.28)
        else if (d < 2.7) r.blend(i, j, pal.halo, 0.12)
      }
    }
    r.disc(cx, cy, R, pal.light)
    // A faint ring of light around it, as through a camera.
    r.ring(cx, cy, R * 3.6, pal.halo, 0.22)
  }
  // Over the sun's glow, so a day moon a quarter of the sky away still shows.
  if (sky.moon) drawMoon(r, view, pal, sky.moon, sunShown(minute))

  // Close shades: the rims only lean towards the light and the shade.
  const shades = [pal.cloud, mix(pal.cloud, pal.cloudShade, 0.6), pal.cloud, mix(pal.cloud, pal.cloudLit, 0.75), mix(pal.cloud, pal.cloudLit, 0.38), mix(pal.cloud, pal.cloudShade, 0.3)]
  for (const cloud of clouds) {
    const mask = cloudMask(cloud, view.s)
    const along = (((t / cloud.seconds + cloud.start) % 1) + 1) % 1
    const left = Math.round(px(view, -300 + along * (sceneSpan(view) + 600))) + mask.left
    const top = Math.round(py(view, cloud.y)) + mask.top
    for (let j = 0; j < mask.h; j++) {
      for (let i = 0; i < mask.w; i++) {
        const cell = mask.cells[j * mask.w + i]
        if (cell) r.set(left + i, top + j, shades[cell])
      }
    }
  }
}

/**
 * How far a tree's top leans in the wind at time `t`, from -1 to 1: a slow sway with a quicker shiver on top,
 * stronger in gusts that come and go. Each tree has its own `seed`, so they don't move in step.
 */
export function windLean(t: number, seed: number): number {
  const phase = hash(seed, 0, 91) * 10
  const gust = 0.55 + 0.45 * Math.sin((t / 17 + phase * 0.1) * Math.PI * 2)
  return gust * (0.75 * Math.sin((t / 6.5 + phase) * Math.PI * 2) + 0.25 * Math.sin((t / 2.3 + phase * 1.7) * Math.PI * 2))
}

/**
 * A dark spruce: tiers of drooping branches that get wider towards the ground, with a faint rim of light on the side of the sun.
 * `lean` moves the top this many pixels sideways, less and less towards the trunk, as when it sways.
 */
export function drawSpruce(r: Raster, x0: number, base: number, height: number, width: number, body: Rgb, rim: Rgb, sunLeft: boolean, seed: number, lean = 0): void {
  const top = base - height
  const tiers = Math.max(4, Math.round(height / 7))
  for (let y = Math.floor(top); y < base; y++) {
    const p = (y - top) / height
    const x = x0 + Math.round(lean * (1 - p) ** 2)
    const f = (p * tiers) % 1
    let half = width * Math.pow(p, 0.95) * (0.35 + 0.65 * f)
    half += (hash(y, seed, 3) - 0.5) * 1.2
    if (p > 0.94) half = Math.max(half * 0.3, 0.6)
    const from = Math.round(x - half)
    const to = Math.round(x + half)
    for (let i = from; i <= to; i++) r.set(i, y, body)
    if (to - from >= 2 && f > 0.55) r.set(sunLeft ? from : to, y, rim)
  }
}

/** Darker seas on the moon's face, as parts of its radius: x, y and size. */
const MARIA: [number, number, number][] = [[-0.28, -0.3, 0.3], [0.22, -0.05, 0.26], [-0.05, 0.38, 0.2], [0.38, 0.4, 0.14]]

/**
 * The moon in its real phase: lit from the side `litRight` says, the terminator an ellipse across the disc, the dark
 * part a faint earthshine that hides the stars behind it. By day (`day` 1) it's a pale ghost without a halo.
 */
function drawMoon(r: Raster, view: View, pal: Palette<SkyKey>, moon: NonNullable<SkyBodies['moon']>, day: number): void {
  const cx = px(view, moon.x * sceneSpan(view))
  const cy = py(view, moon.y * 800)
  const R = Math.max(3, 30 * view.s)
  const night = 1 - day
  const glow = night * moon.lit
  if (glow > 0) {
    for (let j = Math.floor(cy - R * 2.4); j <= cy + R * 2.4; j++) {
      for (let i = Math.floor(cx - R * 2.4); i <= cx + R * 2.4; i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R
        if (d < 1.6) r.blend(i, j, pal.halo, 0.2 * glow)
        else if (d < 2.4) r.blend(i, j, pal.halo, 0.08 * glow)
      }
    }
  }
  const shown = 0.4 + 0.6 * night
  const sea = mix(pal.light, pal.halo, 0.3)
  const dark = mix(pal.skyTop, pal.light, 0.1)
  // How far the terminator sits from the middle: +1 nothing lit, 0 half, −1 full.
  const edge = 1 - 2 * moon.lit
  for (let j = Math.floor(cy - R); j <= cy + R; j++) {
    for (let i = Math.floor(cx - R); i <= cx + R; i++) {
      const nx = (i + 0.5 - cx) / R
      const ny = (j + 0.5 - cy) / R
      if (nx * nx + ny * ny > 1) continue
      const across = moon.litRight ? nx : -nx
      if (across >= edge * Math.sqrt(1 - ny * ny)) {
        const inSea = MARIA.some(([x, y, size]) => Math.hypot(nx - x, ny - y) < size)
        r.blend(i, j, inSea ? sea : pal.light, shown)
      } else r.blend(i, j, dark, 0.7 * night)
    }
  }
}
