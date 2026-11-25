import { describe, expect, it } from 'vitest'
import { assignFiles, pinnedBlocks } from '../shared/folders'
import type { CalendarBlocks, ClassRecord, TimeBlock } from '../shared/types'
import { calendarEdits } from '../src/calendar/calendarEdits'

// Three Geography blocks made separately: Monday 09:00, Wednesday 14:00, Friday 10:00 (weekdays count from Monday).
const geo = (id: string, weekday: number, start: number): TimeBlock => ({ id, title: 'Geography', emoji: '🌍', color: 'green-mid', weekday, start, end: start + 60, schedule: { kind: 'weekdays', weekdays: [weekday], from: '2026-11-23' } })
const mon = geo('mon', 0, 540)
const wed = geo('wed', 2, 840)
const fri = geo('fri', 4, 600)
const art: TimeBlock = { ...geo('art', 0, 720), title: 'Art' }
const link = { label: 'Join Zoom', url: 'https://example.com/geo', from: '2026-11-23' }

function store(blocks: TimeBlock[]) {
  const out: { data: CalendarBlocks; classes: ClassRecord[] } = { data: { blocks, presets: [] } as unknown as CalendarBlocks, classes: [] }
  const edits = calendarEdits(
    { data: out.data, change: (next) => (out.data = next), classes: out.classes, changeClasses: (next) => (out.classes = next), goals: [], changeGoals: () => {} },
    []
  )
  return { out, edits }
}

describe('same note, link and folder for every block of a name', () => {
  it('ticked on one Geography block, every Geography block gets its note, link and folder; times stay their own', () => {
    const { out, edits } = store([mon, wed, fri, art])
    edits.saveBlock({ draft: mon }, { ...mon, note: 'Room 12', link, folder: 'D:/School/Geography', byName: true }, false, [])
    const byId = (id: string) => out.data.blocks.find((b) => b.id === id)!
    for (const id of ['mon', 'wed', 'fri']) {
      expect(byId(id)).toMatchObject({ note: 'Room 12', link, folder: 'D:/School/Geography', byName: true })
    }
    expect([byId('wed').weekday, byId('wed').start]).toEqual([2, 840])
    expect(byId('art').link).toBeUndefined()
    expect(byId('art').byName).toBeUndefined()
  })

  it('the "Every block" topic goes to every block of the name too, and to one added later', () => {
    const { out, edits } = store([mon, wed, fri, art])
    const topic = { text: 'Rivers', from: '2026-11-23' }
    edits.saveBlock({ draft: mon }, { ...mon, topic, byName: true }, false, [])
    expect(out.data.blocks.filter((b) => b.title === 'Geography').every((b) => b.topic?.text === 'Rivers')).toBe(true)
    expect(out.data.blocks.find((b) => b.id === 'art')!.topic).toBeUndefined()
    const later = store(out.data.blocks)
    later.edits.add({ ...geo('x', 3, 600) })
    expect(later.out.data.blocks[later.out.data.blocks.length - 1].topic).toEqual(topic)
  })

  it('a change of link on any of them goes to all', () => {
    const shared = [mon, wed, fri].map((b) => ({ ...b, link, byName: true }))
    const { out, edits } = store(shared)
    const other = { ...link, url: 'https://example.com/new' }
    edits.saveBlock({ draft: shared[1] }, { ...shared[1], link: other }, false, [])
    expect(out.data.blocks.every((b) => b.link?.url === 'https://example.com/new')).toBe(true)
  })

  it('a Geography block added later joins them', () => {
    const shared = [mon, wed].map((b) => ({ ...b, link, folder: 'D:/School/Geography', byName: true }))
    const { out, edits } = store(shared)
    edits.add({ ...geo('x', 3, 600) })
    const added = out.data.blocks[2]
    expect(added).toMatchObject({ link, folder: 'D:/School/Geography', byName: true })
  })

  it('a new Geography block keeps what was typed in its dialog, gives it to the others, and takes the rest from them', () => {
    const shared = [mon, wed].map((b) => ({ ...b, note: 'Room 12', link, folder: 'D:/School/Geography', byName: true }))
    const { out, edits } = store(shared)
    const other = { ...link, url: 'https://example.com/other' }
    const fresh = { ...geo('x', 3, 600), link: other }
    const { id: _id, ...draft } = fresh
    edits.saveBlock({ draft }, draft, false, [])
    expect(out.data.blocks).toHaveLength(3)
    for (const b of out.data.blocks) expect(b).toMatchObject({ note: 'Room 12', link: other, folder: 'D:/School/Geography', byName: true })
  })

  it('unticked, they stop sharing and each keeps what it has', () => {
    const shared = [mon, wed, fri].map((b) => ({ ...b, link, byName: true }))
    const { out, edits } = store(shared)
    edits.saveBlock({ draft: shared[0] }, { ...shared[0], byName: false }, false, [])
    expect(out.data.blocks.every((b) => b.byName === undefined && b.link?.url === link.url)).toBe(true)
  })

  it('the folder’s files go on all of them as one run, in time order', () => {
    const shared = [mon, wed, fri].map((b) => ({ ...b, folder: 'D:/G', byName: true }))
    expect(pinnedBlocks(shared)).toHaveLength(1)
    const files = ['D:/G/1.pdf', 'D:/G/2.pdf', 'D:/G/3.pdf', 'D:/G/4.pdf']
    const records = assignFiles(shared, [], [], shared[0], files, '2026-11-23')
    expect(records.map((r) => [r.blockId, r.date, r.files])).toEqual([
      ['mon', '2026-11-23', ['D:/G/1.pdf']],
      ['wed', '2026-11-25', ['D:/G/2.pdf']],
      ['fri', '2026-11-27', ['D:/G/3.pdf']],
      ['mon', '2026-11-30', ['D:/G/4.pdf']]
    ])
  })
})
