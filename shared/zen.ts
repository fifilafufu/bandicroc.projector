import { durationLabel, timeLabel } from './blocks'

export type SkyPhase = 'night' | 'dawn' | 'day' | 'dusk'

/** Flat colours of the scene at one time of day. `ink` and `ink2` are the text on the sky. */
export interface SkyColors {
  sky: string
  low: string
  far: string
  mid: string
  near: string
  water: string
  light: string
  cloud: string
  ink: string
  ink2: string
}

export const SKY_COLORS: Record<SkyPhase, SkyColors> = {
  night: { sky: '#141a33', low: '#1e2647', far: '#232c50', mid: '#1a2140', near: '#11162c', water: '#1a2243', light: '#e8e6d8', cloud: '#2a3358', ink: '#eef0f8', ink2: '#b9bfd6' },
  dawn: { sky: '#f3c9b1', low: '#f7dcc0', far: '#c9a3b4', mid: '#9c7f9e', near: '#6a5a7e', water: '#e3b9ae', light: '#fff1cf', cloud: '#fbe9dc', ink: '#3a2435', ink2: '#5e4152' },
  day: { sky: '#bfe0ee', low: '#dcefef', far: '#a5cdb8', mid: '#7fb596', near: '#5a9677', water: '#a9d6e3', light: '#fff6cc', cloud: '#f7fbfb', ink: '#17313a', ink2: '#2f4f58' },
  dusk: { sky: '#4b3a6e', low: '#a0607c', far: '#6b4a78', mid: '#4c3663', near: '#33264a', water: '#6a4a7a', light: '#ffd9a0', cloud: '#75557f', ink: '#f8eef2', ink2: '#e0cfdc' }
}

const DAWN = 5 * 60
const MORNING = 7 * 60 + 30
const EVENING = 17 * 60 + 30
const NIGHT = 20 * 60 + 30
const DAY_MINUTES = 24 * 60

export function skyPhase(minute: number): SkyPhase {
  if (minute < DAWN || minute >= NIGHT) return 'night'
  if (minute < MORNING) return 'dawn'
  return minute < EVENING ? 'day' : 'dusk'
}

/** Where the sun or moon is, as parts of the scene's width and height: between the text and the day panel, and low enough that a wide window doesn't cut it off. */
export function skyBody(minute: number): { body: 'sun' | 'moon'; x: number; y: number } {
  const sun = minute >= DAWN && minute < NIGHT
  const passed = sun ? (minute - DAWN) / (NIGHT - DAWN) : ((minute - NIGHT + DAY_MINUTES) % DAY_MINUTES) / (DAY_MINUTES - (NIGHT - DAWN))
  return { body: sun ? 'sun' : 'moon', x: 0.42 + 0.2 * passed, y: 0.62 - 0.26 * Math.sin(Math.PI * passed) }
}

/** The part of the lake the koi swim in, as an ellipse in the scene's units. */
export const KOI_POND = { x: 570, y: 722, rx: 180, ry: 58 }

/** Where each koi sleeps: close together, in the middle of the pond. */
export const KOI_BEDS = [
  { x: 520, y: 716 },
  { x: 590, y: 700 },
  { x: 640, y: 738 },
  { x: 560, y: 750 },
  { x: 470, y: 740 }
]

const KOI_BEDTIME = 22 * 60
const KOI_WAKE_UP = 6 * 60
/** Scene units per second, and radians per second. */
const KOI_SPEED = 10
const KOI_TURN = 0.55
const KOI_SPOT_TRIES = 8

export const koiAsleep = (minute: number): boolean => minute >= KOI_BEDTIME || minute < KOI_WAKE_UP

export interface Koi {
  x: number
  y: number
  /** The way it's facing, in radians. */
  heading: number
  speed: number
}

/** A place somewhere in the pond. `random` gives a number from 0 up to 1. */
export function koiSpot(random: () => number): { x: number; y: number } {
  const angle = random() * 2 * Math.PI
  const reach = Math.sqrt(random())
  return { x: KOI_POND.x + Math.cos(angle) * reach * KOI_POND.rx, y: KOI_POND.y + Math.sin(angle) * reach * KOI_POND.ry }
}

/** The same place, or the nearest one on the edge of the pond. */
function insidePond(x: number, y: number): { x: number; y: number } {
  const dx = x - KOI_POND.x
  const dy = y - KOI_POND.y
  const out = Math.hypot(dx / KOI_POND.rx, dy / KOI_POND.ry)
  return out <= 1 ? { x, y } : { x: KOI_POND.x + dx / out, y: KOI_POND.y + dy / out }
}

/** A koi `seconds` later on its way to `target`. It turns gently, and slows down as it gets there. `pace` makes one koi slower than another. */
export function koiStep(koi: Koi, target: { x: number; y: number }, seconds: number, pace = 1): Koi {
  const dx = target.x - koi.x
  const dy = target.y - koi.y
  const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - koi.heading), Math.cos(Math.atan2(dy, dx) - koi.heading))
  const most = KOI_TURN * seconds
  const heading = koi.heading + Math.min(Math.max(off, -most), most)
  const wanted = Math.min(KOI_SPEED * pace, Math.hypot(dx, dy) * 0.3)
  const speed = koi.speed + (wanted - koi.speed) * Math.min(1, seconds * 0.8)
  const next = insidePond(koi.x + Math.cos(heading) * speed * seconds, koi.y + Math.sin(heading) * speed * seconds)
  // Along the edge it glides at its own speed, instead of being pushed back in with a jerk.
  const moved = Math.hypot(next.x - koi.x, next.y - koi.y)
  const part = moved > speed * seconds ? (speed * seconds) / moved : 1
  return { x: koi.x + (next.x - koi.x) * part, y: koi.y + (next.y - koi.y) * part, heading, speed }
}

/** A place to swim to that's away from where the others are going, so they don't pile up. */
export function koiSpotApart(others: { x: number; y: number }[], random: () => number): { x: number; y: number } {
  const gap = (spot: { x: number; y: number }) => Math.min(...others.map((o) => Math.hypot(o.x - spot.x, o.y - spot.y)))
  const tries = Array.from({ length: KOI_SPOT_TRIES }, () => koiSpot(random))
  return tries.reduce((best, spot) => (gap(spot) > gap(best) ? spot : best))
}

/** The parts of a day that say what's going on. */
export interface DayItem {
  title: string
  start: number
  end: number
  cancelled?: boolean
}

/** One line about the day: what's on now and what's next today, and how much is planned on another day. */
export function dayStatus(items: DayItem[], minuteNow: number | null): string {
  const planned = items.filter((item) => !item.cancelled).sort((a, b) => a.start - b.start || a.end - b.end)
  if (minuteNow === null) {
    if (planned.length === 0) return 'Nothing planned'
    return planned.length === 1 ? '1 thing planned' : `${planned.length} things planned`
  }
  const current = planned.find((item) => item.start <= minuteNow && minuteNow < item.end)
  if (current) return `${current.title} now, ${durationLabel(current.end - minuteNow)} left`
  const next = planned.find((item) => item.start > minuteNow)
  if (next) return `Free until ${timeLabel(next.start)}, then ${next.title}`
  return planned.length ? 'That’s everything for today' : 'Nothing planned today'
}

/** Breathing in, holding and breathing out. `size` is how full the circle gets. */
export const BREATH_STEPS = [
  { label: 'Breathe in', seconds: 4, size: 1 },
  { label: 'Hold', seconds: 4, size: 1 },
  { label: 'Breathe out', seconds: 6, size: 0.55 }
]

const CALM_LINES = [
  'One thing at a time.',
  'Slow is fine. Slow still gets there.',
  'You only have to do the next small step.',
  'Rest counts as part of the work.',
  'Today doesn’t have to be perfect.',
  'A short break is never wasted.',
  'Start small, and start where you are.',
  'What matters today will still fit in today.',
  'Breathe out before you begin.',
  'Enough for today is enough.',
  'Be as kind to yourself as you’d be to a friend.',
  'Nothing here needs to be rushed.'
]

/** The line for a date like 2026-11-04: it stays the same all day. */
export function calmLine(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return CALM_LINES[Math.floor(Date.UTC(year, month - 1, day) / 86400000) % CALM_LINES.length]
}
