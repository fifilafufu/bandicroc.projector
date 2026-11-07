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
