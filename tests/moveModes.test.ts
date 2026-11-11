import { describe, expect, it } from 'vitest'
import { applyMove, classesInWeek, daysBetween, type CalendarClass, type MoveMode } from '../shared/classes'
import type { ClassRecord, TimeBlock } from '../shared/types'

// Monday 2 November 2026 and the week after. "Now" is that Monday, so moves change things from this week on.
const THIS_WEEK = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08']
const NEXT_WEEK = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']
const TODAY = THIS_WEEK[0]

// Monday and Wednesday at 10:00.
const block: TimeBlock = { id: 'b', title: 'History', emoji: '', color: 'blue-mid', weekday: 0, start: 600, end: 660, schedule: { kind: 'weekdays', weekdays: [0, 2] } }

let ids = 0
const newId = () => `new${++ids}`

interface State {
  blocks: TimeBlock[]
  records: ClassRecord[]
}

const week = ({ blocks, records }: State, dates = THIS_WEEK) => classesInWeek(blocks, records, [], dates)
const at = (state: State, date: string, dates = THIS_WEEK): CalendarClass => {
  const found = week(state, dates).find((c) => c.shownOn === date)
  if (!found) throw new Error(`no class on ${date}`)
  return found
}
const times = (state: State, dates = THIS_WEEK) =>
  week(state, dates)
    .map((c) => `${c.shownOn} ${c.start}-${c.end}`)
    .sort()

/** Drags the class shown on `date` to `to`, the way the Week view does. */
function drag(state: State, mode: MoveMode, date: string, to: { date: string; start: number; end: number }): State {
  const item = at(state, date)
  const cutOf = (c: CalendarClass) => (mode === 'weekday' ? c.date : c.date < TODAY ? c.date : TODAY)
  const { blocks, records } = applyMove(state.blocks, state.records, [], mode, [{ item, to }], cutOf, newId)
  return { blocks, records }
}

const start: State = { blocks: [block], records: [] }

describe('every move mode works on a block, however it was moved before', () => {
  it('only this block, then this weekday from now on', () => {
    const once = drag(start, 'class', '2026-11-02', { date: '2026-11-02', start: 720, end: 780 })
    expect(times(once)).toEqual(['2026-11-02 720-780', '2026-11-04 600-660'])
    const weekday = drag(once, 'weekday', '2026-11-02', { date: '2026-11-02', start: 840, end: 900 })
    expect(times(weekday)).toEqual(['2026-11-02 840-900', '2026-11-04 600-660'])
    expect(times(weekday, NEXT_WEEK)).toEqual(['2026-11-09 840-900', '2026-11-11 600-660'])
  })

  it('only this block to another day, then this weekday from now on', () => {
    const once = drag(start, 'class', '2026-11-02', { date: '2026-11-03', start: 600, end: 660 })
    const weekday = drag(once, 'weekday', '2026-11-03', { date: '2026-11-05', start: 600, end: 660 })
    // Monday's classes go to Thursday from now on; Wednesday stays.
    expect(times(weekday)).toEqual(['2026-11-04 600-660', '2026-11-05 600-660'])
    expect(times(weekday, NEXT_WEEK)).toEqual(['2026-11-11 600-660', '2026-11-12 600-660'])
  })

  it('only this block, then all days from now on', () => {
    const once = drag(start, 'class', '2026-11-04', { date: '2026-11-04', start: 720, end: 780 })
    const all = drag(once, 'all', '2026-11-04', { date: '2026-11-04', start: 780, end: 840 })
    expect(times(all, NEXT_WEEK)).toEqual(['2026-11-09 780-840', '2026-11-11 780-840'])
  })

  it('this weekday from now on, then all days from now on moves every day', () => {
    const weekday = drag(start, 'weekday', '2026-11-02', { date: '2026-11-02', start: 720, end: 780 })
    expect(times(weekday, NEXT_WEEK)).toEqual(['2026-11-09 720-780', '2026-11-11 600-660'])
    const all = drag(weekday, 'all', '2026-11-04', { date: '2026-11-04', start: 660, end: 720 })
    // Every day is set to the same time again: nothing is added on top.
    expect(times(all)).toEqual(['2026-11-02 660-720', '2026-11-04 660-720'])
    expect(times(all, NEXT_WEEK)).toEqual(['2026-11-09 660-720', '2026-11-11 660-720'])
  })

  it('all days from now on, then only this block', () => {
    const all = drag(start, 'all', '2026-11-02', { date: '2026-11-02', start: 720, end: 780 })
    const once = drag(all, 'class', '2026-11-04', { date: '2026-11-04', start: 900, end: 960 })
    expect(times(once)).toEqual(['2026-11-02 720-780', '2026-11-04 900-960'])
    expect(times(once, NEXT_WEEK)).toEqual(['2026-11-09 720-780', '2026-11-11 720-780'])
  })

  it('this weekday from now on, then only this block, then this weekday again', () => {
    const a = drag(start, 'weekday', '2026-11-04', { date: '2026-11-04', start: 720, end: 780 })
    const b = drag(a, 'class', '2026-11-04', { date: '2026-11-04', start: 900, end: 960 })
    const c = drag(b, 'weekday', '2026-11-04', { date: '2026-11-04', start: 480, end: 540 })
    expect(times(c)).toEqual(['2026-11-02 600-660', '2026-11-04 480-540'])
    expect(times(c, NEXT_WEEK)).toEqual(['2026-11-09 600-660', '2026-11-11 480-540'])
  })

  it('works for making it longer or shorter too', () => {
    const once = drag(start, 'class', '2026-11-02', { date: '2026-11-02', start: 600, end: 720 })
    const all = drag(once, 'all', '2026-11-02', { date: '2026-11-02', start: 600, end: 630 })
    expect(times(all, NEXT_WEEK)).toEqual(['2026-11-09 600-630', '2026-11-11 600-630'])
  })

  it('all days from now on resets longer and moved single blocks, so every class is the same', () => {
    const longer = drag(start, 'class', '2026-11-04', { date: '2026-11-04', start: 600, end: 750 })
    const weekdayLonger = drag(longer, 'weekday', '2026-11-02', { date: '2026-11-02', start: 600, end: 720 })
    const all = drag(weekdayLonger, 'all', '2026-11-02', { date: '2026-11-02', start: 660, end: 720 })
    expect(times(all)).toEqual(['2026-11-02 660-720', '2026-11-04 660-720'])
    expect(times(all, NEXT_WEEK)).toEqual(['2026-11-09 660-720', '2026-11-11 660-720'])
  })

  it('this weekday from now on resets single blocks of that weekday only', () => {
    const mon = drag(start, 'class', '2026-11-02', { date: '2026-11-02', start: 600, end: 750 })
    const wed = drag(mon, 'class', '2026-11-04', { date: '2026-11-04', start: 900, end: 960 })
    const weekday = drag(wed, 'weekday', '2026-11-02', { date: '2026-11-02', start: 480, end: 540 })
    expect(times(weekday)).toEqual(['2026-11-02 480-540', '2026-11-04 900-960'])
  })

  it('leaves earlier weeks as they were', () => {
    const lastWeek = ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01']
    const all = drag(start, 'all', '2026-11-02', { date: '2026-11-02', start: 720, end: 780 })
    expect(times(all, lastWeek)).toEqual(['2026-10-26 600-660', '2026-10-28 600-660'])
  })
})

describe('a mix of all three modes, dragged in a later week', () => {
  // Thursday 12 November 2026 is today; maths is every weekday at 11:15–12:45.
  const W1 = ['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15']
  const W2 = ['2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22']
  const W3 = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']
  const today = '2026-11-12'
  const off = [5, 6]
  const maths: TimeBlock = { id: 'm', title: 'Maths', emoji: '', color: 'blue-mid', weekday: 0, start: 675, end: 765, schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4] } }
  const list = (s: State, w: string[]) => classesInWeek(s.blocks, s.records, off, w).map((c) => `${c.shownOn} ${c.start}-${c.end}`).sort()
  const move = (s: State, mode: MoveMode, w: string[], date: string, from: number, to: number): State => {
    const item = classesInWeek(s.blocks, s.records, off, w).find((c) => c.shownOn === date)!
    const cutOf = (c: CalendarClass) => (mode === 'weekday' ? c.date : c.date < today ? c.date : today)
    return applyMove(s.blocks, s.records, off, mode, [{ item, to: { date, start: from, end: to } }], cutOf, newId)
  }

  let s: State = { blocks: [maths], records: [] }
  s = move(s, 'class', W1, '2026-11-12', 675, 885)
  s = move(s, 'weekday', W1, '2026-11-13', 675, 1020)
  s = move(s, 'all', W2, '2026-11-20', 675, 780)

  it('all days from now on starts today, also when dragged in a later week', () => {
    expect(list(s, W1)).toEqual(['2026-11-09 675-765', '2026-11-10 675-765', '2026-11-11 675-765', '2026-11-12 675-780', '2026-11-13 675-780'])
    expect(list(s, W2)).toEqual(['2026-11-16 675-780', '2026-11-17 675-780', '2026-11-18 675-780', '2026-11-19 675-780', '2026-11-20 675-780'])
  })

  it('this weekday from today reaches the later parts a move in a later week made', () => {
    let t: State = { blocks: [maths], records: [] }
    t = move(t, 'weekday', W2, '2026-11-19', 720, 1065)
    t = move(t, 'weekday', W1, '2026-11-12', 960, 1065)
    expect(list(t, W1)).toContain('2026-11-12 960-1065')
    expect(list(t, W2)).toEqual(['2026-11-16 675-765', '2026-11-17 675-765', '2026-11-18 675-765', '2026-11-19 960-1065', '2026-11-20 675-765'])
    expect(list(t, W3)).toContain('2026-11-26 960-1065')
  })

  it('never doubles a class after weekday and single moves', () => {
    let t = move(s, 'class', W2, '2026-11-16', 720, 840)
    t = move(t, 'weekday', W2, '2026-11-18', 600, 700)
    t = move(t, 'all', W2, '2026-11-20', 675, 780)
    const same = ['2026-11-16 675-780', '2026-11-17 675-780', '2026-11-18 675-780', '2026-11-19 675-780', '2026-11-20 675-780']
    expect(list(t, W2)).toEqual(same)
    expect(list(t, W3)).toEqual(same.map((x, i) => x.replace(/^2026-11-\d\d/, W3[i])))
  })
})

it('counts days between dates', () => {
  expect(daysBetween('2026-11-02', '2026-11-05')).toBe(3)
  expect(daysBetween('2026-11-05', '2026-11-02')).toBe(-3)
  expect(daysBetween('2026-10-31', '2026-11-01')).toBe(1)
})
