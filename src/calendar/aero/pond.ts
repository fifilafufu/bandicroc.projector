import { KOI_BEDS, koiAsleep, koiSpot, koiSpotApart, koiStep, starsShown, sunShown, type Koi } from '../../../shared/zen'
import type { AeroColors } from '../../../shared/aeroZen'
import { SCENE_HEIGHT } from '../pixel/raster'
import { ARRIVED, bodyHalf, CLOSE_UP, CLOSE_UP_PACE, KOI, LILIES, RINGS } from '../pixel/pond'
import { bubble, fireflies, mixHex, paintCaustics, rand, rgba, sparkle, wrap, type AeroScene, type Stage } from './paint'

/**
 * The Aero Koi: glossy aqua water seen from above, light dancing on it, glossy lily pads with pink flowers, and the
 * same koi as the pixel pond (same colours, same swimming, asleep together at night), drawn smooth and shiny.
 */
export function aeroPondScene(): AeroScene {
  let koi: Koi[] = []
  let targets: { x: number; y: number }[] = []
  const spread = () => KOI.reduce<{ x: number; y: number }[]>((spots) => [...spots, spots.length ? koiSpotApart(spots, Math.random) : koiSpot(Math.random)], [])

  return {
    draw(st, c, minute, t, dt, clock, sky) {
      const asleep = koiAsleep(clock)
      const night = starsShown(minute)
      if (koi.length === 0) {
        const starts = spread()
        koi = KOI.map((_, i) => ({ ...(asleep ? KOI_BEDS[i] : starts[i]), heading: Math.random() * 2 * Math.PI, speed: 0 }))
        targets = spread()
      }
      if (dt > 0) {
        koi = koi.map((k, i) => {
          const target = asleep ? KOI_BEDS[i] : targets[i]
          const next = koiStep(k, target, dt, KOI[i].pace * CLOSE_UP_PACE)
          if (!asleep && Math.hypot(target.x - next.x, target.y - next.y) < ARRIVED) targets[i] = koiSpotApart(targets.filter((_, other) => other !== i), Math.random)
          return next
        })
      } else {
        koi = koi.map((k, i) => ({ ...k, ...(asleep ? KOI_BEDS[i] : targets[i]) }))
      }

      water(st, c, t, sunShown(minute))
      reflections(st, c, t, sky, minute)
      rings(st, c, t)
      koi.forEach((k, i) => drawKoi(st, k, KOI[i], c, t, asleep, i))
      for (let dx = 0; dx < st.span; dx += 1200) LILIES.forEach(([x, y, r, turn, flower], i) => lily(st, c, x + dx, y, r, turn, flower, i, t))
      popBubbles(st, t)
      if (asleep) sleepy(st, c, t)
      fireflies(st, t, Math.round(14 * (st.span / 1200)), 120, 780, night)
    }
  }
}

/** Aqua water: lighter in the middle, deeper at the edges, with light dancing over it. */
function water(st: Stage, c: AeroColors, t: number, sunUp: number): void {
  const { ctx } = st
  const cx = st.X(440)
  const cy = st.Y(560)
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(st.w, st.h) * 0.85)
  g.addColorStop(0, c.waterTop)
  g.addColorStop(0.5, c.waterMid)
  g.addColorStop(1, c.waterDeep)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, st.w, st.h)
  paintCaustics(st, 0, 0, st.w, st.h, t, 0.06 + 0.26 * sunUp, 1.1)
}

/** The sun or moon shining back from the water, with glints. */
function reflections(st: Stage, c: AeroColors, t: number, sky: { sun: { x: number; y: number } | null; moon: { x: number; y: number; lit: number } | null }, minute: number): void {
  const { ctx } = st
  const bodies = [...(sky.sun ? [{ ...sky.sun, glow: 1 }] : []), ...(sky.moon ? [{ ...sky.moon, glow: 0.6 * Math.sqrt(sky.moon.lit) * (1 - 0.7 * sunShown(minute)) }] : [])]
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  for (const b of bodies) {
    const x = st.X(b.x * st.span)
    const y = st.Y(b.y * SCENE_HEIGHT)
    const R = 90 * st.s
    const g = ctx.createRadialGradient(x, y, 0, x, y, R)
    g.addColorStop(0, rgba(c.sunGlow, 0.7 * b.glow))
    g.addColorStop(1, rgba(c.sunGlow, 0))
    ctx.fillStyle = g
    ctx.fillRect(x - R, y - R, R * 2, R * 2)
    for (let i = 0; i < 6; i++) {
      const tw = Math.max(0, Math.sin(t * 2 + i * 1.9))
      sparkle(ctx, x + (rand(i + 50) - 0.5) * R * 1.4, y + (rand(i + 60) - 0.5) * R * 0.9, 8 * st.s * tw, rgba('#ffffff', 0.9 * tw * b.glow))
    }
  }
  ctx.restore()
}

function rings(st: Stage, c: AeroColors, t: number): void {
  const { ctx } = st
  for (const [x, y, late] of RINGS) {
    const phase = wrap((t - late) / 14, 1)
    const amount = phase < 0.12 ? (phase / 0.12) * 0.55 : phase < 0.7 ? 0.55 * (1 - (phase - 0.12) / 0.58) : 0
    const grow = 1 - (1 - phase) ** 2
    ctx.strokeStyle = rgba(c.caustic, amount)
    ctx.lineWidth = Math.max(1, 2 * st.s)
    ctx.beginPath()
    ctx.ellipse(st.X(x), st.Y(y), 60 * st.s * (0.15 + 0.85 * grow), 60 * st.s * (0.15 + 0.85 * grow), 0, 0, Math.PI * 2)
    ctx.stroke()
  }
}

/** A koi, smooth and glossy, with a shadow on the pond floor and a tail that swings. */
function drawKoi(st: Stage, k: Koi, look: (typeof KOI)[number], c: AeroColors, t: number, asleep: boolean, index: number): void {
  const { ctx } = st
  const scale = look.size * CLOSE_UP * st.s
  const swing = asleep ? 0.07 * Math.sin((t / 8 + index * 0.3) * Math.PI * 2) : 0.28 * Math.sin((t / 2.8 + index * 0.21) * Math.PI * 2)
  const outline = () => {
    ctx.beginPath()
    for (let u = 26; u >= -24; u -= 2) ctx.lineTo(u, -bodyHalf(u) - bend(u))
    for (let u = -24; u <= 26; u += 2) ctx.lineTo(u, bodyHalf(u) - bend(u))
    ctx.closePath()
  }
  const bend = (u: number) => (u < 6 ? swing * ((6 - u) / 30) ** 2 * 30 : 0)
  ctx.save()
  ctx.translate(st.X(k.x), st.Y(k.y))
  ctx.rotate(k.heading)
  ctx.scale(scale, scale)
  // Its shadow on the floor, a little off.
  ctx.save()
  ctx.translate(4, 7)
  outline()
  ctx.fillStyle = rgba(c.waterDeep, 0.35)
  ctx.filter = `blur(${Math.max(1, 3 * st.s)}px)`
  ctx.fill()
  ctx.restore()
  // Tail and fins.
  ctx.fillStyle = rgba(mixHex(look.body, '#ffffff', 0.3), 0.75)
  ctx.save()
  ctx.translate(-24, -bend(-24))
  ctx.rotate(swing * 1.4)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-10, -12, -16, -10)
  ctx.quadraticCurveTo(-11, 0, -16, 10)
  ctx.quadraticCurveTo(-10, 12, 0, 0)
  ctx.fill()
  ctx.restore()
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(10, side * 10, 6, 3, side * 0.7, 0, Math.PI * 2)
    ctx.fill()
  }
  // The body, its spots, then the gloss along its back.
  outline()
  const g = ctx.createLinearGradient(0, -10, 0, 10)
  g.addColorStop(0, mixHex(look.body, '#ffffff', 0.25))
  g.addColorStop(1, mixHex(look.body, '#000000', 0.15))
  ctx.fillStyle = g
  ctx.globalAlpha = asleep ? 0.75 : 1
  ctx.fill()
  ctx.save()
  ctx.clip()
  for (const spot of look.spots) {
    ctx.fillStyle = `rgb(${spot.rgb.join(',')})`
    ctx.beginPath()
    ctx.ellipse(spot.x, spot.y - bend(spot.x), spot.rx, spot.ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = rgba('#ffffff', 0.55)
  ctx.beginPath()
  ctx.ellipse(8, -1, 14, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = '#16171c'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(20, side * 4.5, 1.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/** A glossy lily pad with a notch, veins and a shine, some with a pink flower; they bob a little. */
function lily(st: Stage, c: AeroColors, x: number, y: number, r: number, turn: number, flower: boolean, i: number, t: number): void {
  const { ctx } = st
  const R = r * st.s
  const cx = st.X(x + 2 * Math.sin(t * 0.3 + i))
  const cy = st.Y(y + 2 * Math.cos(t * 0.27 + i))
  const a = (turn * Math.PI) / 180
  ctx.save()
  ctx.shadowColor = rgba(c.waterDeep, 0.45)
  ctx.shadowBlur = 8 * st.s
  ctx.shadowOffsetY = 4 * st.s
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.arc(cx, cy, R, a + 0.16, a + Math.PI * 2 - 0.16)
  ctx.closePath()
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, 0, cx, cy, R)
  g.addColorStop(0, mixHex(c.grassLit, '#ffffff', 0.25))
  g.addColorStop(0.7, mixHex(c.grassLit, c.grassDark, 0.45))
  g.addColorStop(1, c.grassDark)
  ctx.fillStyle = g
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.clip()
  ctx.strokeStyle = rgba('#ffffff', 0.25)
  ctx.lineWidth = Math.max(0.8, 1.2 * st.s)
  for (let v = 1; v < 8; v++) {
    const va = a + 0.16 + (v / 8) * (Math.PI * 2 - 0.32)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.cos(va) * R, cy + Math.sin(va) * R)
    ctx.stroke()
  }
  ctx.fillStyle = rgba('#ffffff', 0.45)
  ctx.beginPath()
  ctx.ellipse(cx - R * 0.25, cy - R * 0.45, R * 0.5, R * 0.2, -0.3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  if (flower) {
    const fx = cx + Math.cos(a + Math.PI) * R * 0.3
    const fy = cy + Math.sin(a + Math.PI) * R * 0.3
    const P = R * 0.42
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * Math.PI * 2 + i
      const px = fx + Math.cos(pa) * P * 0.55
      const py = fy + Math.sin(pa) * P * 0.55
      const pg = ctx.createRadialGradient(fx, fy, 0, fx, fy, P * 1.1)
      pg.addColorStop(0, '#ff7ab8')
      pg.addColorStop(1, mixHex(c.flower, '#ffe0f0', 0.5))
      ctx.fillStyle = pg
      ctx.beginPath()
      ctx.ellipse(px, py, P * 0.55, P * 0.26, pa, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#ffd23a'
    ctx.beginPath()
    ctx.arc(fx, fy, P * 0.22, 0, Math.PI * 2)
    ctx.fill()
  }
}

/** Bubbles coming up and sitting on the surface for a moment. */
function popBubbles(st: Stage, t: number): void {
  for (let i = 0; i < Math.round(10 * (st.span / 1200)); i++) {
    const cycle = 6 + rand(i + 800) * 6
    const phase = wrap(t / cycle + rand(i + 810), 1)
    const x = rand(i + 820 + Math.floor(t / cycle + rand(i + 810))) * st.span
    const y = 120 + rand(i + 830 + Math.floor(t / cycle + rand(i + 810))) * 640
    const grow = Math.min(1, phase * 4)
    const fade = phase < 0.8 ? 1 : (1 - phase) / 0.2
    bubble(st.ctx, st.X(x), st.Y(y), (6 + rand(i) * 8) * grow * st.s, 0.9 * fade)
  }
}

/** Little "z"s rising over the sleeping koi. */
function sleepy(st: Stage, c: AeroColors, t: number): void {
  const { ctx } = st
  ctx.save()
  ctx.textAlign = 'center'
  for (let i = 0; i < 3; i++) {
    const wave = Math.sin(((t - i * 2) / 6) * Math.PI * 2)
    ctx.font = `600 ${Math.round((16 + i * 6) * st.s)}px system-ui, 'Segoe UI', sans-serif`
    ctx.fillStyle = rgba(mixHex(c.caustic, '#ffffff', 0.4), 0.4 + 0.35 * wave)
    ctx.fillText('z', st.X(380 + i * 44), st.Y(500 - i * 40) - wave * 3)
  }
  ctx.restore()
}
