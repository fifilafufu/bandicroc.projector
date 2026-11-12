import { hash, seeded, type Rgb } from '../../../shared/pixel'
import { skyBody, starsShown } from '../../../shared/zen'
import { mix, px, py, unitY, type Palette, type Raster, type View } from './raster'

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

/** How far down the cloud each pixel is, from 0 (its lit top) to 1 (its shaded underside); below 0 is no cloud. */
interface CloudMask {
  w: number
  h: number
  left: number
  top: number
  cells: Float32Array
}

function maskOf(cloud: Cloud, s: number): CloudMask {
  const left = Math.floor(Math.min(...cloud.puffs.map((p) => (p.x - p.rx) * s))) - 1
  const right = Math.ceil(Math.max(...cloud.puffs.map((p) => (p.x + p.rx) * s))) + 1
  const top = Math.floor(Math.min(...cloud.puffs.map((p) => (p.y - p.ry) * s))) - 1
  const bottom = Math.ceil(Math.max(...cloud.puffs.map((p) => (p.y + p.ry) * s))) + 1
  const w = right - left
  const h = bottom - top
  const cells = new Float32Array(w * h).fill(-1)
  for (let i = 0; i < w; i++) {
    const x = (left + i + 0.5) / s
    const solid = (j: number) => {
      const y = (top + j + 0.5) / s
      // Flat along the bottom, like a real cloud.
      if (cloud.flatBelow !== undefined && y > cloud.flatBelow) return false
      return cloud.puffs.some((p) => ((x - p.x) / p.rx) ** 2 + ((y - p.y) / p.ry) ** 2 <= 1)
    }
    // Each run of cloud down this column is shaded from its top to its bottom, so every billow is lit on top.
    for (let j = 0; j < h; j++) {
      if (!solid(j)) continue
      let end = j
      while (end + 1 < h && solid(end + 1)) end++
      for (let k = j; k <= end; k++) cells[k * w + i] = end === j ? 0.5 : (k - j) / (end - j)
      j = end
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
 * the stars, the sun or moon, and the clouds drifting by.
 */
export function drawSky(r: Raster, view: View, pal: Palette<SkyKey>, horizon: number, minute: number, t: number, clouds: Cloud[]): void {
  // The top starts a little towards the horizon colour, so the bands sit close together in value.
  const top = mix(pal.skyTop, pal.skyLow, 0.18)
  const at = (u: number): Rgb => {
    const base = mix(top, pal.skyLow, Math.pow(u, 1.4))
    return u > 0.72 ? mix(base, pal.glow, ((u - 0.72) / 0.28) * 0.7) : base
  }
  // One smooth wash from the top down to the horizon, as painted.
  for (let y = 0; y < r.h; y++) {
    const color = at(Math.min(1, Math.max(0, unitY(view, y + 0.5) / horizon)))
    for (let x = 0; x < r.w; x++) r.set(x, y, color)
  }

  const stars = starsShown(minute)
  if (stars > 0) {
    for (const star of STARS) {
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

  const { body, x, y } = skyBody(minute)
  const cx = px(view, x * 1200)
  const cy = py(view, y * 800)
  if (body === 'sun') {
    const R = Math.max(3, 40 * view.s)
    for (let j = Math.floor(cy - R * 3); j <= cy + R * 3; j++) {
      for (let i = Math.floor(cx - R * 3); i <= cx + R * 3; i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R
        // A soft glow that fades out smoothly.
        if (d < 3) r.blend(i, j, pal.halo, 0.6 * (1 - Math.max(0, d - 1) / 2) ** 2)
      }
    }
    r.disc(cx, cy, R, pal.light)
  } else {
    const R = Math.max(3, 30 * view.s)
    for (let j = Math.floor(cy - R * 2.4); j <= cy + R * 2.4; j++) {
      for (let i = Math.floor(cx - R * 2.4); i <= cx + R * 2.4; i++) {
        const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cy) / R
        if (d < 2.4) r.blend(i, j, pal.halo, 0.25 * (1 - Math.max(0, d - 1) / 1.4) ** 2)
      }
    }
    const bx = cx + R * 0.42
    const by = cy - R * 0.25
    r.disc(cx, cy, R, pal.light, (i, j) => Math.hypot(i + 0.5 - bx, j + 0.5 - by) < R * 0.86)
  }

  // Lit on top, shading smoothly into the underside.
  const shade = (f: number): Rgb => (f < 0.45 ? mix(pal.cloudLit, pal.cloud, f / 0.45) : mix(pal.cloud, pal.cloudShade, ((f - 0.45) / 0.55) * 0.8))
  for (const cloud of clouds) {
    const mask = cloudMask(cloud, view.s)
    const along = (((t / cloud.seconds + cloud.start) % 1) + 1) % 1
    const left = Math.round(px(view, -300 + along * 1800)) + mask.left
    const top = Math.round(py(view, cloud.y)) + mask.top
    for (let j = 0; j < mask.h; j++) {
      for (let i = 0; i < mask.w; i++) {
        const cell = mask.cells[j * mask.w + i]
        if (cell >= 0) r.set(left + i, top + j, shade(cell))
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
