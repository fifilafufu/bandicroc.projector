import { describe, expect, it } from 'vitest'
import { THIS_TIME } from '../shared/blocks'
import type { CalendarClass } from '../shared/classes'
import type { CalendarBlocks, ClassRecord, MovedClass, TimeBlock } from '../shared/types'
import { calendarEdits } from '../src/calendar/calendarEdits'

// A Shower block at 08:30 on Tuesdays, whose block on 2026-11-17 was dragged on its own.
const shower: TimeBlock = { id: 's', title: 'Shower', emoji: '', color: 'blue', weekday: 1, start: 510, end: 540 }
const dragged = (to: MovedClass): { record: ClassRecord; item: CalendarClass } => ({
  record: { blockId: 's', date: '2026-11-17', movedTo: to },
  item: { key: 's:2026-11-17', block: shower, date: '2026-11-17', shownOn: to.date, weekday: 1, start: to.start, end: to.end, cancelled: false, moved: true }
})

function store(record: ClassRecord) {
  const out: { data: CalendarBlocks; classes: ClassRecord[] } = { data: { blocks: [shower], presets: [] } as unknown as CalendarBlocks, classes: [record] }
  const edits = calendarEdits(
    { data: out.data, change: (next) => (out.data = next), classes: out.classes, changeClasses: (next) => (out.classes = next), goals: [], changeGoals: () => {} },
    []
  )
  return { out, edits }
}

describe('a block dragged on its own, then given a new repeat', () => {
  for (const [what, to] of [
    ['to an earlier time', { date: '2026-11-17', start: 480, end: 510 }],
    ['to the next day and an earlier time', { date: '2026-11-18', start: 480, end: 510 }]
  ] as const) {
    it(`${what}: the whole block takes it and that block is no longer moved`, () => {
      const { record, item } = dragged(to)
      const { out, edits } = store(record)
      const draft = { ...shower, start: 480, end: 510, schedule: { kind: 'weekdays' as const, weekdays: [0, 1, 2, 3, 4, 5, 6] } }
      edits.saveBlock({ draft: shower, item }, draft, false, [], undefined, undefined, [
        { id: THIS_TIME, part: '', start: 480, end: 510 },
        { part: '', start: 1200, end: 1230 }
      ], true)
      const own = out.data.blocks.find((b) => b.id === 's')!
      expect([own.start, own.end]).toEqual([480, 510])
      expect(out.classes.find((r) => r.blockId === 's')?.movedTo).toBeUndefined()
    })
  }

  it('stays moved when only something else changes', () => {
    const { record, item } = dragged({ date: '2026-11-18', start: 480, end: 510 })
    const { out, edits } = store(record)
    edits.saveBlock({ draft: shower, item }, { ...shower, note: 'cold' }, false, [])
    expect(out.classes.find((r) => r.blockId === 's')?.movedTo).toEqual(record.movedTo)
  })
})
