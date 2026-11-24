import { afterEach, describe, expect, it } from 'vitest'
import { applyClock, clockValue, fromWall, hourLabel, instantAt, isTimeZone, parseClock, timeLabel, wallDate, weekdayOrder, zoneOffsetLabel } from '../shared/clock'
import { didTimes, doneEarlyAt, isoAt, scheduleText } from '../shared/classes'
import { dayKey } from '../shared/lessons'
import { weekStartOf } from '../shared/series'
import { periodDates } from '../shared/timeSpent'
import { weekDays, weekdayAt, weekdayOf, weekPlace } from '../shared/week'
import type { TimeBlock } from '../shared/types'

afterEach(() => applyClock({}))

describe('12- or 24-hour times', () => {
  it('shows 24-hour times by default', () => {
    expect(timeLabel(13 * 60 + 5)).toBe('13:05')
    expect(timeLabel(0)).toBe('00:00')
    expect(timeLabel(24 * 60)).toBe('24:00')
    expect(hourLabel(7)).toBe('07:00')
  })

  it('shows 12-hour times with AM and PM', () => {
    applyClock({ timeFormat: '12h' })
    expect(timeLabel(13 * 60 + 5)).toBe('1:05 PM')
    expect(timeLabel(0)).toBe('12:00 AM')
    expect(timeLabel(12 * 60)).toBe('12:00 PM')
    expect(timeLabel(11 * 60 + 59)).toBe('11:59 AM')
    expect(timeLabel(24 * 60)).toBe('12:00 AM')
    expect(hourLabel(0)).toBe('12 AM')
    expect(hourLabel(12)).toBe('12 PM')
    expect(hourLabel(17)).toBe('5 PM')
  })

  it('keeps time box values 24-hour whatever is shown', () => {
    applyClock({ timeFormat: '12h' })
    expect(clockValue(13 * 60 + 5)).toBe('13:05')
  })

  it('reads typed times either way', () => {
    expect(parseClock('13:05')).toBe(13 * 60 + 5)
    expect(parseClock('1305')).toBe(13 * 60 + 5)
    expect(parseClock('9')).toBe(9 * 60)
    expect(parseClock('1:05 pm')).toBe(13 * 60 + 5)
    expect(parseClock('1pm')).toBe(13 * 60)
    expect(parseClock('12 AM')).toBe(0)
    expect(parseClock('12:30 p.m.')).toBe(12 * 60 + 30)
    expect(parseClock('24:00')).toBe(24 * 60)
    expect(parseClock('13 pm')).toBeNull()
    expect(parseClock('10:75')).toBeNull()
    expect(parseClock('25:00')).toBeNull()
    expect(parseClock('')).toBeNull()
  })
})

describe('my time zone', () => {
  it('knows real zones only', () => {
    expect(isTimeZone('America/New_York')).toBe(true)
    expect(isTimeZone('Mars/Olympus')).toBe(false)
    expect(isTimeZone(null)).toBe(false)
    applyClock({ timeZone: 'Mars/Olympus' })
    expect(wallDate(0).getTime()).toBe(0)
  })

  it('reads an instant on the chosen zone’s clock, across the day boundary', () => {
    applyClock({ timeZone: 'America/New_York' })
    // 03:30 UTC on 24 November is 22:30 on 23 November in New York (UTC−5).
    const wall = wallDate(Date.UTC(2026, 10, 24, 3, 30))
    expect(dayKey(wall)).toBe('2026-11-23')
    expect(wall.getHours() * 60 + wall.getMinutes()).toBe(22 * 60 + 30)
  })

  it('follows summer time in the zone', () => {
    applyClock({ timeZone: 'America/New_York' })
    // In July New York is UTC−4.
    const wall = wallDate(Date.UTC(2026, 6, 1, 16, 0))
    expect(wall.getHours()).toBe(12)
    expect(zoneOffsetLabel('America/New_York', Date.UTC(2026, 6, 1))).toBe('UTC−4')
    expect(zoneOffsetLabel('America/New_York', Date.UTC(2026, 10, 24))).toBe('UTC−5')
    expect(zoneOffsetLabel('Asia/Kolkata')).toBe('UTC+5:30')
    expect(zoneOffsetLabel('UTC')).toBe('UTC')
  })

  it('turns a wall time back into the same instant', () => {
    applyClock({ timeZone: 'America/New_York' })
    const t = Date.UTC(2026, 10, 24, 3, 30)
    expect(fromWall(wallDate(t))).toBe(t)
    expect(instantAt('2026-11-23', 22 * 60 + 30)).toBe(t)
    expect(isoAt('2026-11-23', 22 * 60 + 30)).toBe('2026-11-24T03:30:00.000Z')
    // A summer day in Australia, south of the equator.
    applyClock({ timeZone: 'Australia/Sydney' })
    expect(instantAt('2026-01-10', 9 * 60)).toBe(Date.UTC(2026, 0, 9, 22, 0))
  })

  it('reads ticks as times of the block’s day in the chosen zone', () => {
    applyClock({ timeZone: 'America/New_York' })
    // Started 19:20 and done 20:50 on 23 November in New York, which is already the 24th in UTC and in Poland.
    const item = { shownOn: '2026-11-23', start: 19 * 60, end: 21 * 60, startedAt: '2026-11-24T00:20:00.000Z', doneAt: '2026-11-24T01:50:00.000Z' }
    expect(didTimes(item)).toEqual({ from: 19 * 60 + 20, to: 20 * 60 + 50 })
    expect(doneEarlyAt(item)).toBe(20 * 60 + 50)
  })

  it('leaves everything as the PC has it without a zone of its own', () => {
    const t = Date.UTC(2026, 10, 24, 3, 30)
    expect(wallDate(t).getTime()).toBe(t)
    const local = new Date(2026, 10, 23, 22, 30)
    expect(isoAt('2026-11-23', 22 * 60 + 30)).toBe(local.toISOString())
  })
})

describe('the week starts on any day', () => {
  const tuesday = new Date(2026, 10, 24)

  it('starts on Monday by default', () => {
    expect(weekDays(tuesday).map(dayKey)[0]).toBe('2026-11-23')
    expect(weekdayOrder()).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(weekStartOf('2026-11-29')).toBe('2026-11-23')
  })

  it('starts on Wednesday when set, keeping each day its weekday', () => {
    applyClock({ weekStart: 'wednesday' })
    expect(weekDays(tuesday).map(dayKey)[0]).toBe('2026-11-18')
    expect(weekDays(new Date(2026, 10, 25)).map(dayKey)[0]).toBe('2026-11-25')
    expect(weekdayOrder()).toEqual([2, 3, 4, 5, 6, 0, 1])
    expect(weekStartOf('2026-11-24')).toBe('2026-11-18')
    expect(weekPlace(2)).toBe(0)
    expect(weekdayAt(5)).toBe(0)
    applyClock({ weekStart: 'nonsense' as never })
    expect(weekdayOrder()[0]).toBe(0)
  })

  it('starts on Sunday when set, with Sunday the day before Monday', () => {
    applyClock({ weekStart: 'sunday' })
    expect(weekDays(tuesday).map(dayKey)).toEqual(['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'])
    // A Sunday is the first day of its own week.
    expect(weekDays(new Date(2026, 10, 29)).map(dayKey)[0]).toBe('2026-11-29')
    expect(weekStartOf('2026-11-28')).toBe('2026-11-22')
    expect(weekStartOf('2026-11-29')).toBe('2026-11-29')
    expect(periodDates('week', '2026-11-24')).toEqual(['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28'])
    expect(weekdayOrder()).toEqual([6, 0, 1, 2, 3, 4, 5])
  })

  it('keeps stored weekdays counting from Monday', () => {
    applyClock({ weekStart: 'sunday' })
    expect(weekdayOf('2026-11-22')).toBe(6)
    expect(weekdayOf('2026-11-23')).toBe(0)
    // Sunday shows first, Monday second, Saturday last, and back.
    expect(weekPlace(6)).toBe(0)
    expect(weekPlace(0)).toBe(1)
    expect(weekPlace(5)).toBe(6)
    for (let d = 0; d < 7; d++) expect(weekdayAt(weekPlace(d))).toBe(d)
  })

  it('keeps a plan on the same days, listed from the first day of the week', () => {
    const block = { id: 'b', title: 'Gym', emoji: '', color: 'blue-mid', weekday: 0, start: 600, end: 660, schedule: { kind: 'weekdays', weekdays: [0, 2, 6] } } as TimeBlock
    expect(scheduleText(block.schedule!, [], '2026-11-24', block.end)).toContain('Mon, Wed and Sun')
    applyClock({ weekStart: 'sunday' })
    expect(scheduleText(block.schedule!, [], '2026-11-24', block.end)).toContain('Sun, Mon and Wed')
  })
})

describe('zones to pick from', () => {
  it('go from UTC−12 to UTC+12, west to east, with the Etc sign the other way round', async () => {
    const { offsetZones } = await import('../shared/clock')
    const zones = offsetZones()
    expect(zones).toHaveLength(25)
    expect(zones[0]).toMatchObject({ zone: 'Etc/GMT+12', label: 'UTC−12' })
    expect(zones[12]).toMatchObject({ zone: 'UTC', label: 'UTC', places: 'London, Lisbon, Dublin, Accra' })
    expect(zones[13].places).toContain('Berlin')
    expect(zones[24]).toMatchObject({ zone: 'Etc/GMT-12', label: 'UTC+12' })
    expect(zones.every((z) => z.places)).toBe(true)
    for (const z of zones) expect(zoneOffsetLabel(z.zone, Date.UTC(2026, 6, 1))).toBe(z.label)
  })
})
