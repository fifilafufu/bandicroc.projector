import { starsShown, sunShown } from '../../../shared/zen'
import type { AeroColors } from '../../../shared/aeroZen'
import { mixHex, orb, paintCaustics, rand, rgba, risingBubbles, sparkle, wrap, type AeroScene, type Stage } from './paint'

const FLOOR = 715

/** Fish: kind, lane height, speed (units a second, minus swims left), size, where it starts. */
const FISH: ['clown' | 'angel' | 'tang', number, number, number, number][] = [
  ['clown', 470, 22, 1, 0.1], ['clown', 520, 26, 0.85, 0.16], ['angel', 380, -14, 1.2, 0.55],
  ['tang', 560, -30, 1, 0.8], ['clown', 640, 18, 0.9, 0.62], ['tang', 300, 34, 0.8, 0.35], ['angel', 610, 12, 1, 0.9]
]

/** The Aero Mountains: underwater, with light from the surface, seaweed, glossy coral, fish, jellyfish and bubbles. */
export function underwaterScene(): AeroScene {
  return {
    draw(st, c, minute, t, _dt, _clock, sky) {
      const sunUp = sunShown(minute)
      const night = starsShown(minute)
      water(st, c)
      surface(st, c, t, sky.sun ? sky.sun.x : sky.moon ? sky.moon.x : 0.5, sky.sun ? 1 : sky.moon ? 0.35 * sky.moon.lit : 0, sunUp)
      farReef(st, c)
      jellyfish(st, c, t, night)
      school(st, c, t)
      FISH.forEach((f, i) => fish(st, c, t, f, i))
      floor(st, c, t, sunUp)
      seaweed(st, c, t)
      coral(st, c, night)
      risingBubbles(st, t, Math.round(26 * (st.span / 1200)), FLOOR, 20, 0.9, 50, undefined, [3, 13])
    }
  }
}

function water(st: Stage, c: AeroColors): void {
  const g = st.ctx.createLinearGradient(0, st.Y(0), 0, st.Y(800))
  g.addColorStop(0, c.waterTop)
  g.addColorStop(0.45, c.waterMid)
  g.addColorStop(1, c.waterDeep)
  st.ctx.fillStyle = g
  st.ctx.fillRect(0, 0, st.w, st.h)
}

/** The surface far above: shimmering light, the sun (or moon) as a bright blur, and rays reaching down. */
function surface(st: Stage, c: AeroColors, t: number, x: number, strength: number, sunUp: number): void {
  const { ctx } = st
  const top = st.Y(0)
  paintCaustics(st, 0, top, st.w, st.Y(90) - top, t, 0.35, 0.8)
  ctx.save()
  ctx.globalCompositeOperation = 'screen'
  const sx = st.X(x * st.span)
  const glow = ctx.createRadialGradient(sx, top, 0, sx, top, 320 * st.s)
  glow.addColorStop(0, rgba(c.sunGlow, 0.8 * strength))
  glow.addColorStop(1, rgba(c.sunGlow, 0))
  ctx.fillStyle = glow
  ctx.fillRect(0, top, st.w, 320 * st.s)
  // Rays fanning down from where the light comes in, swaying slowly.
  for (let i = 0; i < 9; i++) {
    const spread = (i - 4) * 70 + 20 * Math.sin(t * 0.15 + i)
    const x0 = sx + (i - 4) * 18 * st.s
    const x1 = sx + spread * 2.4 * st.s
    const wide0 = (10 + rand(i) * 18) * st.s
    const wide1 = (60 + rand(i + 5) * 90) * st.s
    const g = ctx.createLinearGradient(0, top, 0, st.Y(FLOOR))
    const a = (0.12 + 0.1 * Math.sin(t * 0.4 + i * 1.7)) * Math.max(strength, 0.25 * sunUp)
    g.addColorStop(0, rgba('#ffffff', a))
    g.addColorStop(1, rgba('#ffffff', 0))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.moveTo(x0 - wide0, top)
    ctx.lineTo(x0 + wide0, top)
    ctx.lineTo(x1 + wide1, st.Y(FLOOR))
    ctx.lineTo(x1 - wide1, st.Y(FLOOR))
    ctx.closePath()
    ctx.fill()
  }
  ctx.restore()
}

/** Soft rocks far off in the blue. */
function farReef(st: Stage, c: AeroColors): void {
  const { ctx } = st
  ctx.fillStyle = rgba(mixHex(c.waterDeep, c.waterMid, 0.45), 0.7)
  ctx.beginPath()
  ctx.moveTo(0, st.Y(800))
  for (let u = 0; u <= st.span; u += 20) ctx.lineTo(st.X(u), st.Y(FLOOR - 40 - 50 * Math.max(0, Math.sin(u / 150)) - 25 * Math.sin(u / 57)))
  ctx.lineTo(st.w, st.Y(800))
  ctx.fill()
}

/** Sand with dunes, the water's light dancing on it. */
function floor(st: Stage, c: AeroColors, t: number, sunUp: number): void {
  const { ctx } = st
  const dune = (u: number) => FLOOR + 12 * Math.sin(u / 120) + 8 * Math.sin(u / 47 + 2)
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(0, st.Y(800))
  for (let u = 0; u <= st.span; u += 10) ctx.lineTo(st.X(u), st.Y(dune(u)))
  ctx.lineTo(st.w, st.Y(800))
  ctx.closePath()
  const g = ctx.createLinearGradient(0, st.Y(FLOOR - 20), 0, st.Y(800))
  g.addColorStop(0, mixHex(c.sand, c.waterMid, 0.25))
  g.addColorStop(1, mixHex(c.sand, c.waterDeep, 0.45))
  ctx.fillStyle = g
  ctx.fill()
  ctx.clip()
  paintCaustics(st, 0, st.Y(FLOOR - 30), st.w, st.h - st.Y(FLOOR - 30), t, 0.08 + 0.4 * sunUp, 0.8)
  ctx.restore()
}

/** Ribbons of seaweed at both sides, swaying. */
function seaweed(st: Stage, c: AeroColors, t: number): void {
  const { ctx } = st
  const spots = [30, 70, 120, 165, 210, st.span - 220, st.span - 170, st.span - 120, st.span - 75, st.span - 35]
  spots.forEach((u, i) => {
    const tall = 150 + rand(i + 600) * 190
    const thick = 9 + rand(i + 610) * 6
    const base = FLOOR + 10
    const side = (h: number) => 26 * Math.sin(t * 0.7 + i * 1.3 + h / 70) * (h / tall)
    ctx.beginPath()
    for (let h = 0; h <= tall; h += 8) ctx.lineTo(st.X(u + side(h) - thick * (1 - h / tall)), st.Y(base - h))
    for (let h = tall; h >= 0; h -= 8) ctx.lineTo(st.X(u + side(h) + thick * (1 - h / tall)), st.Y(base - h))
    ctx.closePath()
    const g = ctx.createLinearGradient(st.X(u - thick), 0, st.X(u + thick), 0)
    g.addColorStop(0, mixHex(c.weed, '#000000', 0.25))
    g.addColorStop(0.45, mixHex(c.weed, '#ffffff', 0.25))
    g.addColorStop(1, c.weed)
    ctx.fillStyle = g
    ctx.fill()
  })
}

/** Glossy coral and pebbles on the sand: little orbs, like the buttons. */
function coral(st: Stage, c: AeroColors, night: number): void {
  const colors = ['#ff6fa0', '#ffa040', '#a77bff', '#ff8a6a', '#40d8c8']
  const tint = (hex: string) => mixHex(mixHex(hex, c.waterMid, 0.2), c.waterDeep, 0.55 * night)
  const groups = [60, 190, st.span - 200, st.span - 90]
  groups.forEach((u, g) => {
    for (let k = 0; k < 4; k++) {
      const r = 14 + rand(g * 9 + k) * 22
      const x = u + (k - 1.5) * 26 + rand(g * 5 + k) * 10
      orb(st.ctx, st.X(x), st.Y(FLOOR + 22 - r * 0.6), r * st.s, r * 0.8 * st.s, tint(colors[(g + k) % colors.length]))
    }
  })
}

/** A small school of silver fish, turning together. */
function school(st: Stage, c: AeroColors, t: number): void {
  const { ctx } = st
  const field = st.span + 400
  const cx = wrap(t * 16, field) - 200
  for (let i = 0; i < 14; i++) {
    const u = cx + (rand(i + 700) - 0.5) * 120 + 8 * Math.sin(t * 1.3 + i)
    const v = 230 + (rand(i + 710) - 0.5) * 70 + 6 * Math.sin(t * 0.9 + i * 2)
    const x = st.X(u)
    const y = st.Y(v)
    const L = 12 * st.s
    const g = ctx.createLinearGradient(0, y - L * 0.3, 0, y + L * 0.3)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, mixHex('#9fb8d8', c.waterMid, 0.3))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(x, y, L * 0.6, L * 0.22, 0, 0, Math.PI * 2)
    ctx.moveTo(x - L * 0.5, y)
    ctx.lineTo(x - L * 0.85, y - L * 0.22)
    ctx.lineTo(x - L * 0.85, y + L * 0.22)
    ctx.fill()
  }
}

/** One fish swimming across, glossy, with a tail that swings. */
function fish(st: Stage, c: AeroColors, t: number, [kind, lane, speed, size, start]: (typeof FISH)[number], i: number): void {
  const { ctx } = st
  const field = st.span + 300
  const u = wrap(start * field + t * speed, field) - 150
  const v = lane + 18 * Math.sin(t * 0.3 + i * 1.7)
  const L = 40 * size * st.s
  const swing = Math.sin(t * 5 + i) * 0.25
  ctx.save()
  ctx.translate(st.X(u), st.Y(v))
  if (speed < 0) ctx.scale(-1, 1)
  // A soft shadow of light around it, so it sits in the water.
  ctx.shadowColor = rgba(c.waterDeep, 0.35)
  ctx.shadowBlur = 10 * st.s
  ctx.shadowOffsetY = 6 * st.s
  if (kind === 'angel') {
    // Tall and silver with black bands and long fins.
    ctx.fillStyle = mixHex('#f4f2d8', c.waterMid, 0.1)
    ctx.beginPath()
    ctx.moveTo(L * 0.6, 0)
    ctx.quadraticCurveTo(L * 0.1, -L * 1.1, -L * 0.3, -L * 1.2)
    ctx.quadraticCurveTo(-L * 0.1, -L * 0.3, -L * 0.45, 0)
    ctx.quadraticCurveTo(-L * 0.1, L * 0.3, -L * 0.3, L * 1.2)
    ctx.quadraticCurveTo(L * 0.1, L * 1.1, L * 0.6, 0)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.save()
    ctx.clip()
    ctx.fillStyle = '#1d1f2a'
    ;[0.25, -0.05, -0.32].forEach((k) => ctx.fillRect(L * k - L * 0.06, -L * 1.3, L * 0.11, L * 2.6))
    ctx.restore()
    tail(ctx, L * 0.5, swing, '#f4e7a8')
  } else {
    const body = kind === 'clown' ? '#ff7a1a' : '#2a6cf0'
    tail(ctx, L * 0.85, swing, kind === 'clown' ? '#ff7a1a' : '#ffd020')
    const g = ctx.createLinearGradient(0, -L * 0.45, 0, L * 0.45)
    g.addColorStop(0, mixHex(body, '#ffffff', 0.35))
    g.addColorStop(0.55, body)
    g.addColorStop(1, mixHex(body, '#000000', 0.25))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(0, 0, L, L * 0.45, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.save()
    ctx.clip()
    if (kind === 'clown') {
      for (const k of [0.45, -0.05, -0.62]) {
        ctx.fillStyle = '#111318'
        ctx.beginPath()
        ctx.ellipse(L * k, 0, L * 0.16, L * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.ellipse(L * k, 0, L * 0.1, L * 0.6, 0, 0, Math.PI * 2)
        ctx.fill()
      }
    } else {
      ctx.fillStyle = '#10204a'
      ctx.beginPath()
      ctx.ellipse(-L * 0.1, -L * 0.05, L * 0.55, L * 0.14, -0.15, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.shadowColor = 'transparent'
  // The gloss along its back, and an eye.
  ctx.fillStyle = rgba('#ffffff', 0.55)
  ctx.beginPath()
  ctx.ellipse(L * 0.15, -L * 0.2, L * 0.5, L * 0.1, -0.1, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(L * 0.62, -L * 0.08, L * 0.11, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#0c0d12'
  ctx.beginPath()
  ctx.arc(L * 0.65, -L * 0.08, L * 0.065, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function tail(ctx: CanvasRenderingContext2D, at: number, swing: number, color: string): void {
  ctx.save()
  ctx.translate(-at, 0)
  ctx.rotate(swing)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(-at * 0.4, -at * 0.5, -at * 0.55, -at * 0.55)
  ctx.quadraticCurveTo(-at * 0.35, 0, -at * 0.55, at * 0.55)
  ctx.quadraticCurveTo(-at * 0.4, at * 0.5, 0, 0)
  ctx.fill()
  ctx.restore()
}

/** Glass jellyfish drifting up and down; at night they glow. */
function jellyfish(st: Stage, c: AeroColors, t: number, night: number): void {
  const { ctx } = st
  const spots = [[0.3, 260], [0.72, 200], [0.55, 420]]
  spots.forEach(([x, v], i) => {
    const u = x * st.span + 30 * Math.sin(t * 0.07 + i)
    const y = st.Y(v + 40 * Math.sin(t * 0.12 + i * 2))
    const cx = st.X(u)
    const pulse = 1 + 0.08 * Math.sin(t * 1.6 + i)
    const R = 34 * st.s
    const glow = night > 0 ? c.aurora : c.caustic
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    // Tentacles, waving.
    ctx.strokeStyle = rgba(glow, 0.35 + 0.35 * night)
    ctx.lineWidth = Math.max(1, 1.6 * st.s)
    for (let k = 0; k < 6; k++) {
      ctx.beginPath()
      const x0 = cx + (k - 2.5) * R * 0.28
      ctx.moveTo(x0, y)
      for (let h = 0; h <= 90; h += 10) ctx.lineTo(x0 + 6 * st.s * Math.sin(t * 1.2 + h / 18 + k), y + h * st.s)
      ctx.stroke()
    }
    if (night > 0) {
      const halo = ctx.createRadialGradient(cx, y, 0, cx, y, R * 3)
      halo.addColorStop(0, rgba(glow, 0.45 * night))
      halo.addColorStop(1, rgba(glow, 0))
      ctx.fillStyle = halo
      ctx.fillRect(cx - R * 3, y - R * 3, R * 6, R * 6)
    }
    ctx.restore()
    // The bell: clear glass with a bright rim and a shine.
    ctx.save()
    ctx.translate(cx, y)
    ctx.scale(pulse, 1 / pulse)
    ctx.beginPath()
    ctx.ellipse(0, 0, R, R * 0.8, 0, Math.PI, Math.PI * 2)
    ctx.quadraticCurveTo(0, R * 0.25, -R, 0)
    const bell = ctx.createRadialGradient(0, -R * 0.2, 0, 0, -R * 0.2, R)
    bell.addColorStop(0, rgba('#ffffff', 0.2 + 0.2 * night))
    bell.addColorStop(0.8, rgba(glow, 0.3 + 0.35 * night))
    bell.addColorStop(1, rgba('#ffffff', 0.75))
    ctx.fillStyle = bell
    ctx.fill()
    ctx.restore()
    sparkle(ctx, cx - R * 0.35, y - R * 0.45, R * 0.25, rgba('#ffffff', 0.8))
  })
}
