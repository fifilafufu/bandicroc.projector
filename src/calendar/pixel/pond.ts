import { bayer, dabs, hash, hexRgb, noise2, toneOf, type Rgb } from '../../../shared/pixel'
import type { PondColors } from '../../../shared/zen'
import { KOI_BEDS, koiAsleep, koiSpot, koiSpotApart, koiStep, sunShown, type Koi } from '../../../shared/zen'
import { glyph, mix, paletteOf, px, py, Raster, repeats, sceneSpan, unitX, unitY, type View } from './raster'
import type { PixelScene } from './scene'

/** x, y, radius, turned by (degrees), with a flower. */
export const LILIES: [number, number, number, number, boolean][] = [
  [110, 500, 46, 20, false], [60, 610, 34, 140, true], [180, 450, 30, 250, false], [90, 745, 46, 300, true], [340, 770, 30, 60, false],
  [510, 500, 34, 200, false], [470, 625, 44, 95, true], [350, 645, 28, 330, false], [690, 470, 44, 30, true], [755, 575, 34, 170, false],
  [690, 715, 50, 280, false], [790, 745, 30, 110, true], [560, 770, 34, 15, false], [500, 200, 42, 210, false], [620, 300, 34, 75, true],
  [760, 170, 46, 320, false], [900, 260, 36, 130, false], [880, 500, 40, 40, true], [930, 650, 36, 190, false], [1060, 530, 44, 260, false],
  [1120, 710, 40, 80, true], [1060, 150, 42, 355, true]
]

/** Where rings spread out from, and when: x, y, seconds late. */
export const RINGS: [number, number, number][] = [
  [280, 560, 0], [620, 590, -3.5], [150, 680, -6], [430, 470, -8.5], [800, 620, -11]
]

/** The koi: body colour, spots as [colour, x, y, rx, ry] along the fish, size and how fast. Their colours stay the same all day. */
export const KOI = [
  { body: '#f4efe6', spots: [['#e2572b', 12, -1, 8, 5], ['#e2572b', -8, 2, 7, 4]], size: 1.1, pace: 0.9 },
  { body: '#ee7f2f', spots: [['#f7c97a', 4, 0, 9, 3]], size: 0.95, pace: 1 },
  { body: '#f2c14e', spots: [['#f8e3a4', -4, 0, 10, 3]], size: 0.85, pace: 0.8 },
  { body: '#f4efe6', spots: [['#23252b', 8, 2, 6, 4], ['#e2572b', -6, -2, 8, 4]], size: 1, pace: 0.7 },
  { body: '#2b2d36', spots: [['#f2f0ea', 9, 0, 6, 4], ['#f2f0ea', -10, 1, 5, 3]], size: 0.9, pace: 1.1 }
].map((k) => ({ ...k, rgb: hexRgb(k.body), spots: k.spots.map(([color, x, y, rx, ry]) => ({ rgb: hexRgb(color as string), x: x as number, y: y as number, rx: rx as number, ry: ry as number })) }))

/** A new place to swim to, once a koi is this close. */
export const ARRIVED = 18
/** Seen up close in the pond, so they're bigger than their drawing, and cover a bit more ground for it. */
export const CLOSE_UP = 1.7
export const CLOSE_UP_PACE = 1.4
const EYE: Rgb = [27, 26, 31]

const Z = [
  ['####', '..#.', '.#..', '####'],
  ['#####', '...#.', '..#..', '.#...', '#####'],
  ['######', '....#.', '...#..', '..#...', '.#....', '######']
]

/** Half the width of a koi's body at a place along it, in its own units: head at 26, tail at -24. */
export function bodyHalf(u: number): number {
  if (u > 26 || u < -24) return -1
  if (u > 6) return 9.5 * Math.sqrt(1 - ((u - 6) / 20) ** 2)
  return 9.5 * Math.sqrt(Math.max(0, 1 - ((6 - u) / 30) ** 2))
}

/** Water seen from above, with water lilies and koi that swim under them. At night the koi sleep close together. */
export function pondScene(): PixelScene {
  let base: Raster | null = null
  let lilies: Raster | null = null
  let key = ''
  let koi: Koi[] = []
  let targets: { x: number; y: number }[] = []

  const spread = () => KOI.reduce<{ x: number; y: number }[]>((spots) => [...spots, spots.length ? koiSpotApart(spots, Math.random) : koiSpot(Math.random)], [])

  return {
    draw(r, view, colors, minute, t, dt, clock, sky) {
      const c = paletteOf(colors as PondColors)
      // The koi keep their bedtime by the real clock, whatever the season.
      const asleep = koiAsleep(clock)
      if (koi.length === 0) {
        const starts = spread()
        koi = KOI.map((_, i) => ({ ...(asleep ? KOI_BEDS[i] : starts[i]), heading: Math.random() * 2 * Math.PI, speed: 0 }))
        targets = spread()
      }
      const now = `${view.w}x${view.h}@${minute}`
      if (!base || !lilies || key !== now) {
        base = new Raster(view.w, view.h)
        lilies = new Raster(view.w, view.h)
        key = now
        drawWater(base, view, c)
        // A wide pond goes on with the same lilies again, further to the right.
        for (const dx of repeats(view)) LILIES.forEach(([x, ...rest]) => drawLily(lilies!, view, c, [x + dx, ...rest]))
      }

      if (dt > 0) {
        koi = koi.map((k, i) => {
          const target = asleep ? KOI_BEDS[i] : targets[i]
          const next = koiStep(k, target, dt, KOI[i].pace * CLOSE_UP_PACE)
          if (!asleep && Math.hypot(target.x - next.x, target.y - next.y) < ARRIVED) targets[i] = koiSpotApart(targets.filter((_, other) => other !== i), Math.random)
          return next
        })
      } else {
        // Standing still: each koi is simply where it's going, and in bed at night.
        koi = koi.map((k, i) => ({ ...k, ...(asleep ? KOI_BEDS[i] : targets[i]) }))
      }

      r.data.set(base.data)
      drawGlints(r, view, c, t)
      // The sun's reflection, and the moon's, as bright as it is full and the sky is dark.
      const bodies = [
        ...(sky.sun ? [{ ...sky.sun, glow: 1 }] : []),
        ...(sky.moon ? [{ ...sky.moon, glow: 0.55 * Math.sqrt(sky.moon.lit) * (1 - 0.7 * sunShown(minute)) * (1 - sky.moon.low) }] : [])
      ]
      for (const body of bodies) {
        const bx = px(view, body.x * sceneSpan(view))
        const by = py(view, body.y * 800)
        for (let y = Math.floor(by - 72 * view.s); y <= by + 72 * view.s; y++) {
          for (let x = Math.floor(bx - 72 * view.s); x <= bx + 72 * view.s; x++) {
            const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / view.s
            if (d < 42) r.blend(x, y, c.light, 0.3 * body.glow)
            else if (d < 70) r.blend(x, y, c.light, 0.12 * body.glow)
          }
        }
      }
      for (const [x, y, late] of RINGS) {
        const phase = ((((t - late) / 14) % 1) + 1) % 1
        const amount = phase < 0.12 ? (phase / 0.12) * 0.6 : phase < 0.7 ? 0.6 * (1 - (phase - 0.12) / 0.58) : 0
        const grow = 1 - (1 - phase) ** 2
        r.ring(px(view, x), py(view, y), 60 * view.s * (0.15 + 0.85 * grow), mix(c.water, c.light, 0.6), amount)
      }
      koi.forEach((k, i) => drawKoi(r, view, k, KOI[i], c.water, t, asleep, i))
      r.over(lilies)
      if (asleep) {
        const ink = mix(c.water, c.light, 0.75)
        Z.forEach((rows, i) => {
          const wave = Math.sin(((t - i * 2) / 6) * Math.PI * 2)
          glyph(r, px(view, 380 + i * 44), py(view, 500 - i * 40) - wave * 1.5, rows, ink, 0.4 + 0.35 * wave, Math.max(1, Math.round(view.s * 6)))
        })
      }
    }
  }
}

/** How far the shallows lean toward the light, and how bright the water must be (brightest channel, 0–1) to get all of it. */
const SHALLOW_LIGHT = 0.16
const SHALLOW_FULL_AT = 0.6

/** The pond floor in four tones: lighter shallows, the water, and darker patches where it's deep, with ragged edges. */
function drawWater(r: Raster, view: View, c: ReturnType<typeof paletteOf<keyof PondColors>>): void {
  // The shallows lean toward the light, less as the water darkens: at night a full step toward the pale moonlight
  // would read as a reflection, so they stay about as far above the water as the deep patches sit below it.
  const lit = mix(c.water, c.light, SHALLOW_LIGHT * Math.min(1, Math.max(...c.water) / 255 / SHALLOW_FULL_AT))
  for (let y = 0; y < r.h; y++) {
    for (let x = 0; x < r.w; x++) {
      const X = unitX(view, x)
      const Y = unitY(view, y)
      // Two layers of noise, one turned, so the patches don't line up in squares.
      const n = 0.65 * noise2(X / 170, Y / 120, 5) + 0.35 * noise2((X * 0.8 - Y * 0.6) / 70, (X * 0.6 + Y * 0.8) / 70, 6)
      const deep = Math.min(2, Math.max(0, (0.54 - n) / 0.07))
      // A little fine noise on the edge, so it steps raggedly instead of running smooth.
      const level = Math.min(2, Math.max(0, Math.floor(deep + (noise2(x / 6, y / 6, 13) - 0.5) * 0.35)))
      const shallow = n + (noise2(x / 6, y / 6, 14) - 0.5) * 0.05 > 0.66
      r.set(x, y, level === 0 ? (shallow ? lit : c.water) : level === 1 ? c.deep : c.shade)
    }
  }
}

/** Light caught by the little waves, drifting slowly. */
function drawGlints(r: Raster, view: View, c: ReturnType<typeof paletteOf<keyof PondColors>>, t: number): void {
  for (let y = 0; y < r.h; y += 1) {
    for (let x = 0; x < r.w; x++) {
      const n = noise2(unitX(view, x) / 48 + t * 0.02, unitY(view, y) / 40 - t * 0.014, 9)
      if (Math.abs(n - 0.5) < 0.012 && bayer(x, y) < 0.6) r.blend(x, y, c.glint, 0.7)
    }
  }
}

function drawLily(r: Raster, view: View, c: ReturnType<typeof paletteOf<keyof PondColors>>, [x, y, radius, turn, flower]: (typeof LILIES)[number]): void {
  const cx = px(view, x)
  const cy = py(view, y)
  const R = radius * view.s
  const notch = (turn * Math.PI) / 180
  const veins = [Math.PI, Math.PI - 0.9, Math.PI + 0.9, 1.33, -1.33].map((a) => a + notch)
  for (let j = Math.floor(cy - R - 1); j <= cy + R + 1; j++) {
    for (let i = Math.floor(cx - R - 1); i <= cx + R + 1; i++) {
      const dx = i + 0.5 - cx
      const dy = j + 0.5 - cy
      const d = Math.hypot(dx, dy)
      if (d > R) continue
      const angle = Math.atan2(dy, dx)
      const off = Math.atan2(Math.sin(angle - notch), Math.cos(angle - notch))
      if (Math.abs(off) < 0.2 && d > 1) continue
      // Lit towards the top left, shaded towards the bottom right, in clusters of three greens; the rim and veins make four.
      const light = 0.5 - ((dx + dy) / R) * 0.42
      let color = [c.padDark, c.pad, c.padLight][toneOf(light, dabs(i / 2.2, j / 2.2, Math.round(hash(x, y, 3) * 999)), 0.55, 3)]
      if (d > R - 1.2) color = c.padDark
      for (const vein of veins) {
        const along = Math.atan2(Math.sin(angle - vein), Math.cos(angle - vein))
        if (d > 1.5 && d < R * 0.8 && Math.abs(along) * d < 0.5) color = c.vein
      }
      r.set(i, j, color)
    }
  }
  if (!flower) return
  const F = R * 0.62
  for (let j = Math.floor(cy - F); j <= cy + F; j++) {
    for (let i = Math.floor(cx - F); i <= cx + F; i++) {
      const dx = i + 0.5 - cx
      const dy = j + 0.5 - cy
      const d = Math.hypot(dx, dy)
      const angle = Math.atan2(dy, dx)
      if (d < F * 0.2) r.set(i, j, c.heart)
      else if (d < F * (0.3 + 0.28 * Math.abs(Math.cos(4 * angle + Math.PI / 4)))) r.set(i, j, c.petalLight)
      else if (d < F * (0.55 + 0.45 * Math.abs(Math.cos(4 * angle)))) r.set(i, j, c.petal)
    }
  }
}

/** One koi from above, pixel by pixel: shadow, tail, fins, body, spots and eyes. */
function drawKoi(r: Raster, view: View, k: Koi, look: (typeof KOI)[number], water: Rgb, t: number, asleep: boolean, index: number): void {
  const scale = look.size * CLOSE_UP * view.s
  const cx = px(view, k.x)
  const cy = py(view, k.y)
  const cos = Math.cos(k.heading)
  const sin = Math.sin(k.heading)
  const swing = asleep ? 0.07 * Math.sin((t / 8 + index * 0.3) * Math.PI * 2) : 0.28 * Math.sin((t / 2.8 + index * 0.21) * Math.PI * 2)
  const tc = Math.cos(swing)
  const ts = Math.sin(swing)
  const dim = asleep ? 0.3 : 0
  const body = mix(look.rgb, water, dim)
  const fin = mix(look.rgb, water, 0.35 + dim)
  const shadow = mix(water, [0, 0, 0], 0.22)
  const reach = 50 * scale

  // The shadow first, a little down and to the side.
  const sx = 3 * scale
  const sy = 5 * scale
  for (let j = Math.floor(cy - reach); j <= cy + reach; j++) {
    for (let i = Math.floor(cx - reach); i <= cx + reach; i++) {
      const dx = (i + 0.5 - cx - sx) / scale
      const dy = (j + 0.5 - cy - sy) / scale
      const u = dx * cos + dy * sin
      const v = -dx * sin + dy * cos
      if (Math.abs(v) <= bodyHalf(u) * 0.9) r.set(i, j, shadow)
    }
  }

  for (let j = Math.floor(cy - reach); j <= cy + reach; j++) {
    for (let i = Math.floor(cx - reach); i <= cx + reach; i++) {
      const dx = (i + 0.5 - cx) / scale
      const dy = (j + 0.5 - cy) / scale
      const u = dx * cos + dy * sin
      const v = -dx * sin + dy * cos
      const half = bodyHalf(u)
      if (Math.abs(v) <= half) {
        let color = body
        for (const spot of look.spots) {
          if (((u - spot.x) / spot.rx) ** 2 + ((v - spot.y) / spot.ry) ** 2 <= 1) color = mix(spot.rgb, water, dim)
        }
        if (u > 17.5 && u < 20.5 && Math.abs(Math.abs(v) - 4) < 1.2) color = EYE
        r.set(i, j, color)
        continue
      }
      // The tail swings around where it joins the body.
      const tu = (u + 23) * tc + v * ts
      const tv = -(u + 23) * ts + v * tc
      if (tu < 0 && Math.abs(tv) <= (-tu / 20) * 9.5 && tu > -15 - (Math.abs(tv) / 9) * 5) {
        r.set(i, j, fin)
        continue
      }
      // Two small fins behind the head.
      const side = Math.abs(v)
      if (u > -5 && u < 9 && side > half && side < half + (u + 5) * 0.45) r.set(i, j, fin)
    }
  }
}
