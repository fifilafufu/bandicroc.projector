import { describe, expect, it } from 'vitest'
import { durationLabel, withLegacyPresets, LEGACY_PRESETS, clamp, followPreset, followPresetChanges, withPreset, firstCharacter, coveredCancelled, layoutDay, parseTime, shiftInside, snapMinutes, timeLabel } from '../shared/blocks'

describe('presets', () => {
  it('has the 13 presets, each with its own id', () => {
    expect(LEGACY_PRESETS).toHaveLength(13)
    expect(new Set(LEGACY_PRESETS.map((p) => p.id)).size).toBe(13)
  })
})

describe('editing presets', () => {
  const maths = LEGACY_PRESETS.find((p) => p.title === 'Maths')!
  const changed = { ...maths, title: 'Algebra', color: 'pink-dark' }
  const own = { id: 'x', title: 'Astronomy', emoji: '', color: 'blue-mid', minutes: 60 }

  it('shows a changed built-in preset in its own place, once', () => {
    const presets = withLegacyPresets([own, changed])
    expect(presets).toHaveLength(14)
    expect(presets[LEGACY_PRESETS.indexOf(maths)]).toEqual(changed)
    expect(presets[13]).toEqual(own)
  })
  it('changes a saved preset where it is', () => {
    expect(withPreset([changed, own], { ...own, title: 'Stars' }).map((p) => p.title)).toEqual(['Algebra', 'Stars'])
    expect(withPreset([own], changed)).toHaveLength(2)
  })
  it('renames only the blocks of that preset', () => {
    const block = (title: string) => ({ id: title, title, emoji: 'a', color: 'red-mid', weekday: 0, start: 0, end: 60 })
    const blocks = followPreset([block('Maths'), block('Art')], 'Maths', { ...changed, emoji: '🧮' })
    expect(blocks.map((b) => b.title + b.emoji)).toEqual(['Algebra🧮', 'Arta'])
  })
  it('gives the blocks of a changed preset its new emoji and tick circle, and leaves the rest alone', () => {
    const block = (title: string, countsAsLesson: boolean) => ({ id: title, title, emoji: 'a', color: 'red-mid', weekday: 0, start: 0, end: 60, countsAsLesson })
    const before = [{ ...own, title: 'Maths', emoji: 'a', countsAsLesson: false }, { ...own, id: 'y', title: 'Art', emoji: 'a' }]
    const after = [{ ...before[0], emoji: '🧮', countsAsLesson: true }, before[1]]
    const blocks = followPresetChanges([block('Maths', false), block('Art', false), block('Loose', false)], before, after)
    expect(blocks.map((b) => [b.title, b.emoji, b.countsAsLesson])).toEqual([['Maths', '🧮', true], ['Art', 'a', false], ['Loose', 'a', false]])
  })
})

describe('snapMinutes', () => {
  it('goes to the nearest quarter of an hour', () => {
    expect(snapMinutes(607)).toBe(600)
    expect(snapMinutes(608)).toBe(615)
  })
})

describe('clamp', () => {
  it('keeps a value inside its limits', () => {
    expect(clamp(5, 10, 20)).toBe(10)
    expect(clamp(25, 10, 20)).toBe(20)
  })
  it('uses the lower limit when the limits cross', () => {
    expect(clamp(15, 10, 5)).toBe(10)
  })
})

describe('times', () => {
  it('writes minutes as a time', () => {
    expect(timeLabel(545)).toBe('09:05')
    expect(timeLabel(1440)).toBe('24:00')
  })
  it('reads a time', () => {
    expect(parseTime('09:05')).toBe(545)
    expect(parseTime('')).toBeNull()
  })
})

describe('shiftInside', () => {
  const blocks = [
    { weekday: 1, start: 600, end: 660 },
    { weekday: 4, start: 720, end: 780 }
  ]
  it('leaves a move that fits alone', () => {
    expect(shiftInside(blocks, 1, 60, 480, 1320)).toEqual({ days: 1, minutes: 60 })
  })
  it('stops all of them at the edge of the week', () => {
    expect(shiftInside(blocks, 5, 0, 480, 1320).days).toBe(2)
    expect(shiftInside(blocks, -5, 0, 480, 1320).days).toBe(-1)
  })
  it('stops all of them at the edge of the time range', () => {
    expect(shiftInside(blocks, 0, -300, 480, 1320).minutes).toBe(-120)
    expect(shiftInside(blocks, 0, 900, 480, 1320).minutes).toBe(540)
  })
  it('is not held back by a block already outside the range', () => {
    expect(shiftInside([{ weekday: 0, start: 420, end: 540 }], 0, 30, 480, 1320).minutes).toBe(30)
    expect(shiftInside([{ weekday: 0, start: 420, end: 540 }], 0, -30, 480, 1320).minutes).toBe(0)
  })
})

describe('firstCharacter', () => {
  it('keeps an emoji whole', () => {
    expect(firstCharacter('🏛️ and more')).toBe('🏛️')
  })
  it('is empty for nothing', () => {
    expect(firstCharacter('  ')).toBe('')
  })
})

describe('layoutDay', () => {
  const block = (id: string, start: number, end: number) => ({ id, start, end })
  it('gives a lone block the whole width', () => {
    expect(layoutDay([block('a', 600, 660)]).get('a')).toEqual({ lane: 0, lanes: 1 })
  })
  it('puts overlapping blocks side by side', () => {
    const lanes = layoutDay([block('a', 600, 720), block('b', 660, 780)])
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 2 })
    expect(lanes.get('b')).toEqual({ lane: 1, lanes: 2 })
  })
  it('does not count blocks that only touch as overlapping', () => {
    const lanes = layoutDay([block('a', 600, 660), block('b', 660, 720)])
    expect(lanes.get('a')).toEqual({ lane: 0, lanes: 1 })
    expect(lanes.get('b')).toEqual({ lane: 0, lanes: 1 })
  })
  it('reuses a lane once it is free', () => {
    const lanes = layoutDay([block('a', 600, 780), block('b', 600, 660), block('c', 660, 720)])
    expect(lanes.get('c')?.lanes).toBe(2)
    expect(lanes.get('b')?.lane).toBe(lanes.get('c')?.lane)
  })
  it('widens a block into the lanes to its right that are free all through its time', () => {
    // A long class on the left, Maths and Polish side by side, then Meal under them: Meal takes both their lanes.
    const lanes = layoutDay([block('art', 600, 900), block('maths', 600, 720), block('polish', 600, 720), block('meal', 720, 780)])
    expect(lanes.get('meal')).toEqual({ lane: 0, lanes: 3, span: 2 })
    expect(lanes.get('maths')?.span).toBeUndefined()
  })
  it('stops widening at a lane that is busy during its time', () => {
    const lanes = layoutDay([block('a', 600, 900), block('b', 600, 700), block('c', 600, 800), block('d', 720, 780)])
    expect(lanes.get('d')).toEqual({ lane: 0, lanes: 3 })
  })
})

describe('shiftInside with a blank start of the week', () => {
  const friday = [{ weekday: 4, start: 600, end: 660 }]
  it('stops at the first day of the calendar', () => {
    expect(shiftInside(friday, -3, 0, 480, 1200, 3).days).toBe(-1)
  })
  it('doesn’t push a block already there', () => {
    expect(shiftInside([{ weekday: 1, start: 600, end: 660 }], -1, 0, 480, 1200, 3).days).toBe(0)
  })
})

describe('durationLabel', () => {
  it('shows minutes under an hour', () => {
    expect(durationLabel(45)).toBe('45 min')
  })
  it('shows hours with a comma', () => {
    expect(durationLabel(60)).toBe('1h')
    expect(durationLabel(90)).toBe('1,5h')
    expect(durationLabel(150)).toBe('2,5h')
    expect(durationLabel(135)).toBe('2,25h')
  })
  it('spells out what isn’t a quarter of an hour', () => {
    expect(durationLabel(100)).toBe('1h 40 min')
  })
})

describe('coveredCancelled', () => {
  it('keeps a cancelled Work 09:00-11:00 with two breaks inside it (Meal 09:30-10:00, Snack 10:00-10:30)', () => {
    const spans = [{ id: 'work', day: 2, start: 540, end: 660, cancelled: true }, { id: 'meal', day: 2, start: 570, end: 600, asBreak: true }, { id: 'snack', day: 2, start: 600, end: 630, asBreak: true }]
    expect(coveredCancelled(spans).size).toBe(0)
    // The same two as plain blocks are put over it, and it hides as before.
    expect([...coveredCancelled(spans.map((s) => ({ ...s, asBreak: false })))]).toEqual(['work'])
  })
  it('hides a cancelled class only when live blocks or goals cover at least half of it on the same day', () => {
    const covered = coveredCancelled([
      { id: 'art', day: 2, start: 870, end: 960, cancelled: true },
      { id: 'once', day: 2, start: 780, end: 930 },
      { id: 'history', day: 3, start: 870, end: 960, cancelled: true },
      { id: 'games', day: 3, start: 780, end: 870, cancelled: true },
      { id: 'meal', day: 4, start: 960, end: 1020 },
      { id: 'german', day: 5, start: 600, end: 660, cancelled: true },
      { id: 'goal:x', day: 5, start: 600, end: 640 }
    ])
    expect([...covered].sort()).toEqual(['art', 'german'])
  })
  it('keeps a cancelled class that only a short block touches: Polish 10:00–11:30 under Chores 10:00–10:20', () => {
    const covered = coveredCancelled([
      { id: 'polish', day: 2, start: 600, end: 690, cancelled: true },
      { id: 'chores', day: 2, start: 600, end: 620 }
    ])
    expect(covered.size).toBe(0)
  })
  it('adds up several blocks over it, counting overlaps once', () => {
    const spans = [
      { id: 'polish', day: 2, start: 600, end: 690, cancelled: true },
      { id: 'a', day: 2, start: 600, end: 630 },
      { id: 'b', day: 2, start: 620, end: 645 }
    ]
    expect(coveredCancelled(spans).has('polish')).toBe(true)
    expect(coveredCancelled(spans.map((s) => (s.id === 'b' ? { ...s, start: 610, end: 630 } : s))).has('polish')).toBe(false)
  })
})
