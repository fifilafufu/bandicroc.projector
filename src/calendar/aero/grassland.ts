import { starsShown, sunShown } from '../../../shared/zen'
import { bubble, fireflies, mixHex, paintClouds, paintSky, paintSunMoon, rand, rgba, wrap, type AeroScene, type Stage } from './paint'
import type { AeroColors } from '../../../shared/aeroZen'

const HORIZON = 600

/** The Aero Forest: a big green hill under a bright sky, a glassy city far off, grass and daisies, drifting bubbles. */
export function grasslandScene(): AeroScene {
  return {
    draw(st, c, minute, t, _dt, _clock, sky) {
      const sunUp = sunShown(minute)
      const stars = starsShown(minute)
      paintSky(st, c, t, stars, HORIZON)
      paintSunMoon(st, c, t, sky, sunUp)
      paintClouds(st, c, t, 150, 380, 1.2)
      city(st, c, stars)
      hills(st, c, sky.sun ? sky.sun.x : 0.5, sunUp, stars)
      floatingBubbles(st, t, 1 - 0.6 * stars)
      grass(st, c, t)
      fireflies(st, t, Math.round(18 * (st.span / 1200)), 600, 780, stars)
    }
  }
}

/** A clean glass city far away on the horizon, lit windows at night. */
function city(st: Stage, c: AeroColors, night: number): void {
  const { ctx } = st
  // Lighter than the sky behind it at every hour, so it reads at night too.
  const glass = mixHex(mixHex(c.skyLow, c.haze, 0.5), '#ffffff', 0.12 + 0.18 * night)
  // The towers go down behind the far ridge, so they stand on the ground.
  const ground = HORIZON + 70
  for (let i = 0; i < 9; i++) {
    const u = 330 + i * 26 + rand(i + 70) * 10
    const wide = 16 + rand(i + 80) * 16
    const high = 50 + rand(i + 90) * 120 * (1 - Math.abs(i - 4) / 6) + 70
    const x = st.X(u)
    const y = st.Y(HORIZON - high)
    const w = wide * st.s
    const h = st.Y(ground) - y
    const g = ctx.createLinearGradient(x, 0, x + w, 0)
    g.addColorStop(0, rgba(mixHex(glass, '#ffffff', 0.35), 0.6))
    g.addColorStop(0.5, rgba(glass, 0.5))
    g.addColorStop(1, rgba(mixHex(glass, c.skyTop, 0.5), 0.6))
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x, y, w, h + 2, [Math.min(w / 2, 6 * st.s), Math.min(w / 2, 6 * st.s), 0, 0])
    ctx.fill()
    // A bright edge down the lit side: sunlight by day, moonlight (the aurora's colour) at night.
    ctx.fillStyle = rgba(night > 0.5 ? c.caustic : '#ffffff', 0.35 + 0.15 * night)
    ctx.fillRect(x + w * 0.12, y + 3 * st.s, Math.max(1, w * 0.1), h * 0.8)
    if (night > 0) {
      ctx.fillStyle = rgba('#ffe9a8', 0.8 * night)
      for (let k = 0; k < 10; k++) {
        if (rand(i * 31 + k) < 0.55) continue
        ctx.fillRect(x + w * (0.2 + 0.5 * rand(k + i * 7)), y + h * (0.1 + 0.8 * rand(k + i * 13)), Math.max(1, 2 * st.s), Math.max(1, 2 * st.s))
      }
    }
  }
}

/** A soft far ridge, then the big rolling hill, lit where the sun is. */
function hills(st: Stage, c: AeroColors, sunX: number, sunUp: number, night: number): void {
  const { ctx, span } = st
  ctx.beginPath()
  ctx.moveTo(st.X(0), st.Y(800))
  for (let u = 0; u <= span; u += 20) ctx.lineTo(st.X(u), st.Y(HORIZON - 8 - 18 * Math.sin(u / 170) - 10 * Math.sin(u / 63 + 1)))
  ctx.lineTo(st.X(span), st.Y(800))
  ctx.closePath()
  const far = ctx.createLinearGradient(0, st.Y(HORIZON - 40), 0, st.Y(HORIZON + 40))
  far.addColorStop(0, mixHex(c.hillFar, c.haze, 0.25))
  far.addColorStop(1, c.hillFar)
  ctx.fillStyle = far
  ctx.fill()

  // The big hill: low on the left under the text, swelling up to the right.
  const crest = (u: number) => 690 - 95 * Math.sin(Math.min(1, u / (span * 0.75)) * Math.PI * 0.62) - 12 * Math.sin(u / 140)
  ctx.beginPath()
  ctx.moveTo(st.X(0), st.Y(800))
  for (let u = 0; u <= span; u += 10) ctx.lineTo(st.X(u), st.Y(crest(u)))
  ctx.lineTo(st.X(span), st.Y(800))
  ctx.closePath()
  const g = ctx.createLinearGradient(0, st.Y(590), 0, st.Y(800))
  g.addColorStop(0, c.grassLit)
  g.addColorStop(0.55, mixHex(c.grassLit, c.grassDark, 0.55))
  g.addColorStop(1, c.grassDark)
  ctx.fillStyle = g
  ctx.fill()
  // Sunlight across the hill, and a bright rim along its top.
  ctx.save()
  ctx.clip()
  const lx = st.X(sunX * span)
  const light = ctx.createRadialGradient(lx, st.Y(600), 0, lx, st.Y(600), 520 * st.s)
  light.addColorStop(0, rgba('#ffffff', 0.3 * sunUp))
  light.addColorStop(1, rgba('#ffffff', 0))
  ctx.fillStyle = light
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.restore()
  ctx.beginPath()
  for (let u = 0; u <= span; u += 10) ctx.lineTo(st.X(u), st.Y(crest(u) + 2))
  // The hill's rim: sunlit by day, moonlit at night, so it stands apart from the ridge behind it.
  ctx.strokeStyle = night > sunUp ? rgba(c.caustic, 0.45 * night) : rgba(mixHex(c.grassLit, '#ffffff', 0.35), 0.5 * sunUp)
  ctx.lineWidth = 3 * st.s
  ctx.filter = `blur(${Math.max(1, 2 * st.s)}px)`
  ctx.stroke()
  ctx.filter = 'none'
}

/** A few big bubbles drifting up across the scene. */
function floatingBubbles(st: Stage, t: number, alpha: number): void {
  const field = 900
  for (let i = 0; i < Math.round(7 * (st.span / 1200)); i++) {
    const r = 12 + rand(i + 400) * 34
    const along = wrap(rand(i + 410) * field + t * (6 + rand(i + 420) * 6), field)
    const u = rand(i + 430) * st.span + 30 * Math.sin(t * 0.2 + i)
    const v = 820 - along
    const fade = Math.min(1, along / 120, (field - along) / 160)
    bubble(st.ctx, st.X(u), st.Y(v), r * st.s, alpha * fade * 0.9)
  }
}

/** Grass blades along the bottom, swaying in the wind, with daisies among them. */
function grass(st: Stage, c: AeroColors, t: number): void {
  const { ctx, span } = st
  const step = 5
  for (let u = -10; u <= span + 10; u += step) {
    const k = Math.round(u / step)
    const tall = 40 + rand(k) * 60
    const gust = 0.6 + 0.4 * Math.sin(t * 0.25 + u / 300)
    const bend = (8 + rand(k + 3) * 10) * Math.sin(t * 1.4 + u / 45 + rand(k) * 2) * gust
    const x = st.X(u + (rand(k + 5) - 0.5) * step)
    const y = st.Y(800 + 4)
    ctx.beginPath()
    ctx.moveTo(x - 1.6 * st.s, y)
    ctx.quadraticCurveTo(x + bend * 0.3 * st.s, y - tall * 0.6 * st.s, x + bend * st.s, y - tall * st.s)
    ctx.quadraticCurveTo(x + bend * 0.3 * st.s + 1.2 * st.s, y - tall * 0.6 * st.s, x + 1.6 * st.s, y)
    ctx.fillStyle = mixHex(c.grassDark, c.grassLit, 0.25 + 0.75 * rand(k + 9))
    ctx.fill()
    if (rand(k + 17) > 0.86) daisy(st, c, x + bend * st.s, y - tall * st.s)
  }
}

function daisy(st: Stage, c: AeroColors, x: number, y: number): void {
  const { ctx } = st
  const r = 5 * st.s
  ctx.fillStyle = c.flower
  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2
    ctx.beginPath()
    ctx.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, r * 0.75, r * 0.32, a, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = mixHex('#ffc21a', c.flower, 0.15)
  ctx.beginPath()
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2)
  ctx.fill()
}
