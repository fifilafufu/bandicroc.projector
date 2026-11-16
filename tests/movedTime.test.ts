import { describe, expect, it } from 'vitest'
import { THIS_TIME } from '../shared/blocks'
import type { CalendarClass } from '../shared/classes'
import type { CalendarBlocks, ClassRecord, TimeBlock } from '../shared/types'
import { calendarEdits } from '../src/calendar/calendarEdits'

// A Shower block at 08:30 on Mondays, whose class on 2026-11-16 was dragged to 08:00 on its own.
const shower: TimeBlock = { id: 's', title: 'Shower', emoji: '', color: 'blue', weekday: 0, start: 510, end: 540 }
const moved: ClassRecord = { blockId: 's', date: '2026-11-16', movedTo: { date: '2026-11-16', start: 480, end: 510 } }
const item: CalendarClass = { key: 's:2026-11-16', block: shower, date: '2026-11-16', shownOn: '2026-11-16', weekday: 0, start: 480, end: 510, cancelled: false, moved: true }

function store() {
  const out: { data: CalendarBlocks; classes: ClassRecord[] } = { data: { blocks: [shower], presets: [] } as unknown as CalendarBlocks, classes: [moved] }
  const edits = calendarEdits(
    {
      data: out.data,
      change: (next) => (out.data = next),
      classes: out.classes,
      changeClasses: (next) => (out.classes = next),
      goals: [],
      changeGoals: () => {}
    },
    []
  )
  return { out, edits }
}

describe('a block dragged to another time, then given a new repeat', () => {
  it('takes the dragged time for the whole block and is no longer marked moved', () => {
    const { out, edits } = store()
    const draft = { ...shower, start: 480, end: 510, schedule: { kind: 'weekdays' as const, weekdays: [0, 1, 2, 3, 4, 5, 6] } }
    edits.saveBlock({ draft: shower, item }, draft, false, [], undefined, undefined, [
      { id: THIS_TIME, part: '', start: 480, end: 510 },
      { part: '', start: 1200, end: 1230 }
    ])
    const own = out.data.blocks.find((b) => b.id === 's')!
    expect([own.start, own.end]).toEqual([480, 510])
    expect(out.classes.find((r) => r.blockId === 's' && r.date === '2026-11-16')?.movedTo).toBeUndefined()
  })

  it('keeps the class moved when the block keeps its old time', () => {
    const { out, edits } = store()
    edits.saveBlock({ draft: shower, item }, { ...shower, note: 'cold' }, false, [])
    expect(out.classes.find((r) => r.blockId === 's')?.movedTo).toEqual(moved.movedTo)
  })
})
