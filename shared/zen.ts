import type { ZenScene } from './types'
import { blendAt, mixHex, readableOn, type Keyframe } from './pixel'
import { durationLabel, timeLabel } from './blocks'

/** When each keyframe of the scene colours is, in minutes from midnight. Between two of them the colours blend minute by minute. */
const AT = { night: 0, lateNight: 270, dawn: 330, morning: 450, day: 750, afternoon: 990, golden: 1125, sunset: 1200, blue: 1245, evening: 1305 }
const FRAME_ORDER = ['night', 'lateNight', 'dawn', 'morning', 'day', 'afternoon', 'golden', 'sunset', 'blue', 'evening'] as const
type Moment = 'night' | 'dawn' | 'morning' | 'day' | 'afternoon' | 'golden' | 'sunset' | 'blue'
const MOMENT_OF: Record<(typeof FRAME_ORDER)[number], Moment> = { night: 'night', lateNight: 'night', dawn: 'dawn', morning: 'morning', day: 'day', afternoon: 'afternoon', golden: 'golden', sunset: 'sunset', blue: 'blue', evening: 'night' }

/** Turns a table of colours per moment into keyframes. Each row lists the colours in the order of `keys`. */
function frames<K extends string>(keys: readonly K[], table: Record<Moment, string>): Keyframe<K>[] {
  return FRAME_ORDER.map((name) => {
    const row = table[MOMENT_OF[name]].split(' ')
    return { at: AT[name], colors: Object.fromEntries(keys.map((key, i) => [key, row[i]])) as Record<K, string> }
  })
}

const SKY_KEYS = ['skyTop', 'skyLow', 'glow', 'light', 'halo', 'cloud', 'cloudLit', 'cloudShade', 'star'] as const
const SKY: Record<Moment, string> = {
  night: '#0d1326 #1d2a48 #24304f #e9e6d6 #8e9ab8 #1e2740 #3a4766 #151c30 #f2efe0',
  dawn: '#3b4f80 #f0b79a #f7cfa8 #fff0d0 #f6c9a7 #a68ba3 #ffe0c4 #6f5f80 #fff4e0',
  morning: '#3f6fb8 #c9dbe8 #f4ecd2 #fffbe8 #fbf2d4 #eef2f4 #ffffff #a9b8c9 #ffffff',
  day: '#2a54a6 #b7cde0 #e8eef2 #ffffff #dfe9f5 #f2f2ee #ffffff #b4bcc8 #ffffff',
  afternoon: '#355f9e #d9d2bf #f2dfb0 #fff4d6 #f6e2b4 #ece4d4 #fff3d8 #9aa2b4 #ffffff',
  golden: '#3a5a8c #e9b98f #f6cf9a #fff0c8 #f3d3a2 #67738e #f6e6c8 #3f4a64 #fff4e0',
  sunset: '#2c3f6e #e7936a #f4b072 #ffd9a0 #f2a774 #5a4f6e #f7c08c #3a3552 #fff0dc',
  blue: '#1c2a52 #5d6c9a #8a7ea0 #f0ead6 #7e86aa #36406a #6c6f96 #26305a #f2efe0'
}

const MOUNTAIN_KEYS = ['far', 'far2', 'mid', 'near', 'forestA', 'forestB', 'haze', 'pine', 'pineRim', 'shrub'] as const
/** Mountains has its own sky: pale teal above a golden haze, as in a warm evening in the hills. */
const MOUNTAIN_SKY: Record<Moment, string> = {
  night: '#0d1326 #1d2a48 #24304f #e9e6d6 #8e9ab8 #1e2740 #3a4766 #151c30 #f2efe0',
  dawn: '#7a96b0 #f0c08a #f4c87a #fff0cc #f4d0a0 #a8a0a8 #f6d4a8 #6c7088 #fff4e0',
  morning: '#94c0c8 #f0dca0 #f4cc78 #fff6d8 #f6e0a8 #c4c0b0 #f6e2a8 #8a98a0 #ffffff',
  day: '#8ec4d4 #d8e4c4 #eee6b8 #fffef0 #f2ecc8 #eceadc #fbf6e0 #a8b4b8 #ffffff',
  afternoon: '#9ccad0 #e8dca0 #f0d27a #fff8dc #f4e2a4 #d8d4c0 #f6e8b8 #9aa4a8 #ffffff',
  golden: '#9cc6c4 #f0d68a #f2c055 #fff4c8 #f6dc8a #b8b4a0 #f4dc96 #7f8c94 #fff4e0',
  sunset: '#7a9cb0 #f4b45a #f49a42 #ffdc98 #f6b866 #a48a7a #f8c278 #6a6670 #fff0dc',
  blue: '#24345a #6a7298 #8a7e98 #f0ead6 #7e86aa #3c4466 #6c7094 #2a3256 #f2efe0'
}
const MOUNTAIN: Record<Moment, string> = {
  night: '#26314f #1e2843 #182434 #12202a #0b141a #1a2a2a #2a3656 #070d0e #1c2638 #101c18',
  dawn: '#b49a8a #94826e #6a6e48 #3e5030 #1e2e1c #7a8040 #d8b89a #121a16 #7a6e44 #283c20',
  morning: '#c4b07a #a89a5e #80883e #4c6628 #243c1e #9aa83e #dcc88a #14221a #7a8c32 #30491e',
  day: '#a8b89a #8ca07a #6a8a44 #44662c #22401e #94ae48 #ccd8bc #12221a #5c7e30 #2e4c1e',
  afternoon: '#b8b070 #9ca05a #7c8a3c #4e6a2a #263f1e #9cae44 #d8d4a0 #142218 #6e8a30 #34501f',
  golden: '#d2a84a #b89038 #8c8a36 #5a7028 #2c4420 #a6b03c #e2bc5c #17261a #8f9a34 #3a5222',
  sunset: '#d88e48 #b4743a #7c6a30 #465424 #1e2c16 #9a8a30 #eaa456 #10180f #b47a2c #2c3a18',
  blue: '#44507a #36426a #2a3a4e #1e2e36 #121e22 #2a3a34 #525e88 #0a1210 #26304a #18241e'
}

const FOREST_KEYS = ['far', 'mid', 'bank', 'forestA', 'forestB', 'water', 'pine', 'pineRim'] as const
const FOREST: Record<Moment, string> = {
  night: '#232c50 #1a2140 #10152a #0c1124 #1d2440 #18203f #080b18 #232b4a',
  dawn: '#c49aae #957a9b #5e5274 #4a4262 #8a6a84 #e0b2a8 #2e2840 #9a7a92',
  morning: '#a3c7b4 #78ad8e #4f8a69 #3a6e52 #9bb36a #b4d8e2 #24443a #6f9a6a',
  day: '#9fcab3 #72ad8a #4a8a64 #346b4c #a6b65e #9fd0e0 #1f3d30 #6a9a5e',
  afternoon: '#b5c3a3 #86a57e #557d5a #3d6248 #b49a52 #c0cfc8 #22372c #8a8a54',
  golden: '#a39aa8 #7c7f8e #4e5466 #383d50 #7a5a46 #d6b49a #161b26 #7a5c4c',
  sunset: '#8a6c88 #63506f #3c3150 #2c243e #5a3440 #d9957a #0f0e1c #6a3c4a',
  blue: '#3e4874 #2f3760 #1e2442 #161b34 #2a2440 #4e5a8a #0a0d1c #2a3050'
}

const POND_KEYS = ['water', 'deep', 'shade', 'glint', 'pad', 'padDark', 'padLight', 'vein', 'petal', 'petalLight', 'heart', 'light'] as const
const POND: Record<Moment, string> = {
  night: '#0f2233 #0a1928 #07121d #3c5a6e #1f4238 #142c25 #2d5848 #16332c #b9a8c2 #d9cde0 #d8cc8e #dfe6e4',
  dawn: '#a9c2bc #93ada9 #7d9894 #ffe6d6 #7d9a6d #5c7a50 #9cb882 #66845a #f4a9b8 #fbd3da #f7df8e #fff1cf',
  morning: '#8fd0c8 #74bcb6 #5aa6a2 #eafcf6 #4f9a5f #377a46 #74b86e #3c8250 #f7b0c6 #fde0ea #f9dd7a #fffbe8',
  day: '#7fc9c9 #66b6b8 #4f9fa4 #f2fffb #4a985a #327842 #70b86a #3a7f4c #f7b6cc #fde4ee #f9dd7a #ffffff',
  afternoon: '#8cc2b4 #74ada2 #5c968e #fff6dc #55945a #3a7444 #7cb46a #437a4c #f4adc0 #fbdde6 #f6d670 #fff4d6',
  golden: '#6f8f9c #5b7b8a #476676 #f6dcb0 #4a7a5a #305842 #6a9a6a #3a604a #e9a0b4 #f6cfda #f2c874 #fff0c8',
  sunset: '#5a5f84 #4a4f74 #3a3e62 #f4b88a #3f6152 #2a463c #5a7e66 #304d42 #e594aa #f2c4d0 #f2c071 #ffd9a0',
  blue: '#2c3858 #222d4b #19223c #8a94b8 #2a4a44 #1b3330 #3c605a #213c36 #c4a4c4 #e0cbe0 #e2cf90 #f0ead6'
}

const join = (a: Record<Moment, string>, b: Record<Moment, string>) => Object.fromEntries(Object.keys(a).map((m) => [m, `${a[m as Moment]} ${b[m as Moment]}`])) as Record<Moment, string>

export const MOUNTAIN_FRAMES = frames([...SKY_KEYS, ...MOUNTAIN_KEYS], join(MOUNTAIN_SKY, MOUNTAIN))
export const FOREST_FRAMES = frames([...SKY_KEYS, ...FOREST_KEYS], join(SKY, FOREST))
export const POND_FRAMES = frames(POND_KEYS, POND)

/**
 * Park, Café and Street: a deep blue sky over warm brick, and two lights instead of fixed colours.
 * `sun` is the light on what faces the sun, `shade` the light in the shadow. Every material is lit by them,
 * so walls, leaves and stones stay in harmony at every time of day.
 */
const TOWN_KEYS = ['sun', 'shade'] as const
const TOWN_SKY: Record<Moment, string> = {
  night: '#0d1326 #1d2a48 #24304f #e9e6d6 #8e9ab8 #1e2740 #3a4766 #151c30 #f2efe0',
  dawn: '#4a5a90 #e8b0a0 #f2c4a0 #fff0d0 #f4c8a8 #b8a0b0 #ffe0c8 #7a6a88 #fff4e0',
  morning: '#3a6ac0 #a8c8e8 #f0e8d0 #fffbe8 #fbf2d4 #eef2f4 #ffffff #a9b8c9 #ffffff',
  day: '#2a5ab8 #8ab4e4 #e8eef2 #ffffff #dfe9f5 #f4f4f0 #ffffff #b4bcc8 #ffffff',
  afternoon: '#2a52ac #7aa4dc #f2e2b8 #fff4d6 #f6e2b4 #eeeae0 #fff3d8 #a0a8bc #ffffff',
  golden: '#1f48a4 #6a94d4 #f6d29a #fff0c8 #f3d3a2 #e8e0d0 #fff0d0 #9aa4bc #fff4e0',
  sunset: '#26407e #e89a6a #f4b072 #ffd9a0 #f2a774 #b08a8a #f7c08c #5a5a78 #fff0dc',
  blue: '#1c2a52 #5d6c9a #8a7ea0 #f0ead6 #7e86aa #36406a #6c6f96 #26305a #f2efe0'
}
const TOWN: Record<Moment, string> = {
  night: '#36406a #283258',
  dawn: '#f0b090 #8a8aa8',
  morning: '#fff0d0 #a8b4c8',
  day: '#ffffff #b0bcd0',
  afternoon: '#ffe8b8 #a8b0c8',
  golden: '#ffbe6a #8a90b0',
  sunset: '#ff9a5a #6e6e98',
  blue: '#5a6290 #4a5480'
}
export const TOWN_FRAMES = frames([...SKY_KEYS, ...TOWN_KEYS], join(TOWN_SKY, TOWN))

export type MountainColors = Record<(typeof SKY_KEYS)[number] | (typeof MOUNTAIN_KEYS)[number], string>
export type ForestColors = Record<(typeof SKY_KEYS)[number] | (typeof FOREST_KEYS)[number], string>
export type PondColors = Record<(typeof POND_KEYS)[number], string>
export type TownColors = Record<(typeof SKY_KEYS)[number] | (typeof TOWN_KEYS)[number], string>
export type SceneColors = MountainColors | ForestColors | PondColors | TownColors

/** The colours of a scene at one minute, and the plate and text that sit on it. `sky` is what the text plate starts from. */
export function zenColors(scene: ZenScene, minute: number): { scene: SceneColors; sky: string; plate: string; ink: string; ink2: string; light: string } {
  if (scene === 'koi') {
    const pond = blendAt(POND_FRAMES, minute)
    return { scene: pond, sky: pond.water, light: pond.light, ...readableOn(pond.water) }
  }
  const frames: Keyframe<string>[] = scene === 'mountain' ? MOUNTAIN_FRAMES : scene === 'park' || scene === 'cafe' || scene === 'street' ? TOWN_FRAMES : FOREST_FRAMES
  const colors = blendAt<string>(frames, minute) as MountainColors & ForestColors & TownColors
  const sky = mixHex(colors.skyTop, colors.skyLow, 0.3)
  return { scene: colors, sky, light: colors.light, ...readableOn(sky) }
}

/** How brightly the street lamp and the string lights shine, from 0 up to 1: on from dusk until after dawn, fading in and out over an hour. */
export function lampsOn(minute: number): number {
  const m = ((minute % 1440) + 1440) % 1440
  if (m >= 1230 || m < 360) return 1
  if (m >= 1170) return (m - 1170) / 60
  if (m < 420) return (420 - m) / 60
  return 0
}

/** How much the sun shines, from 0 up to 1: what lights the rays through the trees and the cast shadows. */
export function sunShown(minute: number): number {
  const m = ((minute % 1440) + 1440) % 1440
  if (m < 300 || m >= 1230) return 0
  if (m < 390) return (m - 300) / 90
  if (m >= 1140) return (1230 - m) / 90
  return 1
}

/** How much the stars show, from 0 up to 1: they come out after sunset and fade before dawn. */
export function starsShown(minute: number): number {
  const m = ((minute % 1440) + 1440) % 1440
  if (m >= 1290 || m < 270) return 1
  if (m >= 1230) return (m - 1230) / 60
  if (m < 330) return (330 - m) / 60
  return 0
}

const DAWN = 5 * 60
const NIGHT = 20 * 60 + 30
const DAY_MINUTES = 24 * 60

/** Where the sun or moon is, as parts of the scene's width and height: between the text and the day panel, and low enough that a wide window doesn't cut it off. */
export function skyBody(minute: number): { body: 'sun' | 'moon'; x: number; y: number } {
  const sun = minute >= DAWN && minute < NIGHT
  const passed = sun ? (minute - DAWN) / (NIGHT - DAWN) : ((minute - NIGHT + DAY_MINUTES) % DAY_MINUTES) / (DAY_MINUTES - (NIGHT - DAWN))
  return { body: sun ? 'sun' : 'moon', x: 0.42 + 0.2 * passed, y: 0.62 - 0.26 * Math.sin(Math.PI * passed) }
}

/** The part of the pond the koi swim in, as an ellipse in the scene's units: under the text, and left of the day panel. */
export const KOI_POND = { x: 440, y: 600, rx: 400, ry: 185 }

/** Where each koi sleeps: close together, around the lilies in the middle. */
export const KOI_BEDS = [
  { x: 300, y: 610 },
  { x: 430, y: 545 },
  { x: 555, y: 625 },
  { x: 420, y: 700 },
  { x: 240, y: 715 }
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

/** Box breathing: four equal sides. */
export const BOX_BREATH = [4, 4, 4, 4]
const MOST_BREATH_SECONDS = 20
/** How full the circle is at its emptiest. */
export const BREATH_REST = 0.55

/** The four sides of a breath. `size` is how full the circle gets. A hold can be left out, breathing can't. */
export const BREATH_SIDES = [
  { label: 'Breathe in', size: 1, least: 1 },
  { label: 'Hold', size: 1, least: 0 },
  { label: 'Breathe out', size: BREATH_REST, least: 1 },
  { label: 'Hold', size: BREATH_REST, least: 0 }
]

/** Seconds for each side that can be used, whatever is in the settings file. */
export function cleanBreath(value: unknown): number[] {
  if (!Array.isArray(value) || value.length !== BREATH_SIDES.length) return BOX_BREATH
  return BREATH_SIDES.map(({ least }, i) => {
    const seconds = value[i]
    if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return BOX_BREATH[i]
    return Math.min(Math.max(Math.round(seconds), least), MOST_BREATH_SECONDS)
  })
}

/** The steps to go through, without a hold of 0 seconds. */
export function breathSteps(seconds: number[]) {
  return BREATH_SIDES.map(({ label, size }, i) => ({ label, size, seconds: seconds[i] })).filter((step) => step.seconds > 0)
}

/** Zen 2 shows this many minutes on each side of now. */
const WINDOW_MINUTES = 120
const DAY_LENGTH = 24 * 60

/** The minutes Zen 2 shows, counted from today's midnight: below 0 is yesterday, from 1440 on is tomorrow. */
export function nowWindow(minute: number): { start: number; end: number } {
  return { start: minute - WINDOW_MINUTES, end: minute + WINDOW_MINUTES }
}

/** The whole hours in a window, counted like the window. */
export function windowHours({ start, end }: { start: number; end: number }): number[] {
  const first = Math.ceil(start / 60)
  return Array.from({ length: Math.floor(end / 60) - first + 1 }, (_, i) => first + i)
}

/** An hour of a window as the hour on the clock. */
export const clockHour = (hour: number): number => ((hour % 24) + 24) % 24

/** How many minutes to add to a time on this date to count it from today's midnight. Only for yesterday, today and tomorrow. */
export function dayShift(date: string, today: string): number {
  if (date === today) return 0
  return date < today ? -DAY_LENGTH : DAY_LENGTH
}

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
