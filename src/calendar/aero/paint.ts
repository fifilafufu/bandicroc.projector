import type { AeroColors } from '../../../shared/aeroZen'
import type { SkyBodies } from '../../../shared/zen'
import { SCENE_HEIGHT, sceneSpan, viewFor } from '../pixel/raster'

/**
 * The paint kit of the Aero zen scenes: smooth and glossy, drawn on a 2D canvas. The scenes use the same layout
 * as the pixel ones (1200 × 800 units, anchored bottom left, `viewFor`), so the text, the day panel and the arc of
 * the sun and moon sit in the same places. Everything here is shared by the three scenes so they read as one family:
 * the same sky, sun, moon, clouds, aurora, glass bubbles, water light and glossy orbs.
 */
export interface Stage {
  ctx: CanvasRenderingContext2D
  w: number
  h: number
  /** Pixels per scene unit. */
  s: number
  /** Scene units across: 1200, or more on a wide card. */
  span: number
  X: (u: number) => number
  Y: (v: number) => number
}

export function stageFor(ctx: CanvasRenderingContext2D, w: number, h: number): Stage {
  const view = viewFor(w, h)
  const s = view.s
  return { ctx, w, h, s, span: sceneSpan(view), X: (u) => u * s, Y: (v) => h - (SCENE_HEIGHT - v) * s }
}

/** An Aero scene draws one frame at a time; `t` seconds since it started, `dt` since the last frame (0 standing still). */
export interface AeroScene {
  draw(st: Stage, c: AeroColors, minute: number, t: number, dt: number, clock: number, sky: SkyBodies): void
}

const hexRgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

export function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex)
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a))})`
}

export function mixHex(a: string, b: string, t: number): string {
  const x = hexRgb(a)
  const y = hexRgb(b)
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}

/** A steady pseudo-random number from 0 up to 1 for a seed, so things stay in place frame to frame. */
export const rand = (seed: number): number => {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** Wraps `v` into 0 up to `size`. */
export const wrap = (v: number, size: number): number => ((v % size) + size) % size

/** The sky from the top down to `horizon` (scene units): the gradient, a glow along the horizon, aurora and stars. */
export function paintSky(st: Stage, c: AeroColors, t: number, stars: number, horizon: number): void {
  const { ctx, w } = st
  const g = ctx.createLinearGradient(0, st.Y(0), 0, st.Y(horizon))
  g.addColorStop(0, c.skyTop)
  g.addColorStop(0.65, mixHex(c.skyTop, c.skyLow, 0.6))
  g.addColorStop(1, c.skyLow)
  ctx.fillStyle = g
  // All the way down: every frame paints the whole canvas, so nothing of the last frame is left in a gap.
  ctx.fillRect(0, 0, w, st.h)
  const haze = ctx.createLinearGradient(0, st.Y(horizon - 180), 0, st.Y(horizon))
  haze.addColorStop(0, rgba(c.haze, 0))
  haze.addColorStop(1, rgba(c.haze, 0.55))
  ctx.fillStyle = haze
  ctx.fillRect(0, st.Y(horizon - 180), w, st.Y(horizon) - st.Y(horizon - 180) + 2)
  paintAurora(st, c, t, 0.12 + 0.7 * stars, horizon)
  if (stars > 0) paintStars(st, c, t, stars, horizon - 60)
}

/** Ribbons of light: a faint white swoosh by day, the aurora at night. */
export function paintAurora(st: Stage, c: AeroColors, t: number, strength: number, bottom: number): void {
  const { ctx } = st
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let i = 0; i < 3; i++) {
    const color = i === 1 ? c.auroraB : c.aurora
    const y0 = 120 + i * 70
    const wave = (u: number) => y0 + 60 * Math.sin(u / 260 + t * 0.05 + i * 1.7) + 30 * Math.sin(u / 110 - t * 0.08 + i)
    const thick = 70 + 30 * i
    ctx.beginPath()
    for (let u = -40; u <= st.span + 40; u += 20) ctx.lineTo(st.X(u), st.Y(Math.min(bottom, wave(u))))
    for (let u = st.span + 40; u >= -40; u -= 20) ctx.lineTo(st.X(u), st.Y(Math.min(bottom, wave(u) + thick)))
    ctx.closePath()
    const g = ctx.createLinearGradient(0, st.Y(y0 - 60), 0, st.Y(y0 + thick + 60))
    g.addColorStop(0, rgba(color, 0))
    g.addColorStop(0.45, rgba(color, 0.32 * strength))
    g.addColorStop(1, rgba(color, 0))
    ctx.fillStyle = g
    ctx.filter = `blur(${Math.max(2, 14 * st.s)}px)`
    ctx.fill()
  }
  ctx.restore()
}

export function paintStars(st: Stage, c: AeroColors, t: number, shown: number, bottom: number): void {
  const { ctx } = st
  const count = Math.round(70 * (st.span / 1200))
  for (let i = 0; i < count; i++) {
    const x = st.X(rand(i) * st.span)
    const y = st.Y(rand(i + 500) * bottom)
    const twinkle = 0.55 + 0.45 * Math.sin(t * (0.8 + rand(i + 900) * 1.6) + i)
    const r = (0.8 + rand(i + 1300) * 1.6) * Math.max(0.7, st.s * 1.2)
    ctx.fillStyle = rgba(c.star, shown * twinkle)
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    if (rand(i + 77) > 0.86) sparkle(ctx, x, y, r * 6, rgba(c.star, shown * twinkle * 0.8))
  }
}

/** A four-point twinkle. */
export function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - size)
  ctx.quadraticCurveTo(x, y, x + size, y)
  ctx.quadraticCurveTo(x, y, x, y + size)
  ctx.quadraticCurveTo(x, y, x - size, y)
  ctx.quadraticCurveTo(x, y, x, y - size)
  ctx.fill()
  ctx.restore()
}

/** The sun with its glow, slowly turning rays and a lens flare; the real moon with its phase and a halo. */
export function paintSunMoon(st: Stage, c: AeroColors, t: number, sky: SkyBodies, sunUp: number): void {
  const { ctx } = st
  if (sky.sun) {
    const x = st.X(sky.sun.x * st.span)
    const y = st.Y(sky.sun.y * SCENE_HEIGHT)
    const R = 46 * st.s
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    const glow = ctx.createRadialGradient(x, y, 0, x, y, R * 9)
    glow.addColorStop(0, rgba(c.sunGlow, 0.9))
    glow.addColorStop(0.15, rgba(c.sunGlow, 0.45))
    glow.addColorStop(1, rgba(c.sunGlow, 0))
    ctx.fillStyle = glow
    ctx.fillRect(x - R * 9, y - R * 9, R * 18, R * 18)
    // Rays: long thin wedges, turning very slowly.
    const rays = ctx.createRadialGradient(x, y, R, x, y, R * 16)
    rays.addColorStop(0, rgba('#ffffff', 0.32 * sunUp))
    rays.addColorStop(1, rgba('#ffffff', 0))
    ctx.fillStyle = rays
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + t * 0.01
      const spread = 0.05 + 0.03 * rand(i)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.arc(x, y, R * 16, a - spread, a + spread)
      ctx.closePath()
      ctx.fill()
    }
    // Lens flare: a few soft rings on the line through the middle of the scene.
    const cx = st.X(st.span * 0.5)
    const cy = st.Y(420)
    ;[0.6, 1.1, 1.5].forEach((k, i) => {
      const fx = x + (cx - x) * k
      const fy = y + (cy - y) * k
      const fr = R * (0.35 + 0.4 * i)
      const f = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr)
      f.addColorStop(0, rgba(i === 1 ? c.aurora : c.sunGlow, 0))
      f.addColorStop(0.8, rgba(i === 1 ? c.aurora : c.sunGlow, 0.18 * sunUp))
      f.addColorStop(1, rgba(c.sunGlow, 0))
      ctx.fillStyle = f
      ctx.beginPath()
      ctx.arc(fx, fy, fr, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.restore()
    const core = ctx.createRadialGradient(x - R * 0.2, y - R * 0.2, 0, x, y, R)
    core.addColorStop(0, '#ffffff')
    core.addColorStop(1, rgba(c.sunGlow, 0.95))
    ctx.fillStyle = core
    ctx.beginPath()
    ctx.arc(x, y, R, 0, Math.PI * 2)
    ctx.fill()
  }
  if (sky.moon) {
    const m = sky.moon
    const x = st.X(m.x * st.span)
    const y = st.Y(m.y * SCENE_HEIGHT)
    const R = 30 * st.s
    const shown = 1 - 0.6 * sunUp
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    const halo = ctx.createRadialGradient(x, y, R, x, y, R * 6)
    halo.addColorStop(0, rgba(c.sunGlow, 0.35 * m.lit * shown))
    halo.addColorStop(1, rgba(c.sunGlow, 0))
    ctx.fillStyle = halo
    ctx.fillRect(x - R * 6, y - R * 6, R * 12, R * 12)
    ctx.restore()
    // The phase: the whole disc, then the dark part as a second disc pushed to the unlit side.
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, R, 0, Math.PI * 2)
    ctx.clip()
    const disc = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, 0, x, y, R)
    disc.addColorStop(0, rgba('#ffffff', shown))
    disc.addColorStop(1, rgba('#dfe8ff', shown))
    ctx.fillStyle = disc
    ctx.fillRect(x - R, y - R, R * 2, R * 2)
    const shift = R * 2 * m.lit * (m.litRight ? -1 : 1)
    ctx.fillStyle = rgba(c.skyTop, 0.92)
    ctx.beginPath()
    ctx.arc(x + shift, y, R * 1.02, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
}

/** Puffy clouds, drifting across, lit on top. */
export function paintClouds(st: Stage, c: AeroColors, t: number, top: number, bottom: number, amount: number): void {
  const { ctx } = st
  const n = Math.round(6 * (st.span / 1200) * amount)
  const field = st.span + 500
  for (let i = 0; i < n; i++) {
    const size = 34 + rand(i + 40) * 46
    const u = wrap(rand(i) * field + t * (4 + rand(i + 9) * 4), field) - 250
    const v = top + rand(i + 20) * (bottom - top)
    ctx.save()
    ctx.beginPath()
    const puffs = 5
    for (let k = 0; k < puffs; k++) {
      const pu = u + (k - (puffs - 1) / 2) * size * 0.55
      const r = size * (0.42 + 0.35 * Math.sin(((k + 0.5) / puffs) * Math.PI)) * (0.85 + 0.3 * rand(i * 7 + k))
      ctx.moveTo(st.X(pu + r), st.Y(v - r * 0.25))
      ctx.arc(st.X(pu), st.Y(v - r * 0.25), r * st.s, 0, Math.PI * 2)
    }
    ctx.roundRect(st.X(u - size * 1.15), st.Y(v - 6), size * 2.3 * st.s, size * 0.34 * st.s, size * 0.17 * st.s)
    const g = ctx.createLinearGradient(0, st.Y(v - size), 0, st.Y(v + size * 0.3))
    g.addColorStop(0, c.cloud)
    g.addColorStop(0.6, c.cloud)
    g.addColorStop(1, c.cloudShade)
    ctx.fillStyle = g
    ctx.shadowColor = rgba(c.cloudShade, 0.6)
    ctx.shadowBlur = 18 * st.s
    ctx.fill('nonzero')
    ctx.restore()
  }
}

/** An Aero soap bubble: clear in the middle, a bright rim with a hint of colour, a shine at the top left. */
export function bubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number, tint = '#9ff0ff'): void {
  if (r < 0.5 || alpha <= 0) return
  const body = ctx.createRadialGradient(x, y, 0, x, y, r)
  body.addColorStop(0, rgba('#ffffff', 0.04 * alpha))
  body.addColorStop(0.7, rgba(tint, 0.12 * alpha))
  body.addColorStop(0.9, rgba('#ffd6f4', 0.32 * alpha))
  body.addColorStop(0.97, rgba('#ffffff', 0.85 * alpha))
  body.addColorStop(1, rgba('#ffffff', 0))
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = rgba('#ffffff', 0.85 * alpha)
  ctx.beginPath()
  ctx.ellipse(x - r * 0.38, y - r * 0.42, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = rgba('#ffffff', 0.5 * alpha)
  ctx.beginPath()
  ctx.arc(x + r * 0.45, y + r * 0.42, r * 0.08, 0, Math.PI * 2)
  ctx.fill()
}

/**
 * A glossy orb, like the app's buttons: the colour, a curved white reflection over the top that fades down, and a
 * brighter glow of the same colour from the bottom. Used for coral, pebbles and the like.
 */
export function orb(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, alpha = 1): void {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  const base = ctx.createLinearGradient(0, y - ry, 0, y + ry)
  base.addColorStop(0, mixHex(color, '#000000', 0.08))
  base.addColorStop(0.6, mixHex(color, '#000000', 0.22))
  base.addColorStop(1, color)
  ctx.fillStyle = base
  ctx.fill()
  ctx.clip()
  const glow = ctx.createRadialGradient(x, y + ry, 0, x, y + ry, rx * 1.1)
  glow.addColorStop(0, rgba(mixHex(color, '#ffffff', 0.45), 0.9))
  glow.addColorStop(1, rgba(color, 0))
  ctx.fillStyle = glow
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2)
  const shine = ctx.createLinearGradient(0, y - ry, 0, y)
  shine.addColorStop(0, rgba('#ffffff', 0.85))
  shine.addColorStop(1, rgba('#ffffff', 0.12))
  ctx.fillStyle = shine
  ctx.beginPath()
  ctx.ellipse(x, y - ry * 0.45, rx * 0.78, ry * 0.5, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/**
 * Light dancing through water: a tile of bright wavy lines (the edges of cells), made once, and drawn as two layers
 * drifting different ways.
 */
let causticTile: HTMLCanvasElement | null = null
function caustics(): HTMLCanvasElement {
  if (causticTile) return causticTile
  const size = 256
  const tile = document.createElement('canvas')
  tile.width = size
  tile.height = size
  const ctx = tile.getContext('2d')!
  const image = ctx.createImageData(size, size)
  const points = Array.from({ length: 30 }, (_, i) => [rand(i + 3) * size, rand(i + 61) * size])
  // The cells' edges are bent by a gentle wave (whole waves across the tile, so it still repeats seamlessly).
  const bendBy = (v: number, k: number) => 7 * Math.sin((v / size) * Math.PI * 2 * k)
  for (let Y = 0; Y < size; Y++) {
    for (let X = 0; X < size; X++) {
      const x = X + bendBy(Y, 3) + 3 * Math.sin((Y / size) * Math.PI * 14)
      const y = Y + bendBy(X, 2) + 3 * Math.sin((X / size) * Math.PI * 10)
      let d1 = Infinity
      let d2 = Infinity
      for (const [px, py] of points) {
        for (let ox = -size; ox <= size; ox += size) {
          for (let oy = -size; oy <= size; oy += size) {
            const d = Math.hypot(x - px - ox, y - py - oy)
            if (d < d1) {
              d2 = d1
              d1 = d
            } else if (d < d2) d2 = d
          }
        }
      }
      const edge = Math.exp(-(d2 - d1) / 4.5)
      const i = (Y * size + X) * 4
      image.data[i] = 255
      image.data[i + 1] = 255
      image.data[i + 2] = 255
      image.data[i + 3] = Math.round(255 * edge)
    }
  }
  ctx.putImageData(image, 0, 0)
  causticTile = tile
  return tile
}

/** Water light over a rectangle (pixels), drifting with time. */
export function paintCaustics(st: Stage, x: number, y: number, w: number, h: number, t: number, alpha: number, scale = 1): void {
  if (alpha <= 0 || w <= 0 || h <= 0) return
  const { ctx } = st
  const tile = caustics()
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.globalCompositeOperation = 'screen'
  const layers: [number, number, number, number][] = [[1, 9, 5, 1], [1.37, -6, 8, 0.7]]
  for (const [k, vx, vy, a] of layers) {
    const pattern = ctx.createPattern(tile, 'repeat')!
    const z = Math.max(0.3, st.s * 0.7 * scale * k)
    pattern.setTransform(new DOMMatrix().translate(wrap(t * vx * st.s * 4, 256 * z), wrap(t * vy * st.s * 4, 256 * z)).scale(z))
    ctx.globalAlpha = alpha * a
    ctx.fillStyle = pattern
    ctx.fillRect(x, y, w, h)
  }
  ctx.restore()
}

/** Soap bubbles rising from below `from` to above `to` (scene units), each on its own path, looping. */
export function risingBubbles(st: Stage, t: number, count: number, from: number, to: number, alpha: number, seed: number, xs?: [number, number], size: [number, number] = [4, 16], speed = 1): void {
  const [x0, x1] = xs ?? [0, st.span]
  const rise = from - to
  for (let i = 0; i < count; i++) {
    const k = seed + i
    const r = size[0] + rand(k + 5) * (size[1] - size[0])
    const v = (18 + rand(k + 7) * 30) * speed * (0.6 + r / size[1])
    const along = wrap(rand(k + 11) * rise + t * v, rise)
    const u = x0 + rand(k + 13) * (x1 - x0) + 12 * Math.sin(t * 0.9 + k) * (r / 10)
    const fade = Math.min(1, along / 60, (rise - along) / 60)
    bubble(st.ctx, st.X(u), st.Y(from - along), r * st.s, alpha * fade)
  }
}

/** Glowing dots wandering slowly: fireflies at night. */
export function fireflies(st: Stage, t: number, count: number, top: number, bottom: number, shown: number, color = '#e8ff9a'): void {
  if (shown <= 0) return
  const { ctx } = st
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (let i = 0; i < count; i++) {
    const u = rand(i + 200) * st.span + 40 * Math.sin(t * 0.21 + i * 1.3)
    const v = top + rand(i + 300) * (bottom - top) + 20 * Math.sin(t * 0.33 + i)
    const blink = 0.4 + 0.6 * Math.max(0, Math.sin(t * (0.7 + rand(i) * 0.8) + i * 2.1))
    const x = st.X(u)
    const y = st.Y(v)
    const r = 10 * st.s
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, rgba(color, shown * blink))
    g.addColorStop(0.3, rgba(color, 0.4 * shown * blink))
    g.addColorStop(1, rgba(color, 0))
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  ctx.restore()
}
