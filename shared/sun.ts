/**
 * When the sun rises and sets on a date, and the "sun clock" that the zen scenes and day themes follow.
 * Their colours are drawn for one reference day (sunrise 06:00, sunset 20:00). The sun clock maps the real time
 * onto it: daylight from real sunrise to sunset becomes 06:00–20:00, and the night the rest. So in winter the
 * evening comes earlier and its twilight lasts longer, as it does outside. Offline: only the latitude is used,
 * and the clock time of noon comes from the time zone and summer time.
 */
import { clockNow } from './clock'

export const REF_SUNRISE = 6 * 60
export const REF_SUNSET = 20 * 60

export const LATITUDE_DEFAULT = 50
/** Past the polar circles the sun can stay up or down all day; the scenes need a sunrise and a sunset. */
export const LATITUDE_MAX = 66

export const cleanLatitude = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(LATITUDE_MAX, Math.max(-LATITUDE_MAX, value))) : LATITUDE_DEFAULT

export interface SunTimes {
  /** Minutes from midnight, local clock time. */
  sunrise: number
  sunset: number
}

const RAD = Math.PI / 180

const dayOfYear = (date: Date): number => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 86_400_000)

/** Minutes the clock is ahead for summer time on this date. */
export function summerTime(date: Date): number {
  const year = date.getFullYear()
  const standard = Math.max(new Date(year, 0, 1).getTimezoneOffset(), new Date(year, 6, 1).getTimezoneOffset())
  return standard - date.getTimezoneOffset()
}

/** Sunrise and sunset on `date` at `latitude` (degrees north). `shift` is summer time in minutes (from the date when left out). */
export function sunTimes(date: Date, latitude: number, shift = summerTime(date)): SunTimes {
  const n = dayOfYear(date)
  const declination = 23.44 * Math.sin((2 * Math.PI * (284 + n)) / 365) * RAD
  const phi = cleanLatitude(latitude) * RAD
  // The sun's centre 0.833° under the horizon: refraction and the sun's own size.
  const cosH = (Math.sin(-0.833 * RAD) - Math.sin(phi) * Math.sin(declination)) / (Math.cos(phi) * Math.cos(declination))
  // Kept between 4 and 20 hours of daylight, so there's always an evening.
  const halfDay = Math.min(600, Math.max(120, (Math.acos(Math.min(1, Math.max(-1, cosH))) / RAD) * 4))
  // Equation of time: how far sundial noon is from clock noon over the year.
  const b = (2 * Math.PI * (n - 81)) / 364
  const noon = 720 - (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) + shift
  return { sunrise: Math.round(noon - halfDay), sunset: Math.round(noon + halfDay) }
}

/** The real minute of the day as a minute of the scenes' reference day. */
export function sceneMinute(minute: number, { sunrise, sunset }: SunTimes): number {
  const m = ((minute % 1440) + 1440) % 1440
  if (m >= sunrise && m < sunset) return REF_SUNRISE + ((m - sunrise) / (sunset - sunrise)) * (REF_SUNSET - REF_SUNRISE)
  const sinceSunset = (m - sunset + 1440) % 1440
  const night = 1440 - (sunset - sunrise)
  return (REF_SUNSET + (sinceSunset / night) * (1440 - (REF_SUNSET - REF_SUNRISE))) % 1440
}

/** The scene minute right now (or at `minute` today) at `latitude`. */
export function sunClock(latitude: number, minute?: number, date = clockNow()): number {
  return sceneMinute(minute ?? date.getHours() * 60 + date.getMinutes(), sunTimes(date, latitude))
}
