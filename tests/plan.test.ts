import { describe, expect, it } from 'vitest'
import { makePlan, readPlan } from '../shared/plan'
import { DEFAULT_SETTINGS, type CalendarBlocks, type ClassRecord, type Goal, type Settings } from '../shared/types'

const calendar: CalendarBlocks = {
  blocks: [{ id: 'h', title: 'History', emoji: '🏛️', color: 'blue-mid', weekday: 3, start: 720, end: 780 }],
  presets: [{ id: 'p', title: 'History', emoji: '🏛️', color: 'blue-mid', minutes: 60 }]
}
const classes: ClassRecord[] = [{ blockId: 'h', date: '2026-11-05', topic: 'Mini test 1', doneAt: '2026-11-05T13:00:00.000Z' }]
const goals: Goal[] = [{ id: 'g', title: 'Finals', date: '2026-12-20', highPriority: true, start: 480, end: 600 }]
const settings: Settings = { ...DEFAULT_SETTINGS, mainFolders: ['C:\\Materials'], notifications: false, calendarStart: 8, calendarEnd: 20, calendarBeginsOn: '2026-11-02', daysOff: [6], blockPalette: 'Sage' }

const plan = makePlan(calendar, classes, goals, settings)
const text = (changes: object) => JSON.stringify({ ...plan, ...changes })

describe('plan file', () => {
  it('comes back the same after going through a file', () => {
    expect(readPlan(JSON.stringify(plan))).toEqual(plan)
  })
  it('carries the calendar settings', () => {
    expect(plan.settings).toEqual({ calendarStart: 8, calendarEnd: 20, calendarBeginsOn: '2026-11-02', daysOff: [6], blockPalette: 'Sage' })
  })
  it('leaves out what belongs to this PC', () => {
    expect(JSON.stringify(plan)).not.toContain('Materials')
  })
  it('ignores other settings put in the file', () => {
    expect(readPlan(text({ settings: { ...plan.settings, mainFolder: 'D:\\Other' } }))?.settings).toEqual(plan.settings)
  })
  it('keeps a topic set by weekday and drops bad days', () => {
    const topic = { text: '', from: '2026-11-02', byDay: { 0: 'Pencil art', 9: 'Nope', 2: '' } }
    const read = readPlan(text({ calendar: { ...plan.calendar, blocks: [{ ...calendar.blocks[0], topic }] } }))
    expect(read?.calendar.blocks[0].topic).toEqual({ text: '', from: '2026-11-02', byDay: { 0: 'Pencil art' } })
  })
  it('takes an empty calendar', () => {
    const empty = makePlan({ blocks: [], presets: [] }, [], [], DEFAULT_SETTINGS)
    expect(readPlan(JSON.stringify(empty))).toEqual(empty)
  })
  it('refuses what isn’t JSON', () => {
    expect(readPlan('')).toBeNull()
    expect(readPlan('not a plan')).toBeNull()
    expect(readPlan('null')).toBeNull()
  })
  it('refuses other JSON files', () => {
    expect(readPlan(JSON.stringify(calendar))).toBeNull()
    expect(readPlan(text({ kind: 'theme' }))).toBeNull()
  })
  it('refuses a newer version', () => {
    expect(readPlan(text({ version: 3 }))).toBeNull()
  })
  it('refuses broken parts', () => {
    expect(readPlan(text({ calendar: { blocks: [{ id: 'h' }], presets: [] } }))).toBeNull()
    expect(readPlan(text({ calendar: { blocks: [], presets: 'none' } }))).toBeNull()
    expect(readPlan(text({ classes: [{ date: '2026-11-05' }] }))).toBeNull()
    expect(readPlan(text({ goals: [{ id: 'g', title: 'Finals', date: 'soon' }] }))).toBeNull()
  })
  it('refuses settings that can’t be used', () => {
    const broken = (changes: object) => text({ settings: { ...plan.settings, ...changes } })
    expect(readPlan(broken({ calendarStart: 20, calendarEnd: 8 }))).toBeNull()
    expect(readPlan(broken({ calendarEnd: 25 }))).toBeNull()
    expect(readPlan(broken({ daysOff: [0, 1, 2, 3, 4, 5, 6] }))).toBeNull()
    expect(readPlan(broken({ blockPalette: 'Nope' }))).toBeNull()
    expect(readPlan(broken({ calendarBeginsOn: 'soon' }))).toBeNull()
  })
})

describe('plan files from before starter sets', () => {
  it('bring the presets that were built in then', () => {
    const old = readPlan(text({ version: 1 }))!
    expect(old.version).toBe(2)
    expect(old.calendar.presets.map((p) => p.title)).toContain('German')
    expect(old.calendar.presets.map((p) => p.title)).toContain('History')
  })
  it('carries class links, and drops one that is not http(s)', () => {
    const zoom = { label: 'Join Zoom', url: 'https://zoom.us/j/123' }
    const withLinks = makePlan(calendar, [{ blockId: 'h', date: '2026-11-05', link: zoom }, { blockId: 'h', date: '2026-11-12', link: { label: 'Bad', url: 'file:///C:/x.exe' } }], goals, settings)
    const read = readPlan(JSON.stringify(withLinks))!
    expect(read.classes[0].link).toEqual(zoom)
    expect(read.classes[1].link).toBeUndefined()
  })
  it('carries the every-block link of a block, and drops one that is not http(s)', () => {
    const link = { label: 'geografia', url: 'https://example.com/geo', from: '2026-11-16' }
    const withLink: CalendarBlocks = { ...calendar, blocks: [{ ...calendar.blocks[0], link }, { ...calendar.blocks[0], id: 'x', link: { label: 'Bad', url: 'javascript:alert(1)', from: '2026-11-16' } }] }
    const read = readPlan(JSON.stringify(makePlan(withLink, classes, goals, settings)))!
    expect(read.calendar.blocks[0].link).toEqual(link)
    expect(read.calendar.blocks[1].link).toBeUndefined()
  })
  it('carries custom dates, and refuses a file with broken ones', () => {
    const custom: CalendarBlocks = { ...calendar, blocks: [{ ...calendar.blocks[0], schedule: { kind: 'dates', dates: ['2026-11-05', '2026-12-17'] } }] }
    const withDates = makePlan(custom, classes, goals, settings)
    expect(readPlan(JSON.stringify(withDates))).toEqual(withDates)
    const broken = { ...withDates, calendar: { ...withDates.calendar, blocks: [{ ...custom.blocks[0], schedule: { kind: 'dates', dates: ['soon'] } }] } }
    expect(readPlan(JSON.stringify(broken))).toBeNull()
  })
})
