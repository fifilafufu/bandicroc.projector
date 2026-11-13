import { describe, expect, it } from 'vitest'
import { classesFrom, classesInWeek, moveClass, moveFrom, numberedTopic, setTopics } from '../shared/classes'
import type { ClassRecord, TimeBlock } from '../shared/types'

// Monday and Wednesday at 10:00, from Monday 2 November 2026.
const block: TimeBlock = { id: 'b', title: 'History', emoji: '', color: 'blue-mid', weekday: 0, start: 600, end: 660, schedule: { kind: 'weekdays', weekdays: [0, 2], from: '2026-11-02' } }
let ids = 0
const newId = () => `n${++ids}`
const topics = (blocks: TimeBlock[], records: ClassRecord[], dates: string[]) =>
  classesInWeek(blocks, records, [], dates)
    .filter((c) => c.topic)
    .map((c) => `${c.shownOn} ${c.topic}`)
    .sort()
const NOV = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`)

describe('Also the next, after a block was moved', () => {
  it('goes on into the part a "from now on" move split off', () => {
    // Mondays from 9 November on move to Tuesday: the block is now two parts.
    const { blocks } = moveFrom(block, [], [], '2026-11-09', { days: 1, start: 600, end: 660 }, [0], newId)
    expect(blocks.length).toBeGreaterThan(1)
    const first = blocks.find((b) => b.id === 'b')!
    const records = setTopics([], first, [], '2026-11-02', { text: 'Rome', following: 4, numbered: true }, blocks)
    expect(topics(blocks, records, NOV)).toEqual(['2026-11-02 Rome 1', '2026-11-04 Rome 2', '2026-11-10 Rome 3', '2026-11-11 Rome 4', '2026-11-17 Rome 5'])
  })

  it('numbers classes in the order they show, a moved one where it was moved to', () => {
    // Wednesday 4 November moved to Thursday 12 November.
    const moved = moveClass([], block, '2026-11-04', { date: '2026-11-12', start: 600, end: 660 })
    const records = setTopics(moved, block, [], '2026-11-02', { text: 'Rome', following: 3, numbered: true }, [block])
    expect(topics([block], records, NOV)).toEqual(['2026-11-02 Rome 1', '2026-11-09 Rome 2', '2026-11-11 Rome 3', '2026-11-12 Rome 4'])
  })

  it('shows where the classes are in the preview', () => {
    const moved = moveClass([], block, '2026-11-04', { date: '2026-11-12', start: 600, end: 660 })
    expect(classesFrom(block, moved, [], '2026-11-04', 2).map((c) => c.shownOn)).toEqual(['2026-11-12', '2026-11-16'])
  })
})

describe('numbered topics', () => {
  it('go on from a number already there', () => {
    expect([0, 1, 2].map((i) => numberedTopic('Mini test 3', i))).toEqual(['Mini test 3', 'Mini test 4', 'Mini test 5'])
    expect([0, 1].map((i) => numberedTopic('Mini test', i))).toEqual(['Mini test 1', 'Mini test 2'])
  })
  it('copied on from a numbered class, count on instead of adding a second number', () => {
    const first = setTopics([], block, [], '2026-11-02', { text: 'Mini test', following: 1, numbered: true })
    const copied = setTopics(first, block, [], '2026-11-04', { text: 'Mini test 2', following: 2, numbered: true })
    expect(topics([block], copied, NOV)).toEqual(['2026-11-02 Mini test 1', '2026-11-04 Mini test 2', '2026-11-09 Mini test 3', '2026-11-11 Mini test 4'])
  })
})

describe('one-time blocks', () => {
  it('show the topic and link set on them', () => {
    const once: TimeBlock = { ...block, id: 'o', date: '2026-11-05', schedule: undefined }
    const records = setTopics([], once, [], '2026-11-05', { text: 'Exam', link: { label: 'Join', url: 'https://example.com' }, following: 0, numbered: false })
    const [shown] = classesInWeek([once], records, [], NOV)
    expect(shown.topic).toBe('Exam')
    expect(shown.link?.label).toBe('Join')
  })
})
