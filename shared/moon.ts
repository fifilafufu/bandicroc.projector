/**
 * The real moon, worked out offline: its phase and where it is in the sky for a date, a clock time and a latitude.
 * Low-precision formulas (about a degree), plenty for a pixel moon. No longitude is needed: the moon is placed by
 * its hour angle from the sun's, and the sun's comes from the clock time of solar noon (shared/sun.ts).
 */
import { cleanLatitude, sunTimes } from './sun'

const RAD = Math.PI / 180
const J2000 = Date.UTC(2000, 0, 1, 12)
const wrap = (deg: number): number => ((deg % 360) + 360) % 360
/** Degrees into −180…180. */
const signed = (deg: number): number => wrap(deg + 180) - 180

interface Place {
  /** Ecliptic longitude and latitude, degrees. */
  lon: number
  lat: number
}

function sunAt(d: number): Place {
  const g = (357.528 + 0.9856003 * d) * RAD
  return { lon: wrap(280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)), lat: 0 }
}

function moonAt(d: number): Place {
  const L = 218.316 + 13.176396 * d
  const M = (134.963 + 13.064993 * d) * RAD
  const Ms = (357.528 + 0.9856003 * d) * RAD
  const D = (297.85 + 12.190749 * d) * RAD
  const F = (93.272 + 13.22935 * d) * RAD
  const lon = L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F)
  return { lon: wrap(lon), lat: 5.128 * Math.sin(F) }
}

/** Right ascension and declination, degrees. */
function equatorial({ lon, lat }: Place, d: number): { ra: number; dec: number } {
  const e = (23.439 - 0.0000004 * d) * RAD
  const l = lon * RAD
  const b = lat * RAD
  const ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)) / RAD
  const dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)) / RAD
  return { ra: wrap(ra), dec }
}

const daysOf = (date: Date): number => (date.getTime() - J2000) / 86_400_000

export interface MoonPhase {
  /** How much of the disc is lit, 0 (new) to 1 (full). */
  lit: number
  /** Growing towards full: lit on the right, seen from the northern hemisphere. */
  waxing: boolean
  /** Degrees from the sun along the sky, 0 (new) to 180 (full). */
  elongation: number
}

export function moonPhase(date: Date): MoonPhase {
  const d = daysOf(date)
  const sun = sunAt(d)
  const moon = moonAt(d)
  const ahead = wrap(moon.lon - sun.lon)
  const elongation = Math.acos(Math.cos(moon.lat * RAD) * Math.cos(ahead * RAD)) / RAD
  return { lit: (1 - Math.cos(elongation * RAD)) / 2, waxing: ahead < 180, elongation }
}

/** The moon's rim on the horizon, as refraction, parallax and its size add up. */
const MOON_HORIZON = 0.125

export interface MoonSky extends MoonPhase {
  /** How far along its path from rising (0) to setting (1); outside 0–1 it's under the horizon. */
  along: number
  up: boolean
}

/**
 * The moon at `minute` (clock time, minutes from midnight) on the day of `date`, at `latitude` (degrees north).
 * `shift` is summer time in minutes, from the date when left out.
 */
export function moonSky(date: Date, minute: number, latitude: number, shift?: number): MoonSky {
  const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minute)
  const d = daysOf(at)
  const sun = equatorial(sunAt(d), d)
  const moon = equatorial(moonAt(d), d)
  const times = sunTimes(date, latitude, shift)
  const noon = (times.sunrise + times.sunset) / 2
  // The sun's hour angle from the clock, and the moon's from how far it is east of the sun.
  const hour = signed((minute - noon) / 4 + sun.ra - moon.ra)
  const phi = cleanLatitude(latitude) * RAD
  const dec = moon.dec * RAD
  const cosArc = (Math.sin(MOON_HORIZON * RAD) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec))
  // Half its time above the horizon, in degrees of hour angle: 0 when it never rises, 180 when it never sets.
  const half = Math.acos(Math.min(1, Math.max(-1, cosArc))) / RAD
  const along = half > 0 ? (hour + half) / (2 * half) : -1
  return { ...moonPhase(at), along, up: half > 0 && Math.abs(hour) < half }
}
