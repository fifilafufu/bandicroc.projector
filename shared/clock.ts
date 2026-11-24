/**
 * How the app tells the time: 24- or 12-hour, the time zone it lives on and the day weeks start on.
 * Each process sets it from settings (`applyClock`); everything that shows a time or asks what "now" is goes
 * through here.
 *
 * A time zone of its own works with "wall" dates: Date objects whose local fields (getHours, getDate, …) are the
 * clock in that zone, so the rest of the code can keep reading local fields. Ticks are stored as real instants
 * (ISO) and turned into wall dates when read.
 */
export type TimeFormat = '24h' | '12h'
/** The day the week starts on: any of the seven. */
export type WeekStart = 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday'

export interface ClockSettings {
  timeFormat: TimeFormat
  /** An IANA time zone such as "America/New_York"; null is the PC's own. */
  timeZone: string | null
  weekStart: WeekStart
}

export const TIME_FORMATS: TimeFormat[] = ['24h', '12h']
/** In weekday order, Monday first: a start's place here is its weekday (0 for Monday). */
export const WEEK_STARTS: WeekStart[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

let clock: ClockSettings = { timeFormat: '24h', timeZone: null, weekStart: 'monday' }

/** Whether the JS engine knows this time zone. */
export function isTimeZone(zone: unknown): zone is string {
  if (typeof zone !== 'string' || zone === '') return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone })
    return true
  } catch {
    return false
  }
}

/** Sets how the app tells the time; anything unknown falls back to the default. */
export function applyClock(settings: Partial<ClockSettings>): void {
  clock = {
    timeFormat: settings.timeFormat === '12h' ? '12h' : '24h',
    timeZone: isTimeZone(settings.timeZone) ? settings.timeZone : null,
    weekStart: settings.weekStart && WEEK_STARTS.includes(settings.weekStart) ? settings.weekStart : 'monday'
  }
}

export const clockSettings = (): ClockSettings => clock

// ---- Times as text ----

const pad = (n: number) => String(n).padStart(2, '0')

/** 13:05 as a time box value: always 24-hour, 00:00–23:59 (24:00 for the end of the day). */
export const clockValue = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`

/** A minute of the day as the app shows it: 13:05, or 1:05 PM. 24:00 (the end of the day) is 12:00 AM. */
export function timeLabel(minutes: number, format: TimeFormat = clock.timeFormat): string {
  if (format === '24h') return clockValue(minutes)
  const hour = Math.floor(minutes / 60) % 24
  return `${hour % 12 || 12}:${pad(minutes % 60)} ${hour < 12 ? 'AM' : 'PM'}`
}

/** An hour line of the grid: 13:00, or 1 PM. */
export function hourLabel(hour: number, format: TimeFormat = clock.timeFormat): string {
  if (format === '24h') return `${pad(hour)}:00`
  const h = hour % 24
  return `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
}

/**
 * A typed time as minutes of the day: "13:05", "1305", "9", "1:05 pm", "1pm", "12 am". Null when it isn't one.
 * "24:00" is the end of the day.
 */
export function parseClock(text: string): number | null {
  const m = text.trim().toLowerCase().replace(/\./g, '').match(/^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a|p)?$/)
  if (!m) return null
  let hour = Number(m[1])
  const minute = m[2] === undefined ? 0 : Number(m[2])
  if (minute > 59) return null
  if (m[3]) {
    if (hour < 1 || hour > 12) return null
    hour = (hour % 12) + (m[3].startsWith('p') ? 12 : 0)
  } else if (hour > 24 || (hour === 24 && minute > 0)) return null
  return hour * 60 + minute
}

// ---- The time zone ----

const formats = new Map<string, Intl.DateTimeFormat>()
function format(zone: string): Intl.DateTimeFormat {
  let f = formats.get(zone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    formats.set(zone, f)
  }
  return f
}

/** Year, month (1–12), day, hour, minute, second of an instant in a zone. */
function partsIn(zone: string, t: number): number[] {
  const parts = format(zone).formatToParts(new Date(t))
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value)
  return [get('year'), get('month'), get('day'), get('hour') % 24, get('minute'), get('second')]
}

/** How far a zone's clock is ahead of UTC at an instant, in ms. */
function offsetAt(zone: string, t: number): number {
  const [y, mo, d, h, mi, s] = partsIn(zone, t)
  return Date.UTC(y, mo - 1, d, h, mi, s) - (t - (((t % 1000) + 1000) % 1000))
}

/** An instant as a wall date: its local fields are the clock in the chosen zone. */
export function wallDate(at: Date | number | string = Date.now()): Date {
  const t = typeof at === 'number' ? at : typeof at === 'string' ? Date.parse(at) : at.getTime()
  if (!clock.timeZone || !Number.isFinite(t)) return new Date(t)
  const [y, mo, d, h, mi, s] = partsIn(clock.timeZone, t)
  return new Date(y, mo - 1, d, h, mi, s, ((t % 1000) + 1000) % 1000)
}

/** Now, as a wall date. */
export const clockNow = (): Date => wallDate(Date.now())

/** The instant (ms) a wall date stands for. */
export function fromWall(wall: Date): number {
  if (!clock.timeZone) return wall.getTime()
  const zone = clock.timeZone
  const utc = Date.UTC(wall.getFullYear(), wall.getMonth(), wall.getDate(), wall.getHours(), wall.getMinutes(), wall.getSeconds(), wall.getMilliseconds())
  const first = utc - offsetAt(zone, utc)
  return utc - offsetAt(zone, first)
}

/** The instant (ms) of a minute of a date like 2026-11-24 on the app's clock. */
export function instantAt(date: string, minute: number): number {
  const [y, m, d] = date.split('-').map(Number)
  return fromWall(new Date(y, m - 1, d, 0, minute))
}

/** The PC's own time zone. */
export const pcTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone

/**
 * The zones to pick from: UTC−12 to UTC+12 in whole hours, west to east. They are the fixed "Etc/GMT" zones, whose
 * sign is the other way round (Etc/GMT+5 is UTC−5), so they never shift for summer time.
 */
export function offsetZones(): { zone: string; label: string; places: string }[] {
  return Array.from({ length: 25 }, (_, i) => {
    const hours = i - 12
    return { zone: hours === 0 ? 'UTC' : `Etc/GMT${hours < 0 ? '+' : '-'}${Math.abs(hours)}`, label: hours === 0 ? 'UTC' : `UTC${hours < 0 ? '−' : '+'}${Math.abs(hours)}`, places: ZONE_PLACES[i] }
  })
}

/** Well-known places on each offset from UTC−12 to UTC+12, on their winter (standard) time. */
const ZONE_PLACES = [
  'Baker Island',
  'Pago Pago, Niue',
  'Honolulu, Tahiti',
  'Anchorage, Juneau',
  'Los Angeles, Vancouver, Tijuana',
  'Denver, Phoenix, Calgary',
  'Chicago, Mexico City, Guatemala',
  'New York, Toronto, Bogotá, Lima',
  'Halifax, Caracas, La Paz, Santo Domingo',
  'São Paulo, Buenos Aires, Montevideo',
  'Fernando de Noronha, South Georgia',
  'Azores, Cape Verde',
  'London, Lisbon, Dublin, Accra',
  'Berlin, Paris, Warsaw, Rome, Lagos',
  'Athens, Kyiv, Cairo, Johannesburg',
  'Moscow, Istanbul, Riyadh, Nairobi',
  'Dubai, Baku, Tbilisi',
  'Karachi, Tashkent',
  'Dhaka, Bishkek',
  'Bangkok, Jakarta, Hanoi',
  'Beijing, Singapore, Perth, Manila',
  'Tokyo, Seoul',
  'Brisbane, Sydney, Vladivostok',
  'Nouméa, Solomon Islands, Magadan',
  'Auckland, Fiji, Kamchatka'
]

/** A zone's offset from UTC right now: "UTC−5", "UTC+1", "UTC+5:30". */
export function zoneOffsetLabel(zone: string, at = Date.now()): string {
  const minutes = Math.round(offsetAt(zone, at) / 60_000)
  if (minutes === 0) return 'UTC'
  const abs = Math.abs(minutes)
  return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(abs / 60)}${abs % 60 ? `:${pad(abs % 60)}` : ''}`
}

// ---- The week ----

/** The weekday (0 for Monday) the week starts on. */
export const firstWeekday = (start: WeekStart = clock.weekStart): number => Math.max(0, WEEK_STARTS.indexOf(start))

/** The weekdays (0 for Monday) in the order the week shows them. */
export const weekdayOrder = (start: WeekStart = clock.weekStart): number[] => Array.from({ length: 7 }, (_, i) => (i + firstWeekday(start)) % 7)
