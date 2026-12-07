import { describe, expect, it } from 'vitest'
import { doneEarlyAt, minutesLeft, addDays, changeClass, classDates, classesFrom, classesInWeek, moveClass, moveFrom, scheduleText, hasPassed, passedShare, isWebLink, setTopics } from '../shared/classes'
import { dayKey } from '../shared/lessons'
import type { BlockSchedule, ClassRecord, TimeBlock } from '../shared/types'
import { weekDays, weekdayOf } from '../shared/week'

const WEEKENDS = [5, 6]
const MONDAY = '2026-11-02'

const block = (patch: Partial<TimeBlock> = {}): TimeBlock => ({ id: 'b', title: 'Art', emoji: '', color: '#000', weekday: 3, start: 600, end: 660, ...patch })
const every = (days: number, from = MONDAY, until?: string): TimeBlock => block({ schedule: { kind: 'every', days, from, until } })
const week = (date: Date) => weekDays(date).map(dayKey)
const THIS_WEEK = week(new Date(2026, 10, 4))
const NEXT_WEEK = week(new Date(2026, 10, 11))

describe('addDays', () => {
  it('crosses a month and the clock change', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
  })
})

describe('classDates', () => {
  it('gives a block with no schedule its weekday in every week', () => {
    expect(classDates(block(), WEEKENDS, '2026-11-02', '2026-11-15')).toEqual(['2026-11-05', '2026-11-12'])
  })
  it('gives a one-time block its date only', () => {
    const once = block({ date: '2026-11-04' })
    expect(classDates(once, WEEKENDS, '2026-11-02', '2026-11-08')).toEqual(['2026-11-04'])
    expect(classDates(once, WEEKENDS, '2026-11-09', '2026-11-15')).toEqual([])
  })
  it('keeps once a week inside its period', () => {
    const art = block({ schedule: { kind: 'weekdays', weekdays: [3], from: '2026-11-02', until: '2027-02-28' } })
    const all = classDates(art, WEEKENDS, '2026-01-01', '2027-12-31')
    expect(all[0]).toBe('2026-11-05')
    expect(all[all.length - 1]).toBe('2027-02-25')
    expect(all).toHaveLength(17)
    expect(all.every((date, i) => i === 0 || date === addDays(all[i - 1], 7))).toBe(true)
  })
  it('keeps a chosen weekday even when it is a day off', () => {
    const saturday = block({ schedule: { kind: 'weekdays', weekdays: [5] } })
    expect(classDates(saturday, WEEKENDS, '2026-11-02', '2026-11-08')).toEqual(['2026-11-07'])
  })
  it('counts every 3 days in working days only', () => {
    const dates = classDates(every(3), WEEKENDS, MONDAY, '2026-11-13')
    expect(dates).toEqual(['2026-11-02', '2026-11-05', '2026-11-10', '2026-11-13'])
    expect(dates.map(weekdayOf)).toEqual([0, 3, 1, 4])
  })
  it('lands on weekends with no days off', () => {
    expect(classDates(every(3), [], MONDAY, '2026-11-11')).toEqual(['2026-11-02', '2026-11-05', '2026-11-08', '2026-11-11'])
  })
  it('follows the days off when they change', () => {
    expect(classDates(every(3), [2], MONDAY, '2026-11-09')).toEqual(['2026-11-02', '2026-11-06', '2026-11-09'])
  })
  it('gives the same dates when asked for a later part only', () => {
    expect(classDates(every(3), WEEKENDS, '2026-11-09', '2026-11-15')).toEqual(['2026-11-10', '2026-11-13'])
  })
  it('starts on the next working day when the start is a day off', () => {
    expect(classDates(every(2, '2026-11-07'), WEEKENDS, '2026-11-07', '2026-11-11')).toEqual(['2026-11-09', '2026-11-11'])
  })
  it('stops at the end date', () => {
    expect(classDates(every(1, MONDAY, '2026-11-03'), WEEKENDS, MONDAY, '2026-11-30')).toEqual(['2026-11-02', '2026-11-03'])
  })
  it('has nothing when every day is off, instead of never finishing', () => {
    expect(classDates(every(1), [0, 1, 2, 3, 4, 5, 6], MONDAY, '2026-11-30')).toEqual([])
  })
})

describe('classesInWeek', () => {
  const shown = (blocks: TimeBlock[], records: ClassRecord[], dates: string[]) => classesInWeek(blocks, records, WEEKENDS, dates).map((c) => c.shownOn)

  it('shows a cancelled class as cancelled', () => {
    const [art] = classesInWeek([block()], [{ blockId: 'b', date: '2026-11-05', cancelled: true }], WEEKENDS, THIS_WEEK)
    expect(art.cancelled).toBe(true)
    expect(classesInWeek([block()], [{ blockId: 'b', date: '2026-11-05', cancelled: true }], WEEKENDS, NEXT_WEEK)[0].cancelled).toBe(false)
  })
  it('shows a moved class on its new date only, leaving the others', () => {
    const records = [{ blockId: 'b', date: '2026-11-05', movedTo: { date: '2026-11-06', start: 720, end: 780 } }]
    const [moved] = classesInWeek([block()], records, WEEKENDS, THIS_WEEK)
    expect(moved).toMatchObject({ shownOn: '2026-11-06', weekday: 4, start: 720, end: 780, moved: true })
    expect(shown([block()], records, NEXT_WEEK)).toEqual(['2026-11-12'])
  })
  it('follows a class moved into another week', () => {
    const records = [{ blockId: 'b', date: '2026-11-05', movedTo: { date: '2026-11-10', start: 600, end: 660 } }]
    expect(shown([block()], records, THIS_WEEK)).toEqual([])
    expect(shown([block()], records, NEXT_WEEK).sort()).toEqual(['2026-11-10', '2026-11-12'])
  })
  it('leaves out a moved class whose block is gone', () => {
    expect(shown([], [{ blockId: 'b', date: '2026-11-05', movedTo: { date: '2026-11-06', start: 600, end: 660 } }], THIS_WEEK)).toEqual([])
  })
  it('gives each class its own key', () => {
    const classes = classesInWeek([block({ schedule: { kind: 'weekdays', weekdays: [0, 3] } })], [], WEEKENDS, THIS_WEEK)
    expect(new Set(classes.map((c) => c.key)).size).toBe(2)
  })
})

describe('changeClass', () => {
  it('adds a record and changes it', () => {
    const records = changeClass([], 'b', MONDAY, { cancelled: true })
    expect(records).toEqual([{ blockId: 'b', date: MONDAY, cancelled: true }])
    expect(changeClass(records, 'b', '2026-11-03', { cancelled: true })).toHaveLength(2)
  })
  it('drops a record with nothing left on it', () => {
    expect(changeClass([{ blockId: 'b', date: MONDAY, cancelled: true }], 'b', MONDAY, { cancelled: false })).toEqual([])
  })
  it('keeps what else is set on the class', () => {
    const records = changeClass([{ blockId: 'b', date: MONDAY, cancelled: true, movedTo: { date: '2026-11-03', start: 0, end: 60 } }], 'b', MONDAY, { cancelled: false })
    expect(records[0].movedTo?.date).toBe('2026-11-03')
  })
})

describe('moveClass', () => {
  it('remembers where it went', () => {
    expect(moveClass([], block(), '2026-11-05', { date: '2026-11-06', start: 600, end: 660 })[0].movedTo?.date).toBe('2026-11-06')
  })
  it('forgets the move when it goes back home', () => {
    const records = moveClass([], block(), '2026-11-05', { date: '2026-11-06', start: 600, end: 660 })
    expect(moveClass(records, block(), '2026-11-05', { date: '2026-11-05', start: 600, end: 660 })).toEqual([])
  })
})

describe('scheduleText', () => {
  const text = (schedule: BlockSchedule) => scheduleText(schedule, WEEKENDS, MONDAY)

  it('names the weekdays in order', () => {
    expect(text({ kind: 'weekdays', weekdays: [3, 0] })).toBe('Every Mon and Thu.')
  })
  it('counts the classes when there is an end', () => {
    expect(text({ kind: 'weekdays', weekdays: [3], until: '2026-11-12' })).toBe('Every Thu until 12 November 2026: 2 blocks.')
  })
  it('says working days', () => {
    expect(text({ kind: 'every', days: 3, from: MONDAY })).toBe('Every 3 working days from 2 November 2026.')
    expect(text({ kind: 'every', days: 1, from: MONDAY, until: MONDAY })).toBe('Every working day from 2 November 2026 until 2 November 2026: 1 block.')
  })
})

describe('topics', () => {
  const daily = block({ schedule: { kind: 'every', days: 1, from: MONDAY, until: '2026-11-13' } })
  const topicOn = (records: ClassRecord[], date: string) => records.find((r) => r.date === date)?.topic

  it('numbers 9 mini tests and follows them with 3 revisions on a 12-day block', () => {
    const tests = setTopics([], daily, [], MONDAY, { text: 'Mini test', following: 8, numbered: true })
    const records = setTopics(tests, daily, [], '2026-11-11', { text: 'Revision', following: 2, numbered: false })
    const dates = classDates(daily, [], MONDAY, '2026-11-13')
    expect(dates).toHaveLength(12)
    expect(dates.map((d) => topicOn(records, d))).toEqual([...Array.from({ length: 9 }, (_, i) => `Mini test ${i + 1}`), 'Revision', 'Revision', 'Revision'])
  })
  it('reaches exactly 3 classes of a weekly block', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { text: 'Sculpting', following: 2, numbered: false })
    expect(records.map((r) => r.date).sort()).toEqual(['2026-11-05', '2026-11-12', '2026-11-19'])
  })
  it('leaves the others alone when one is changed afterwards', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { text: 'Sculpting', following: 2, numbered: false })
    const changed = setTopics(records, block(), WEEKENDS, '2026-11-12', { text: 'Clay', following: 0, numbered: false })
    expect(['2026-11-05', '2026-11-12', '2026-11-19'].map((d) => topicOn(changed, d))).toEqual(['Sculpting', 'Clay', 'Sculpting'])
  })
  it('skips a cancelled class', () => {
    const cancelled = changeClass([], 'b', '2026-11-12', { cancelled: true })
    const records = setTopics(cancelled, block(), WEEKENDS, '2026-11-05', { text: 'Clay', following: 1, numbered: true })
    expect(topicOn(records, '2026-11-12')).toBeUndefined()
    expect(topicOn(records, '2026-11-19')).toBe('Clay 2')
  })
  it('stops where the schedule ends', () => {
    expect(classesFrom(daily, [], [], '2026-11-12', 5).map((c) => c.shownOn)).toEqual(['2026-11-12', '2026-11-13'])
  })
  it('finds classes far ahead on a block with no end', () => {
    expect(classesFrom(block(), [], WEEKENDS, '2026-11-05', 30)).toHaveLength(30)
  })
  it('takes an empty topic away and leaves no record behind', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { text: 'Clay', following: 1, numbered: false })
    expect(setTopics(records, block(), WEEKENDS, '2026-11-05', { text: ' ', following: 1, numbered: false })).toEqual([])
  })
  it('shows on the class in the week', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { text: 'Clay', following: 0, numbered: false })
    expect(classesInWeek([block()], records, WEEKENDS, THIS_WEEK)[0].topic).toBe('Clay')
    expect(classesInWeek([block()], records, WEEKENDS, NEXT_WEEK)[0].topic).toBeUndefined()
  })
})

describe('class links', () => {
  const zoom = { label: 'Join Zoom', url: 'https://zoom.us/j/123' }
  const linkOn = (records: ClassRecord[], date: string) => records.find((r) => r.date === date)?.link

  it('goes on this class and the next 3, and on no others', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { link: zoom, following: 3, numbered: false })
    const dates = ['2026-10-29', '2026-11-05', '2026-11-12', '2026-11-19', '2026-11-26', '2026-12-03']
    expect(dates.map((d) => linkOn(records, d)?.label)).toEqual([undefined, 'Join Zoom', 'Join Zoom', 'Join Zoom', 'Join Zoom', undefined])
  })
  it('leaves topics alone when only the link is set, and links alone when only the topic is', () => {
    const topics = setTopics([], block(), WEEKENDS, '2026-11-05', { text: 'Clay', following: 1, numbered: false })
    const linked = setTopics(topics, block(), WEEKENDS, '2026-11-05', { link: zoom, following: 1, numbered: false })
    expect(linked.map((r) => r.topic)).toEqual(['Clay', 'Clay'])
    const retitled = setTopics(linked, block(), WEEKENDS, '2026-11-05', { text: 'Wood', following: 0, numbered: false })
    expect(linkOn(retitled, '2026-11-05')).toEqual(zoom)
  })
  it('comes off with null and leaves no record behind', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { link: zoom, following: 1, numbered: false })
    expect(setTopics(records, block(), WEEKENDS, '2026-11-05', { link: null, following: 1, numbered: false })).toEqual([])
  })
  it('shows on the class in the week', () => {
    const records = setTopics([], block(), WEEKENDS, '2026-11-05', { link: zoom, following: 0, numbered: false })
    expect(classesInWeek([block()], records, WEEKENDS, THIS_WEEK)[0].link).toEqual(zoom)
  })
  it('accepts only http and https addresses', () => {
    expect(isWebLink('https://zoom.us/j/123?pwd=abc')).toBe(true)
    expect(isWebLink(' http://example.com ')).toBe(true)
    expect(isWebLink('zoom.us/j/123')).toBe(false)
    expect(isWebLink('file:///C:/x.exe')).toBe(false)
    expect(isWebLink('javascript:alert(1)')).toBe(false)
    expect(isWebLink('https://')).toBe(false)
  })
})

describe('custom dates', () => {
  // 6 meetings at the same time on dates with no pattern, over two months.
  const DATES = ['2026-11-05', '2026-11-13', '2026-11-24', '2026-12-01', '2026-12-02', '2026-12-17']
  const meetings = (dates = DATES) => block({ weekday: 3, schedule: { kind: 'dates', dates } })
  let ids = 0
  const newId = () => `n${++ids}`

  it('has a class on each picked date and nowhere else, days off or not', () => {
    expect(classDates(meetings(), WEEKENDS, '2026-01-01', '2027-12-31')).toEqual(DATES)
    expect(classDates(meetings(), WEEKENDS, '2026-11-10', '2026-11-30')).toEqual(['2026-11-13', '2026-11-24'])
  })
  it('loses a class when its date is taken out', () => {
    expect(classDates(meetings(DATES.filter((d) => d !== '2026-11-24')), [], '2026-01-01', '2027-12-31')).toHaveLength(5)
  })
  it('says how many classes and from when to when', () => {
    expect(scheduleText({ kind: 'dates', dates: DATES }, WEEKENDS, MONDAY)).toBe('6 blocks on picked dates, from 5 November 2026 to 17 December 2026.')
  })
  it('moves only one date when one class is moved', () => {
    const records = moveClass([], meetings(), '2026-11-24', { date: '2026-11-25', start: 600, end: 660 })
    const shown = (week: string[]) => classesInWeek([meetings()], records, [], week).map((c) => c.shownOn)
    expect(shown(['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29'])).toEqual(['2026-11-25'])
    expect(shown(THIS_WEEK)).toEqual(['2026-11-05'])
  })
  it('shifts every date from the cut on with a move from now on, and keeps the earlier ones', () => {
    const { blocks } = moveFrom(meetings(), [], [], '2026-11-24', { days: 1, start: 600, end: 660 }, undefined, newId)
    const all = blocks.flatMap((b) => classDates(b, [], '2026-01-01', '2027-12-31')).sort()
    expect(all).toEqual(['2026-11-05', '2026-11-13', '2026-11-25', '2026-12-02', '2026-12-03', '2026-12-18'])
  })
  it('moves only that weekday from now on in weekday mode', () => {
    const { blocks } = moveFrom(meetings(), [], [], '2026-11-24', { days: 1, start: 600, end: 660 }, [1], newId)
    const all = blocks.flatMap((b) => classDates(b, [], '2026-01-01', '2027-12-31')).sort()
    // Tuesdays from 24 Nov on (24 Nov, 1 Dec) go to Wednesday; 2 Dec and 17 Dec stay.
    expect(all).toEqual(['2026-11-05', '2026-11-13', '2026-11-25', '2026-12-02', '2026-12-02', '2026-12-17'])
  })
  it('keeps what is set on a class when the dates move', () => {
    const records = setTopics([], meetings(), [], '2026-12-01', { text: 'Review', following: 0, numbered: false })
    const result = moveFrom(meetings(), records, [], '2026-11-24', { days: 1, start: 600, end: 660 }, undefined, newId)
    expect(result.records.find((r) => r.topic === 'Review')?.date).toBe('2026-12-02')
  })
})

describe('hasPassed', () => {
  it('is true for earlier days, and today once it has ended', () => {
    expect(hasPassed('2026-11-04', 1000, '2026-11-05', 600)).toBe(true)
    expect(hasPassed('2026-11-05', 600, '2026-11-05', 600)).toBe(true)
  })
  it('is false for what is under way or still to come', () => {
    expect(hasPassed('2026-11-05', 601, '2026-11-05', 600)).toBe(false)
    expect(hasPassed('2026-11-06', 0, '2026-11-05', 600)).toBe(false)
  })
})

describe('minutesLeft', () => {
  it('counts down while it is under way', () => {
    expect(minutesLeft('2026-11-06', 810, 960, '2026-11-06', 810)).toBe(150)
    expect(minutesLeft('2026-11-06', 810, 960, '2026-11-06', 959)).toBe(1)
  })
  it('is null before and after', () => {
    expect(minutesLeft('2026-11-06', 810, 960, '2026-11-06', 809)).toBeNull()
    expect(minutesLeft('2026-11-06', 810, 960, '2026-11-06', 960)).toBeNull()
  })
  it('is null on another day', () => {
    expect(minutesLeft('2026-11-07', 810, 960, '2026-11-06', 900)).toBeNull()
  })
})

describe('blocks finished early', () => {
  const local = (date: string, h: number, m: number) => {
    const [y, mo, d] = date.split('-').map(Number)
    return new Date(y, mo - 1, d, h, m).toISOString()
  }
  const art = { shownOn: '2026-11-16', start: 18 * 60, end: 21 * 60 }

  it('knows the minute a block was ticked done before its end', () => {
    expect(doneEarlyAt({ ...art, doneAt: local('2026-11-16', 19, 59) })).toBe(19 * 60 + 59)
  })

  it('is not early when done at or after the end, on a later day, or not done', () => {
    expect(doneEarlyAt({ ...art, doneAt: local('2026-11-16', 21, 0) })).toBeNull()
    expect(doneEarlyAt({ ...art, doneAt: local('2026-11-17', 9, 0) })).toBeNull()
    expect(doneEarlyAt(art)).toBeNull()
  })

  it('frees the whole block when ticked before it began', () => {
    expect(doneEarlyAt({ ...art, doneAt: local('2026-11-16', 17, 0) })).toBe(18 * 60)
    expect(doneEarlyAt({ ...art, doneAt: local('2026-11-15', 20, 0) })).toBe(18 * 60)
  })
})

describe('time until a block starts', () => {
  it('counts from now however far, and stops once it has started', async () => {
    const { minutesUntil, untilText } = await import('../shared/classes')
    const now = new Date(2026, 10, 24, 15, 40)
    expect(minutesUntil('2026-11-24', 16 * 60, now)).toBe(20)
    expect(minutesUntil('2026-11-24', 15 * 60, now)).toBeNull()
    expect(untilText(minutesUntil('2026-12-28', 9 * 60, now)!)).toBe('33 days')
    expect(untilText(25)).toBe('25 min')
    expect(untilText(200)).toBe('3h 20 min')
    expect(untilText(2 * 1440 + 300)).toBe('2 days 5h')
  })
})

describe('passedShare', () => {
  it('is all over on an earlier day and none on a later one', () => {
    expect(passedShare('2026-11-04', 600, 690, '2026-11-05', 0)).toBe(1)
    expect(passedShare('2026-11-06', 600, 690, '2026-11-05', 1400)).toBe(0)
  })
  it('runs with the now line today', () => {
    expect(passedShare('2026-11-05', 600, 690, '2026-11-05', 645)).toBe(0.5)
    expect(passedShare('2026-11-05', 600, 690, '2026-11-05', 500)).toBe(0)
    expect(passedShare('2026-11-05', 600, 690, '2026-11-05', 700)).toBe(1)
  })
})

describe('Every block topic by weekday', () => {
  const art = block({ weekday: 0, schedule: { kind: 'weekdays', weekdays: [0, 1, 2, 3, 4] }, topic: { text: 'Painting', from: MONDAY, byDay: { 0: 'Pencil art', 2: 'Pencil art', 4: 'Pencil art' } } })
  it('shows the weekday own topic, else the block one', () => {
    const topics = classesInWeek([art], [], WEEKENDS, THIS_WEEK).map((c) => [weekdayOf(c.date), c.topic, c.topicFromBlock])
    expect(topics).toEqual([
      [0, 'Pencil art', true],
      [1, 'Painting', true],
      [2, 'Pencil art', true],
      [3, 'Painting', true],
      [4, 'Pencil art', true]
    ])
  })
  it('leaves the other days bare when only some weekdays have one', () => {
    const some = { ...art, topic: { text: '', from: MONDAY, byDay: { 2: 'Pencil art' } } }
    const topics = classesInWeek([some], [], WEEKENDS, THIS_WEEK).map((c) => c.topic)
    expect(topics).toEqual([undefined, undefined, 'Pencil art', undefined, undefined])
  })
  it('lets a class own topic win', () => {
    const records: ClassRecord[] = [{ blockId: 'b', date: MONDAY, topic: 'Mini test' }]
    expect(classesInWeek([art], records, WEEKENDS, THIS_WEEK)[0].topic).toBe('Mini test')
  })
})
