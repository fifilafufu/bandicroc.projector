import { describe, expect, it } from 'vitest'
import { tagOf } from '../shared/colors'
import { makePlan } from '../shared/plan'
import { keepColors, makePresetsFile, mergePresets, newPresets, planWithMyPresets, readPresetsFile, renamedHere, STARTER_SETS } from '../shared/presets'
import { DEFAULT_SETTINGS, type BlockPreset, type TimeBlock } from '../shared/types'

const preset = (title: string, color = 'blue-mid'): BlockPreset => ({ id: `p:${title}`, title, emoji: '', color, minutes: 60 })
const block = (id: string, title: string, color = 'red-mid'): TimeBlock => ({ id, title, emoji: '', color, weekday: 1, start: 600, end: 660 })

describe('starter sets', () => {
  it('are job, student, free time and my own', () => {
    expect(STARTER_SETS.map((s) => s.kind)).toEqual(['job', 'student', 'free', 'own'])
  })
  it('all start with Meal, Sleep and Shower ticked', () => {
    for (const set of STARTER_SETS) {
      const ticked = set.choices.filter((c) => c.ticked).map((c) => c.preset.title)
      expect(ticked.slice(0, 3)).toEqual(['Meal', 'Sleep', 'Shower'])
    }
  })
  it('tick the suggested ones', () => {
    const ticked = (kind: string) => STARTER_SETS.find((s) => s.kind === kind)!.choices.filter((c) => c.ticked).map((c) => c.preset.title).slice(3)
    expect(ticked('job')).toEqual(['Errands', 'Work', 'Meeting', 'Commute'])
    expect(ticked('student')).toEqual(['Maths', 'English', 'History', 'Homework'])
    expect(ticked('own')).toEqual([])
  })
  it('give classes 1 hour and lectures, seminars, labs, studios and workshops 90', () => {
    const student = STARTER_SETS.find((s) => s.kind === 'student')!.choices
    const minutes = (title: string) => student.find((c) => c.preset.title === title)!.preset.minutes
    for (const c of student.filter((c) => c.group === 'School subjects')) expect(c.preset.minutes, c.preset.title).toBe(60)
    for (const title of ['Lecture', 'Seminar', 'Lab', 'Studio', 'Workshop']) expect(minutes(title), title).toBe(90)
  })
  it('split x/y names into one preset each', () => {
    for (const set of STARTER_SETS) for (const { preset } of set.choices) expect(preset.title, preset.title).not.toContain('/')
  })
  it('have each name once, with a colour tag', () => {
    for (const set of STARTER_SETS) {
      expect(new Set(set.choices.map((c) => c.preset.title)).size).toBe(set.choices.length)
      for (const { preset } of set.choices) expect(tagOf(preset.color)).toBe(preset.color)
    }
  })
})

describe('mergePresets', () => {
  const mine = [preset('Maths'), preset('Meal')]
  it('replaces', () => {
    expect(mergePresets(mine, [preset('Work')], 'replace').map((p) => p.title)).toEqual(['Work'])
  })
  it('adds only the names I don’t have, keeping mine', () => {
    const merged = mergePresets(mine, [preset('meal', 'pink-mid'), preset('Work')], 'add')
    expect(merged.map((p) => p.title)).toEqual(['Maths', 'Meal', 'Work'])
    expect(merged[1].color).toBe('blue-mid')
  })
  it('gives an added preset a new id when mine has that id', () => {
    const merged = mergePresets([preset('Maths')], [{ ...preset('Algebra'), id: 'p:Maths' }], 'add')
    expect(new Set(merged.map((p) => p.id)).size).toBe(2)
  })
})

describe('keepColors', () => {
  it('leaves the colour of a removed preset on its blocks', () => {
    const blocks = keepColors([block('a', 'Maths'), block('b', 'Work')], [preset('Maths', 'pink-dark'), preset('Work')], [preset('Work')])
    expect(blocks.map((b) => b.color)).toEqual(['pink-dark', 'red-mid'])
  })
})

describe('presets file', () => {
  it('comes back the same', () => {
    const presets = [preset('Maths'), { ...preset('Meal'), countsAsLesson: false }]
    expect(readPresetsFile(JSON.stringify(makePresetsFile(presets)))).toEqual(presets)
  })
  it('refuses other files', () => {
    expect(readPresetsFile('nope')).toBeNull()
    expect(readPresetsFile(JSON.stringify({ kind: 'bandicroc-plan', version: 1, presets: [] }))).toBeNull()
    expect(readPresetsFile(JSON.stringify({ ...makePresetsFile([]), presets: [{ id: 'x', title: '', color: 'red-mid', minutes: 60 }] }))).toBeNull()
  })
})

describe('importing a plan', () => {
  const plan = makePlan({ blocks: [block('a', 'Maths'), block('b', 'Guitar'), block('c', 'Loose')], presets: [preset('Maths'), preset('Guitar')] }, [{ blockId: 'b', date: '2026-11-10', topic: 'Chords' }, { blockId: 'a', date: '2026-11-10' }], [], DEFAULT_SETTINGS)
  const mine = [preset('maths'), preset('Sleep')]

  it('finds the presets I don’t have', () => {
    expect(newPresets(plan, mine).map((p) => p.title)).toEqual(['Guitar'])
  })
  it('adds them with their blocks', () => {
    const added = planWithMyPresets(plan, mine, true)
    expect(added.calendar.presets.map((p) => p.title)).toEqual(['maths', 'Sleep', 'Guitar'])
    expect(added.calendar.blocks).toHaveLength(3)
    expect(added.calendar.presetsReady).toBe(true)
  })
  it('left out, their blocks and classes don’t come along', () => {
    const left = planWithMyPresets(plan, mine, false)
    expect(left.calendar.presets).toEqual(mine)
    expect(left.calendar.blocks.map((b) => b.title)).toEqual(['Maths', 'Loose'])
    expect(left.classes.map((c) => c.blockId)).toEqual(['a'])
  })
  it('picked, only the ticked ones come with their blocks', () => {
    const guitar = newPresets(plan, mine)[0]
    expect(planWithMyPresets(plan, mine, [guitar.id]).calendar.presets.map((p) => p.title)).toEqual(['maths', 'Sleep', 'Guitar'])
    expect(planWithMyPresets(plan, mine, [guitar.id]).calendar.blocks).toHaveLength(3)
    const none = planWithMyPresets(plan, mine, [])
    expect(none.calendar.presets).toEqual(mine)
    expect(none.calendar.blocks.map((b) => b.title)).toEqual(['Maths', 'Loose'])
  })
})

describe('presets renamed in Starter sets', () => {
  it('pairs the old name with the new one, only for my presets whose name changed', () => {
    const mine = (id: string, title: string) => ({ id, title, emoji: '', color: 'blue-mid', minutes: 60 })
    const mineHere = new Map([['a', mine('a', 'vibecoding class')], ['b', mine('b', 'Art')]])
    const chosen = [mine('a', 'Vibecoding Class'), mine('b', 'Art'), mine('c', 'New one')]
    expect([...renamedHere(chosen, mineHere)]).toEqual([['vibecoding class', 'Vibecoding Class']])
  })
})
