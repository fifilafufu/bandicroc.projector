import { contrast } from './colors'

/** Small helpers for the pixel-art zen scenes: colours as numbers, blending between keyframes, dithering and noise. */

export type Rgb = [number, number, number]

export function hexRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1, 7), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`
}

/** `a` blended towards `b`: 0 is `a`, 1 is `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const x = hexRgb(a)
  const y = hexRgb(b)
  return rgbHex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t])
}

export interface Keyframe<K extends string> {
  /** Minutes from midnight. */
  at: number
  colors: Record<K, string>
}

const DAY = 24 * 60

/** Every colour at this minute, blended between the keyframes on each side of it. The last keyframe runs on into the first one after midnight. */
export function blendAt<K extends string>(frames: Keyframe<K>[], minute: number): Record<K, string> {
  const m = ((minute % DAY) + DAY) % DAY
  let after = frames.findIndex((frame) => frame.at > m)
  if (after === -1) after = 0
  const before = (after - 1 + frames.length) % frames.length
  const from = frames[before]
  const to = frames[after]
  const span = (to.at - from.at + DAY) % DAY || DAY
  const t = ((m - from.at + DAY) % DAY) / span
  return Object.fromEntries(Object.keys(from.colors).map((key) => [key, mixHex(from.colors[key as K], to.colors[key as K], t)])) as Record<K, string>
}

const LIGHT_INK = '#f6f4fa'
const DARK_INK = '#121626'
/** A little above 7:1 and 4.5:1, since the plate lets a bit of the scene through. */
const INK_TARGET = 7.4
const INK2_TARGET = 4.8

/**
 * Text colours for a plate on this background. The plate starts as the background and is only darkened or lightened
 * as far as needed for the text to keep 7:1, and the secondary text 4.5:1. The breathing circle on the plate is the
 * plate moved a step further away from the text, so it shows on the plate and its label reads even better.
 */
export function readableOn(background: string): { plate: string; ink: string; ink2: string; orb: string } {
  const light = contrast(LIGHT_INK, background) >= contrast(DARK_INK, background)
  const ink = light ? LIGHT_INK : DARK_INK
  const away = light ? '#05070e' : '#ffffff'
  let plate = background
  for (let t = 0.04; contrast(ink, plate) < INK_TARGET && t <= 1; t += 0.04) plate = mixHex(background, away, t)
  let ink2 = ink
  for (let t = 0.02; t <= 0.7; t += 0.02) {
    const next = mixHex(ink, plate, t)
    if (contrast(next, plate) < INK2_TARGET) break
    ink2 = next
  }
  return { plate, ink, ink2, orb: mixHex(plate, away, 0.25) }
}

/** 4×4 ordered dither: a threshold from 0 up to 1 for each pixel. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16)
export const bayer = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)]

/** A number from 0 up to 1 that is always the same for the same whole numbers. */
export function hash(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

const smooth = (t: number) => t * t * (3 - 2 * t)

/** Smooth value noise along one line, from 0 up to 1. */
export function noise1(x: number, seed = 0): number {
  const i = Math.floor(x)
  const f = smooth(x - i)
  const a = hash(i, 0, seed)
  return a + (hash(i + 1, 0, seed) - a) * f
}

/**
 * Which flat band a pixel falls in, when `level` runs smoothly from band to band. The edge between two bands
 * isn't a straight line or a checker dither but a ragged, stepped line, as in hand-made pixel art.
 */
export function raggedBand(level: number, x: number, seed = 0, roughness = 0.8): number {
  const k = Math.floor(level)
  const edge = (noise1(x / 7 + k * 7.3, seed) - 0.5) * roughness + (hash(Math.floor(x / 3), k, seed) - 0.5) * roughness * 0.35
  return Math.floor(level + edge)
}

/** Smooth value noise over a plane, from 0 up to 1. */
export function noise2(x: number, y: number, seed = 0): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = smooth(x - i)
  const fy = smooth(y - j)
  const a = hash(i, j, seed)
  const b = hash(i + 1, j, seed)
  const c = hash(i, j + 1, seed)
  const d = hash(i + 1, j + 1, seed)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

/** Several layers of noise, finer and fainter each time: a ridge line or a patchy texture. */
export function fractal(x: number, seed: number, layers = 4): number {
  let sum = 0
  let weight = 0
  let size = 1
  for (let i = 0; i < layers; i++) {
    sum += noise1(x * size, seed + i * 17) * (1 / size)
    weight += 1 / size
    size *= 2
  }
  return sum / weight
}

/** A seeded random number maker, so a scene looks the same every time. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Brush dabs: the plane cut into irregular, angular cells around jittered points, each cell with its own value from 0
 * up to 1. Added to a smooth light value before it is cut into a few tones, it makes the tones meet in clusters of
 * paint, like hand-placed dabs, instead of single stray pixels or smooth gradients. Stretch the cells by scaling x and y.
 */
export function dabs(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  let best = Infinity
  let value = 0
  for (let j = iy - 1; j <= iy + 1; j++) {
    for (let i = ix - 1; i <= ix + 1; i++) {
      const dx = i + hash(i, j, seed) - x
      const dy = j + hash(i, j, seed + 1) - y
      const d = dx * dx + dy * dy
      if (d < best) {
        best = d
        value = hash(i, j, seed + 2)
      }
    }
  }
  return value
}

/** Which of `tones` tones a pixel gets: its light `value` (0 dark, 1 lit) nudged by brush dabs of `amount`, cut into steps. */
export function toneOf(value: number, dab: number, amount: number, tones: number): number {
  return Math.min(tones - 1, Math.max(0, Math.floor((value + (dab - 0.5) * amount) * tones)))
}
