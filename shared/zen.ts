import type { ZenNights, ZenScene } from './types'
import { REF_SUNRISE, REF_SUNSET } from './sun'
import { blendAt, mixHex, readableOn, type Keyframe } from './pixel'
import { DAY_MINUTES, durationLabel, timeLabel } from './blocks'

/** When each keyframe of the scene colours is, in minutes from midnight. Between two of them the colours blend minute by minute. */
const AT = { night: 0, lateNight: 270, dawn: 330, morning: 450, day: 750, afternoon: 990, golden: 1125, sunset: 1200, blue: 1245, evening: 1305 }
const FRAME_ORDER = ['night', 'lateNight', 'dawn', 'morning', 'day', 'afternoon', 'golden', 'sunset', 'blue', 'evening'] as const
export type Moment = 'night' | 'dawn' | 'morning' | 'day' | 'afternoon' | 'golden' | 'sunset' | 'blue'
const MOMENT_OF: Record<(typeof FRAME_ORDER)[number], Moment> = { night: 'night', lateNight: 'night', dawn: 'dawn', morning: 'morning', day: 'day', afternoon: 'afternoon', golden: 'golden', sunset: 'sunset', blue: 'blue', evening: 'night' }

/** Turns a table of colours per moment into keyframes. Each row lists the colours in the order of `keys`. */
export function frames<K extends string>(keys: readonly K[], table: Record<Moment, string>): Keyframe<K>[] {
  return FRAME_ORDER.map((name) => {
    const row = table[MOMENT_OF[name]].split(' ')
    return { at: AT[name], colors: Object.fromEntries(keys.map((key, i) => [key, row[i]])) as Record<K, string> }
  })
}

const SKY_KEYS = ['skyTop', 'skyLow', 'glow', 'light', 'halo', 'cloud', 'cloudLit', 'cloudShade', 'star'] as const
/** Forest: Ochre teal. Muted ochre and brown hills under blue-grey far ridges, a grey-teal sky with a golden band low down, teal water. */
const FOREST_SKY: Record<Moment, string> = {
  night: '#111a2a #22304a #2a3650 #e9e6d6 #8e9ab8 #1e2638 #384660 #151c2c #f2efe0',
  dawn: '#4a5470 #e0b49a #eec4a0 #fff0d4 #f0c8a8 #a6909a #f6d8c0 #6c6276 #fff4e0',
  morning: '#7c97a6 #d8dacc #f0dcb0 #fff8e4 #f2e6c8 #e6e4dc #fffcf2 #a4a8b0 #ffffff',
  day: '#8299a2 #ddd6c2 #eed8a8 #fff4dc #f0e0c0 #e8e2d8 #fffaf0 #aaa6aa #ffffff',
  afternoon: '#8a9a9c #e2d4b8 #f0d29a #fff0d0 #f0dcb4 #e8dccc #fff6e6 #aca2a2 #ffffff',
  golden: '#8a8e94 #e8c79a #f2c27a #ffe8b8 #f2cf98 #d8c2a8 #ffecc8 #8e8490 #fff4e0',
  sunset: '#6e6a80 #e2a27a #eca468 #ffd49a #eca878 #b48a86 #f6bc8c #5e5266 #fff0dc',
  blue: '#33405e #6a6f8a #8c7e8e #f0e6d0 #7e819c #3c4460 #6c6a86 #2a3050 #f2efe0'
}

const MOUNTAIN_KEYS = ['far', 'far2', 'mid', 'near', 'forestA', 'forestB', 'haze', 'pine', 'pineRim', 'shrub'] as const
/** Mountains: Larch dusk. A pale blue sky with a peach band low down, lavender-grey far ridges, ochre larch slopes, dark forest. */
const MOUNTAIN_SKY: Record<Moment, string> = {
  night: '#0f1628 #1e2a46 #26324e #e9e6d6 #8e9ab8 #1c2438 #36425e #141a2c #f2efe0',
  dawn: '#56607e #e4b49a #ecc0a0 #fff0d4 #f0c8a8 #a8939e #f6d6c0 #6e6478 #fff4e0',
  morning: '#86a4c0 #dcd8cc #f0d8b0 #fff6e4 #f2e2c8 #eaeae4 #fffcf4 #a4aab6 #ffffff',
  day: '#8aa6c0 #e2d2bc #eecb98 #fff2d8 #f2dcb8 #ece6dc #fff8ec #a8a8b4 #ffffff',
  afternoon: '#8e9cb4 #e8cfae #f0c488 #ffeecc #f2d6a8 #ece0d0 #fff4e2 #aaa2aa #ffffff',
  golden: '#8a8ea8 #ecc290 #f4b670 #ffe6b4 #f2c890 #dcc4ac #ffe6c4 #928496 #fff4e0',
  sunset: '#6a6a8a #e8a07a #f0a064 #ffd49a #eca478 #b08484 #f4b484 #5e5068 #fff0dc',
  blue: '#2e3a5c #626a8c #86789a #f0e6d0 #7e819c #384260 #6a6888 #283050 #f2efe0'
}
const MOUNTAIN: Record<Moment, string> = {
  night: '#24304a #1c2438 #141a1e #1a1c1c #0c1014 #2a2620 #2a3452 #0d0f15 #22263a #181a18',
  dawn: '#8e8aa2 #6c6a84 #343a34 #7a5a2e #12201a #c08a44 #c8b0b0 #0e1a14 #c88a46 #806a48',
  morning: '#9ca2b6 #767e94 #3e4a3c #9a6c26 #142a22 #e09c3a #d0ccce #0e2018 #dc983e #a49060',
  day: '#9a9cb0 #74788e #3e463a #a06e24 #142820 #e89c34 #cfc6c4 #0e2018 #e2943a #a88e5c',
  afternoon: '#9c98ac #767288 #40443a #a86c22 #162620 #ec9830 #d0c2bc #0e1e18 #e8903a #ae8a54',
  golden: '#9c8ea6 #786a86 #40403a #b0661e #18241e #f0902c #d4b4a8 #0e1a16 #ec8a34 #b4824a',
  sunset: '#86769a #625478 #36342e #8a4e1c #141c18 #d0742a #c09a98 #0a120e #e07a30 #8a6038',
  blue: '#4c4c70 #3c3e5c #222628 #3a3024 #10161a #5e4a34 #5a5a7c #0d0f15 #5a4838 #3a3428'
}

const FOREST_KEYS = ['far', 'mid', 'bank', 'forestA', 'forestB', 'water', 'pine', 'pineRim'] as const
const FOREST: Record<Moment, string> = {
  night: '#26304a #181c22 #22221e #101214 #2a2820 #18283a #0d0f15 #2a2a2a',
  dawn: '#8a8698 #4e4632 #7a6a40 #2a2a1e #a0884a #567888 #18201c #b8905a',
  morning: '#8c9aa6 #6a6036 #a2883e #30301e #c8a04c #45888c #1a2220 #cfa456',
  day: '#8a96a2 #6e5e34 #a8883c #33301e #d0a24a #3f8486 #1c2220 #d0a050',
  afternoon: '#8e94a0 #725a30 #b08a3a #35301c #d8a446 #3e8082 #1c201e #d8a24a',
  golden: '#8a8a98 #74522c #b47c34 #34281a #dc9a40 #3c7478 #1a1c1c #e09a40',
  sunset: '#76708a #5e3e2c #94602e #2a1e18 #c07a38 #36606c #141418 #d4843a',
  blue: '#4a5070 #2e3036 #3e3a2e #1a1c20 #4e4434 #2a4656 #0e1014 #5a5048'
}

const POND_KEYS = ['water', 'deep', 'shade', 'glint', 'pad', 'padDark', 'padLight', 'vein', 'petal', 'petalLight', 'heart', 'light'] as const
const POND: Record<Moment, string> = {
  night: '#0f2233 #0a1928 #07121d #9ab4c8 #1f4238 #142c25 #2d5848 #16332c #b9a8c2 #d9cde0 #d8cc8e #dfe6e4',
  dawn: '#a9c2bc #93ada9 #7d9894 #ffe6d6 #7d9a6d #5c7a50 #9cb882 #66845a #f4a9b8 #fbd3da #f7df8e #fff1cf',
  morning: '#8fd0c8 #74bcb6 #5aa6a2 #eafcf6 #4f9a5f #377a46 #74b86e #3c8250 #f7b0c6 #fde0ea #f9dd7a #fffbe8',
  day: '#7fc9c9 #66b6b8 #4f9fa4 #f2fffb #4a985a #327842 #70b86a #3a7f4c #f7b6cc #fde4ee #f9dd7a #ffffff',
  afternoon: '#8cc2b4 #74ada2 #5c968e #fff6dc #55945a #3a7444 #7cb46a #437a4c #f4adc0 #fbdde6 #f6d670 #fff4d6',
  golden: '#6f8f9c #5b7b8a #476676 #f6dcb0 #4a7a5a #305842 #6a9a6a #3a604a #e9a0b4 #f6cfda #f2c874 #fff0c8',
  sunset: '#5a5f84 #4a4f74 #3a3e62 #f4b88a #3f6152 #2a463c #5a7e66 #304d42 #e594aa #f2c4d0 #f2c071 #ffd9a0',
  blue: '#2c3858 #222d4b #19223c #8a94b8 #2a4a44 #1b3330 #3c605a #213c36 #c4a4c4 #e0cbe0 #e2cf90 #f0ead6'
}

/**
 * Balmy nights: the blue hour and the night of each scene, warm and lively instead of cool. A violet sky with a
 * rosy glow instead of navy, and water that stays turquoise.
 */
const BALMY: Record<'forestSky' | 'mountainSky' | 'forest' | 'mountain' | 'pond', Partial<Record<Moment, string>>> = {
  mountainSky: {
    blue: '#3a2c62 #b06a80 #d08a78 #ffe6c0 #e8a08a #5a3e70 #d88a90 #3a2a5e #fff0dc',
    night: '#1c1640 #3e2a5e #5a3466 #fff0d0 #c08aaa #2e2656 #6a4a7e #20184a #fff4e0'
  },
  forestSky: {
    blue: '#3a2c5c #a8687a #c88878 #ffe6c0 #e0a088 #5a4068 #c88890 #3a2a58 #fff0dc',
    night: '#1c1638 #3a2a52 #523460 #fff0d0 #c08aaa #2c2450 #644a78 #20184a #fff4e0'
  },
  forest: {
    blue: '#6a5070 #4a3a40 #5a4a36 #2a2228 #7a5a40 #3a5a6a #141018 #8a6048',
    night: '#3a2c52 #2a2230 #32302a #18141e #3a3028 #22445a #0c0a12 #3a3030'
  },
  mountain: {
    blue: '#7a5a7a #5e4a6a #3a3438 #6a4a30 #1a1a1e #a06a3a #a07088 #0e1210 #8a5a40 #4a3a2e',
    night: '#4a3a62 #3a2e52 #242030 #2a2224 #121218 #3a2c28 #5a4470 #0d0f15 #3a2a48 #1e1a1c'
  },
  pond: {
    blue: '#2a7a88 #1e6a7a #165a6a #f0c8b0 #2e6a52 #1e4a3c #4a8a6a #24503e #f0a0b8 #fbd0dc #f6d07a #ffe6c0',
    night: '#1a6878 #12586a #0c4858 #6ac8c0 #1e4a40 #12322c #2e6a58 #1a3c34 #d098b8 #ecc8dc #ecd08a #f0f0d0'
  }
}

const join = (a: Record<Moment, string>, b: Record<Moment, string>) => Object.fromEntries(Object.keys(a).map((m) => [m, `${a[m as Moment]} ${b[m as Moment]}`])) as Record<Moment, string>
const balmy = (table: Record<Moment, string>, rows: Partial<Record<Moment, string>>) => ({ ...table, ...rows })

const MOUNTAIN_FRAMES = frames([...SKY_KEYS, ...MOUNTAIN_KEYS], join(MOUNTAIN_SKY, MOUNTAIN))
const FOREST_FRAMES = frames([...SKY_KEYS, ...FOREST_KEYS], join(FOREST_SKY, FOREST))
const POND_FRAMES = frames(POND_KEYS, POND)

/** The keyframes of each scene, for crisp and for balmy nights. */
const SCENE_FRAMES: Record<ZenNights, Record<ZenScene, Keyframe<string>[]>> = {
  crisp: { mountain: MOUNTAIN_FRAMES, forest: FOREST_FRAMES, koi: POND_FRAMES },
  balmy: {
    mountain: frames([...SKY_KEYS, ...MOUNTAIN_KEYS], join(balmy(MOUNTAIN_SKY, BALMY.mountainSky), balmy(MOUNTAIN, BALMY.mountain))),
    forest: frames([...SKY_KEYS, ...FOREST_KEYS], join(balmy(FOREST_SKY, BALMY.forestSky), balmy(FOREST, BALMY.forest))),
    koi: frames(POND_KEYS, balmy(POND, BALMY.pond))
  }
}

export type MountainColors = Record<(typeof SKY_KEYS)[number] | (typeof MOUNTAIN_KEYS)[number], string>
export type ForestColors = Record<(typeof SKY_KEYS)[number] | (typeof FOREST_KEYS)[number], string>
export type PondColors = Record<(typeof POND_KEYS)[number], string>
export type SceneColors = MountainColors | ForestColors | PondColors

/** The colours of a scene at one minute, and the plate and text that sit on it. `sky` is what the text plate starts from. */
export function zenColors(scene: ZenScene, minute: number, nights: ZenNights = 'crisp'): { scene: SceneColors; sky: string; plate: string; ink: string; ink2: string; orb: string; light: string } {
  const colors = blendAt<string>(SCENE_FRAMES[nights][scene], minute)
  if (scene === 'koi') {
    const pond = colors as PondColors
    return { scene: pond, sky: pond.water, light: pond.light, ...readableOn(pond.water) }
  }
  const land = colors as MountainColors
  const sky = mixHex(land.skyTop, land.skyLow, 0.3)
  return { scene: colors as SceneColors, sky, light: land.light, ...readableOn(sky) }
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

/** Where the sun or moon is, as parts of the scene's width and height: between the text and the day panel, and low enough that a wide window doesn't cut it off. */
export function skyBody(minute: number): { body: 'sun' | 'moon'; x: number; y: number } {
  const sun = minute >= DAWN && minute < NIGHT
  const passed = sun ? (minute - DAWN) / (NIGHT - DAWN) : ((minute - NIGHT + DAY_MINUTES) % DAY_MINUTES) / (DAY_MINUTES - (NIGHT - DAWN))
  return { body: sun ? 'sun' : 'moon', ...skyArc(passed) }
}

/** A point on the low arc the sun and moon cross: 0 where they come up, 1 where they go down. */
const skyArc = (passed: number): { x: number; y: number } => ({ x: 0.42 + 0.2 * passed, y: 0.62 - 0.26 * Math.sin(Math.PI * passed) })

/** Under this much lit, the moon is too thin to see. */
const MOON_SEEN = 0.03

export interface SkyBodies {
  /** Parts of the scene's width and height, as skyBody. Null when down. */
  sun: { x: number; y: number } | null
  /** `lit` 0–1, whether the lit side is on the right of the picture as drawn, and `low` 1 at the horizon, 0 once clear of it. */
  moon: { x: number; y: number; low: number; lit: number; litRight: boolean } | null
}

/**
 * The sun and moon at a scene minute. The moon's `along` (0 rising, 1 setting, shared/moon.ts) is put on the same arc
 * as the sun: real sunrise and sunset fall at 06:00 and 20:00 of the scene's day, so its rising matches the sun's.
 */
export function skyBodies(minute: number, moon: { along: number; lit: number; litRight: boolean } | null): SkyBodies {
  const sun = minute >= DAWN && minute < NIGHT ? skyArc((minute - DAWN) / (NIGHT - DAWN)) : null
  if (!moon || moon.lit < MOON_SEEN) return { sun, moon: null }
  const rise = (REF_SUNRISE - DAWN) / (NIGHT - DAWN)
  const set = (REF_SUNSET - DAWN) / (NIGHT - DAWN)
  if (moon.along <= 0 || moon.along >= 1) return { sun, moon: null }
  // Near its rising and setting it sinks below the arc, slowly at first, behind the hills, so it reaches the horizon at its real time.
  const low = Math.max(0, 1 - Math.min(moon.along, 1 - moon.along) / MOON_SINKING)
  const { x, y } = skyArc(rise + moon.along * (set - rise))
  return { sun, moon: { x, y: y + MOON_SINK * low * low, low, lit: moon.lit, litRight: moon.litRight } }
}

/** How much of its way up (from rising) or down (to setting) the moon spends sinking behind the hills: about an hour. */
const MOON_SINKING = 0.1
/** How far below its arc it is at the horizon, as a part of the scene's height: under the far hills of every scene. */
const MOON_SINK = 0.26

/** Where the light comes from, for rims and shading: the sun, else the moon, else the middle of the arc. */
export const lightX = (sky: SkyBodies): number => (sky.sun ?? sky.moon ?? skyArc(0.5)).x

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
  /** The minute it was ticked done, when that was before its planned end. */
  doneAt?: number
}

/** What the day looks like now: one line, and a second one under it when a block was finished early. */
export interface DayStatus {
  text: string
  then?: string
}

/** What's on now and what's next today, how much is planned on another day, and the time freed by a block finished early. */
export function dayStatus(items: DayItem[], minuteNow: number | null): DayStatus {
  const planned = items.filter((item) => !item.cancelled).sort((a, b) => a.start - b.start || a.end - b.end)
  if (minuteNow === null) {
    if (planned.length === 0) return { text: 'Nothing planned' }
    return { text: planned.length === 1 ? '1 thing planned' : `${planned.length} things planned` }
  }
  const finished = (item: DayItem) => item.doneAt !== undefined && item.doneAt <= minuteNow
  const current = planned.find((item) => item.start <= minuteNow && minuteNow < item.end && !finished(item))
  if (current) return { text: `${current.title} now, ${durationLabel(current.end - minuteNow)} left` }
  const next = planned.find((item) => item.start > minuteNow && !finished(item))
  const nextText = next && `${durationLabel(next.start - minuteNow)} until ${next.title} at ${timeLabel(next.start)}`
  const early = planned.filter((item) => finished(item) && item.start <= minuteNow && minuteNow < item.end).at(-1)
  if (early) return { text: `${early.title} done · ${durationLabel(early.end - Math.max(early.doneAt!, early.start))} freed up`, then: nextText ?? 'Free for the rest of the day' }
  if (nextText) return { text: nextText }
  return { text: planned.length ? 'That’s everything for today' : 'Nothing planned today' }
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
