import { describe, expect, it } from 'vitest'
import { backupChanges, makeBackup, readBackup } from '../shared/backup'
import { DEFAULT_SETTINGS, type Goal, type Settings, type TimeBlock } from '../shared/types'

const settings: Settings = { ...DEFAULT_SETTINGS, themeId: 'midnight', shortcuts: { zen: 'Z' }, mainFolders: ['C:\\School'], ownerName: 'Me', windowState: { x: 1, y: 2, width: 3, height: 4, maximized: false }, exportFolders: { plan: 'C:\\x' }, calendarStart: 8 }
const block = (id: string, goal?: string): TimeBlock => ({ id, title: 'History', emoji: '', color: 'blue-mid', weekday: 0, start: 600, end: 690, ...(goal ? { schedule: { kind: 'weekdays', weekdays: [0], until: '2026-12-14', untilGoal: goal } } : {}) })
const goal = (id: string, title: string): Goal => ({ id, title, date: '2026-12-14', highPriority: false })
const file = () => readBackup(JSON.stringify(makeBackup(settings, [], { blocks: [block('a', 'g1')], presets: [] }, [], [goal('g1', 'Exam')])))!
const mine = { calendar: { blocks: [block('m', 'g9')], presets: [] }, goals: [goal('g9', 'Mine')] }

describe('all-settings file', () => {
  it('keeps settings, the calendar and goals, but not the window place or last export folders', () => {
    const f = file()
    expect(f.settings.themeId).toBe('midnight')
    expect(f.settings.mainFolders).toEqual(['C:\\School'])
    expect('windowState' in f.settings).toBe(false)
    expect('exportFolders' in f.settings).toBe(false)
    expect(f.plan.calendar.blocks).toHaveLength(1)
    expect(f.plan.goals.map((g) => g.title)).toEqual(['Exam'])
  })

  it('refuses other files and drops settings of the wrong shape', () => {
    expect(readBackup('{"kind":"bandicroc-plan"}')).toBeNull()
    expect(readBackup('not json')).toBeNull()
    const raw = makeBackup(settings, [], { blocks: [], presets: [] }, [], [])
    const bad = readBackup(JSON.stringify({ ...raw, settings: { ...raw.settings, uiScale: 'big', ownerName: 'Me' } }))!
    expect('uiScale' in bad.settings).toBe(false)
    expect(bad.settings.ownerName).toBe('Me')
  })

  it('carries files marked done with Folders, dropping entries that are not a day', () => {
    const done = { 'c:\school\maths.pdf': '2026-12-01', 'c:\school\bad.pdf': 'soon' }
    const back = readBackup(JSON.stringify(makeBackup({ ...settings, doneFiles: done }, [], { blocks: [], presets: [] }, [], [])))!
    expect(back.settings.doneFiles).toEqual({ 'c:\school\maths.pdf': '2026-12-01' })
    expect(backupChanges(back, ['folders'], mine).settings.doneFiles).toEqual({ 'c:\school\maths.pdf': '2026-12-01' })
    expect('doneFiles' in backupChanges(back, ['appearance'], mine).settings).toBe(false)
  })

  it('carries turned images with Folders, dropping turns that are not a quarter', () => {
    const turned = { 'c:\school\map.png': 90, 'c:\school\bad.png': 45 } as unknown as Settings['imageRotation']
    const back = readBackup(JSON.stringify(makeBackup({ ...settings, imageRotation: turned }, [], { blocks: [], presets: [] }, [], [])))!
    expect(back.settings.imageRotation).toEqual({ 'c:\school\map.png': 90 })
    expect(backupChanges(back, ['folders'], mine).settings.imageRotation).toEqual({ 'c:\school\map.png': 90 })
    expect('imageRotation' in backupChanges(back, ['appearance'], mine).settings).toBe(false)
  })

  it('everything brings in all settings, themes, calendar and goals', () => {
    const c = backupChanges(file(), ['appearance', 'shortcuts', 'calendar', 'goals', 'folders', 'other'], mine)
    expect(c.settings).toMatchObject({ themeId: 'midnight', shortcuts: { zen: 'Z' }, mainFolders: ['C:\\School'], ownerName: 'Me', calendarStart: 8 })
    expect(c.themes).toEqual([])
    expect(c.calendar!.blocks.map((b) => b.id)).toEqual(['a'])
    expect(c.goals!.map((g) => g.title)).toEqual(['Exam'])
  })

  it('a part alone touches only its settings', () => {
    const c = backupChanges(file(), ['shortcuts'], mine)
    expect(c.settings).toEqual({ shortcuts: { zen: 'Z' } })
    expect(c.calendar).toBeUndefined()
    expect(c.goals).toBeUndefined()
    expect(c.themes).toBeUndefined()
  })

  it('calendar without goals keeps my goals, and its blocks keep their end date', () => {
    const c = backupChanges(file(), ['calendar'], mine)
    expect(c.goals).toBeUndefined()
    expect(c.calendar!.blocks[0].schedule).toEqual({ kind: 'weekdays', weekdays: [0], until: '2026-12-14' })
  })

  it('goals without calendar keep my blocks', () => {
    const c = backupChanges(file(), ['goals'], mine)
    expect(c.goals!.map((g) => g.title)).toEqual(['Exam'])
    expect(c.calendar!.blocks.map((b) => b.id)).toEqual(['m'])
    expect(c.calendar!.blocks[0].schedule?.untilGoal).toBeUndefined()
  })
})
