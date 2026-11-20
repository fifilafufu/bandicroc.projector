import type { ZenNights, ZenScene } from './types'
import { blendAt, mixHex, readableOn, type Keyframe } from './pixel'
import { frames, type Moment } from './zen'

/**
 * The zen scenes of the Aero theme (a theme with the gloss finish, shared/finish.ts): smooth and glossy instead of
 * pixel art. Forest is a grassland hill, Mountains is underwater, Koi is glossy water seen from above. All three
 * share one set of colours through the day, so they read as one family; the text plate and ink are worked out the
 * same way as for the pixel scenes, so the text stays at 7:1 or more.
 */
export const AERO_KEYS = [
  'skyTop', 'skyLow', 'haze', 'sunGlow', 'cloud', 'cloudShade', 'aurora', 'auroraB', 'star',
  'hillFar', 'grassLit', 'grassDark', 'flower',
  'waterTop', 'waterMid', 'waterDeep', 'caustic', 'sand', 'weed'
] as const
export type AeroColors = Record<(typeof AERO_KEYS)[number], string>

/** Bright Aero blues and greens by day, warm at golden hour and sunset, deep blue with aurora at night. */
const AERO: Record<Moment, string> = {
  night: '#030c2a #163f7e #2a64a8 #5a80c0 #22406e #0e2048 #30f0b0 #3a8cff #ffffff #081a36 #1d6a5e #041a20 #9ac8ff #14548a #0a3466 #020c2a #6ac8ff #22405a #145048',
  dawn: '#5a7ad0 #ffd6c0 #ffe0c8 #ffe0b0 #ffe8f0 #b8b8d8 #b0a0f0 #ffc0d8 #ffffff #8aa8b8 #90c070 #2e6e4a #ffe8f0 #8ac8f0 #3a88c8 #1a3a7a #ffe8f0 #e0c8b8 #4a9a70',
  morning: '#4aa6e8 #e2f4ff #fff6e0 #fff1c8 #ffffff #d8e6f2 #8ff0d0 #9ad8ff #ffffff #9ad6b8 #a8e050 #3a9a34 #ffffff #82e4ff #2ab0e0 #0e5a98 #f0ffff #f2e4b8 #58c460',
  day: '#1f8fe0 #bfe9ff #ffffff #fffbe0 #ffffff #cfe4f5 #7cf0c8 #6ec8ff #ffffff #8fd0b0 #9be03c #2f9a2a #ffffff #6fe0ff #18a8e0 #0a4f96 #e8ffff #f0e2b0 #4cc85a',
  afternoon: '#2a92dc #d4f0ff #fff8e8 #fff4d0 #ffffff #d0e0f0 #7cf0c8 #6ec8ff #ffffff #94cfa8 #a6dc3c #349228 #ffffff #70dcff #1aa2dc #0c4e90 #f0ffff #f0dca8 #50c050',
  golden: '#3a7cc8 #ffe0a0 #ffd890 #ffe6a0 #fff0d8 #d8b8a8 #ffd080 #ffb0a0 #ffffff #a8b890 #c8d040 #4a8424 #fff4d8 #8ad8e8 #2a94c8 #12407e #fff0c0 #f0d098 #6ab048',
  sunset: '#2c4c9c #ffa078 #ffb088 #ffc890 #ffc8b8 #9878a0 #ff90b0 #b090f0 #ffffff #7a7898 #a0a050 #3a5a2e #ffe0d0 #7ab0d8 #2a6aa8 #14306a #ffd0b0 #d0a888 #4a8a58',
  blue: '#0c2a6a #3a68b8 #6a90d8 #9ab8f0 #5a78b8 #2a4280 #40e0b0 #5aa0ff #ffffff #142e58 #2a7a6a #0a2c34 #b8d8ff #2a80b8 #12508a #061c48 #9ad8ff #4a6a88 #1e6a60'
}

/** Balmy nights: a violet sky with a pink and turquoise aurora instead of the cool blue one. */
const AERO_BALMY: Partial<Record<Moment, string>> = {
  blue: '#2a1a6a #8a5ab8 #c080c8 #e0a8e0 #7a5aa8 #3a2a70 #ff70c0 #a070ff #ffffff #3a2a68 #3a6a70 #1a2a48 #ffd0f0 #3a78b8 #24488a #0e1a48 #d0b0ff #6a5a88 #2a6a68',
  night: '#120a38 #3e2480 #6a3aa0 #a080d0 #3a2a6a #1a1040 #e060ff #40e0d0 #ffffff #140f34 #1a4a5a #0a1a2c #e0c0ff #1e5a8a #102e66 #040a2a #a0a0ff #2a3058 #18484a'
}

const AERO_FRAMES: Record<ZenNights, Keyframe<(typeof AERO_KEYS)[number]>[]> = {
  crisp: frames(AERO_KEYS, AERO),
  balmy: frames(AERO_KEYS, { ...AERO, ...AERO_BALMY })
}

/** The Aero colours at a scene minute, and the plate and text that sit on the part of the scene behind the text. */
export function aeroZenColors(scene: ZenScene, minute: number, nights: ZenNights = 'crisp'): { scene: AeroColors; sky: string; plate: string; ink: string; ink2: string; orb: string; light: string } {
  const colors = blendAt(AERO_FRAMES[nights], minute)
  const sky = scene === 'koi' ? colors.waterMid : scene === 'mountain' ? mixHex(colors.waterTop, colors.waterMid, 0.5) : mixHex(colors.skyTop, colors.skyLow, 0.3)
  return { scene: colors, sky, light: colors.sunGlow, ...readableOn(sky) }
}
