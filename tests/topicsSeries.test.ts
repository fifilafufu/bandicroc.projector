import { describe, expect, it } from 'vitest'
import { classesFrom, classesInWeek, moveClass, moveFrom, numberedTopic, linkRun, setTopics, topicRun } from '../shared/classes'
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

describe('Repeat for, opened again', () => {
  const run = setTopics([], block, [], '2026-11-02', { text: 'Mini test', following: 3, numbered: true })

  it('shows how many classes after it still have the topic, one less on each next class', () => {
    expect(topicRun(block, run, [], '2026-11-02')).toEqual({ following: 3, numbered: true })
    expect(topicRun(block, run, [], '2026-11-04')).toEqual({ following: 2, numbered: true })
    expect(topicRun(block, run, [], '2026-11-11')).toEqual({ following: 0, numbered: false })
    expect(topicRun(block, run, [], '2026-11-16')).toEqual({ following: 0, numbered: false })
  })
  it('counts a plain repeated topic and a link on its own', () => {
    const plain = setTopics([], block, [], '2026-11-02', { text: 'Rome', following: 2, numbered: false })
    expect(topicRun(block, plain, [], '2026-11-02')).toEqual({ following: 2, numbered: false })
    const zoom = setTopics([], block, [], '2026-11-02', { link: { label: 'Join', url: 'https://example.com' }, following: 4, numbered: false })
    expect(topicRun(block, zoom, [], '2026-11-02').following).toBe(4)
  })
  it('stops at a class with another topic', () => {
    const changed = setTopics(run, block, [], '2026-11-09', { text: 'Revision', following: 0, numbered: false })
    expect(topicRun(block, changed, [], '2026-11-02').following).toBe(1)
  })
  it('lowered, takes the topic off the classes past the new count', () => {
    const lower = setTopics(run, block, [], '2026-11-02', { following: 1, before: 3, numbered: true })
    expect(topics([block], lower, NOV)).toEqual(['2026-11-02 Mini test 1', '2026-11-04 Mini test 2'])
    expect(topicRun(block, lower, [], '2026-11-02').following).toBe(1)
  })
  it('raised, adds more classes', () => {
    const more = setTopics(run, block, [], '2026-11-02', { text: 'Mini test 1', following: 5, before: 3, numbered: true })
    expect(topicRun(block, more, [], '2026-11-02').following).toBe(5)
  })
})

describe('Topic and link, each with its own Repeat for', () => {
  const zoom = { label: 'Join', url: 'https://example.com' }
  const both = setTopics(setTopics([], block, [], '2026-11-02', { text: 'Rome', following: 4, numbered: false }), block, [], '2026-11-02', { link: zoom, following: 1, numbered: false })
  const linkOn = (records: ClassRecord[]) => classesInWeek([block], records, [], NOV).filter((c) => c.link).map((c) => c.shownOn)

  it('counts the link on its own, whatever the topic does', () => {
    expect(linkRun(block, both, [], '2026-11-02')).toBe(1)
    expect(topicRun(block, both, [], '2026-11-02').following).toBe(4)
    expect(linkRun(block, [], [], '2026-11-02')).toBe(0)
  })
  it('lowering the link count takes off only the link', () => {
    const lower = setTopics(both, block, [], '2026-11-02', { link: zoom, following: 0, before: 1, numbered: false })
    expect(linkOn(lower)).toEqual(['2026-11-02'])
    expect(topicRun(block, lower, [], '2026-11-02').following).toBe(4)
  })
  it('lowering the topic count takes off only the topic', () => {
    const lower = setTopics(both, block, [], '2026-11-02', { text: 'Rome', following: 0, before: 4, numbered: false })
    expect(topics([block], lower, NOV)).toEqual(['2026-11-02 Rome'])
    expect(linkOn(lower)).toEqual(['2026-11-02', '2026-11-04'])
  })
})
