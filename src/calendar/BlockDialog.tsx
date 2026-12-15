import { ColorChooser } from './ColorChooser'
import { Fragment, useContext, useEffect, useState } from 'react'
import { DAY_MINUTES, firstCharacter, spreadFrom, parseTime, THIS_TIME, timeBoxValue, timesOfDay, type DayTime } from '../../shared/blocks'
import { addDays, extraWeeks, isWebLink, numberedTopic, scheduleText, type CalendarClass, type TopicEdit } from '../../shared/classes'
import { upcomingGoals } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { BlockBreak, BlockLink, BlockTopic, BlockSchedule, ClassRecord, Goal, TimeBlock } from '../../shared/types'
import { weekdayOf, weekPlace } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { Tour } from '../tour/Tour'
import { chunk, clearFiles, fileName, ownerOf, shownPath, startingLayout, upcomingClasses, withFolderFiles, type ClassSlot, type FolderLayout } from '../../shared/folders'
import { FolderFilesDialog } from './FolderFilesDialog'
import { EmojiChooser } from './EmojiChooser'
import { CalendarFiles, folderFiles } from './files'
import { LengthInput, lengthLabel } from './LengthInput'
import { WeekdayPicker } from './WeekdayPicker'
import { DatesPicker } from './DatesPicker'
import { Help } from '../components/Help'
import { TimeInput } from '../components/TimeInput'
import { clockNow, timeLabel } from '../../shared/clock'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A block being added (no id yet) or edited. */
export type BlockDraft = Omit<TimeBlock, 'id'> & { id?: string }

type Repeat = 'weekly' | 'every' | 'weeks' | 'once' | 'dates'

/** Usual gaps between the times of a block that happens several times a day, in minutes. */
const GAPS = [30, 45, 60, 90, 120, 150, 180, 210, 240, 300, 360, 480, 720]

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'every', label: 'Every few days' },
  { value: 'weeks', label: 'Every few weeks' },
  { value: 'once', label: 'One time' },
  { value: 'dates', label: 'Custom' }
]

export function BlockDialog({
  draft,
  item,
  tagged,
  weekDates,
  daysOff,
  goals,
  reach,
  run,
  onClose,
  onSave,
  onDelete,
  onCancelClass,
  onMoveClass,
  onPutBack,
  blocks,
  records,
  palette,
  inside = []
}: {
  draft: BlockDraft
  /** Blocks shown as a break inside this one on the day it was opened from: listed with the breaks, and left out of its time. */
  inside?: { key: string; name: string; emoji: string; start: number; end: number; guide?: boolean }[]
  /** The class that was clicked to get here. */
  item?: CalendarClass
  /** The block has a preset, which holds its name and emoji. */
  tagged: boolean
  /** The dates of the week on screen, Monday first. */
  weekDates: string[]
  daysOff: number[]
  goals: Goal[]
  /** The dates of this many classes, starting with the one that was clicked. */
  reach: (count: number) => string[]
  /** How many blocks after the clicked one carry its topic now and whether they count up, and how many carry its link. */
  run: { following: number; numbered: boolean; link: number }
  onClose: () => void
  /** `gap`: the weeks on top of the usual gap after this class, if there's a choice. */
  /** `files`: how the pinned folder's files go on the classes, when set in the Files dialog; `classFiles`: the files of the clicked class, when changed. */
  /** `putBack`: the clicked block was dragged on its own, and the whole block took where it was dragged to. */
  onSave: (block: BlockDraft, asPreset: boolean, topics: TopicEdit[], gap?: number, files?: { layout?: FolderLayout; classFiles?: string[] }, times?: DayTime[], putBack?: boolean) => void
  onDelete: () => void
  onCancelClass: (cancelled: boolean) => void
  onMoveClass: () => void
  onPutBack: () => void
  /** All blocks and class records, to show which classes get which files. */
  blocks: TimeBlock[]
  records: ClassRecord[]
  /** The block palette in use, for the colour chooser. */
  palette: string
}) {
  const [block, setBlock] = useState(draft)
  const [asPreset, setAsPreset] = useState(false)
  // With "Every block" on for the clicked block, the field holds the block's own topic, not that weekday's.
  const startTopic = item?.topicFromBlock && draft.topic ? draft.topic.text : (item?.topic ?? '')
  const [topic, setTopic] = useState(startTopic)
  // "Different on some weekdays": a topic per weekday (0 for Monday) that replaces the block's one on that day.
  const [topicDays, setTopicDays] = useState<Record<string, string>>(item?.topicFromBlock ? (draft.topic?.byDay ?? {}) : {})
  const [byWeekday, setByWeekday] = useState(Object.keys(topicDays).length > 0)
  const [following, setFollowing] = useState(run.following)
  const [numbered, setNumbered] = useState(run.numbered)
  const [linkFollowing, setLinkFollowing] = useState(run.link)
  const [linkLabel, setLinkLabel] = useState(item?.link?.label ?? '')
  const [linkUrl, setLinkUrl] = useState(item?.link?.url ?? '')
  // The link goes on every block of this block from this one on, forever.
  const [linkEvery, setLinkEvery] = useState(item?.linkFromBlock === true)
  // The topic goes on every block of this block from this one on, forever.
  const [topicEvery, setTopicEvery] = useState(item?.topicFromBlock === true)
  const set = (patch: Partial<BlockDraft>) => setBlock((b) => ({ ...b, ...patch }))
  const { mainFolders } = useContext(CalendarFiles)
  const hasFolders = mainFolders.length > 0
  const [folderNote, setFolderNote] = useState<string | null>(null)
  // The pinned folder's files (null while reading, 'missing' when it can't be read).
  const [folderList, setFolderList] = useState<string[] | 'missing' | null>(null)
  useEffect(() => {
    let current = true
    setFolderList(null)
    if (block.folder) folderFiles(block.folder).then((files) => current && setFolderList(files ?? 'missing'))
    return () => void (current = false)
  }, [block.folder])
  // How the files go on the classes, once set in the Files dialog.
  const [layout, setLayout] = useState<FolderLayout | undefined>(undefined)
  // The Files dialog, open with the layout it starts from.
  const [arranging, setArranging] = useState<{ folder: string; initial: FolderLayout; classes: ClassSlot[] } | null>(null)
  // The files of the clicked class, as changed here.
  const [classFiles, setClassFiles] = useState(item?.files ?? [])
  const classFilesChanged = classFiles.join('|') !== (item?.files ?? []).join('|')

  /**
   * The pinned folder's files as they go on the blocks now (set in Files… or here, else as they start), and the
   * blocks they can start on: for Starts on and Files per block, shown right under the folder.
   */
  function folderPlan(): { shown: FolderLayout; classes: ClassSlot[] } | null {
    if (!block.folder || !Array.isArray(folderList) || repeat === 'once') return null
    const today = dayKey(clockNow())
    const now = { ...result(), id: draft.id ?? 'new' } as TimeBlock
    const shown = layout ?? startingLayout(blocks, records, daysOff, now, folderList, today)
    const classes = upcomingClasses(blocks, records, daysOff, now, today, folderList.length * 2 + 20).filter((c) => !c.topic)
    return { shown, classes }
  }

  /** A change to Starts on or Files per block: kept as the layout the block is saved with. */
  function changePlan(shown: FolderLayout, patch: Partial<FolderLayout>) {
    const next = { ...shown, ...patch }
    if (patch.perClass) next.groups = chunk(shown.groups.flat(), patch.perClass)
    setLayout(next)
    set({ folderStart: next.start, perClass: next.perClass, leftOut: next.leftOut })
  }

  /** Opens the Files dialog for `folder` with the block as set now. `fresh`: a folder just picked, which starts clean. */
  async function arrange(folder: string, fresh: boolean) {
    const files = await folderFiles(folder)
    if (!files) return setFolderNote('This folder can’t be read.')
    const today = dayKey(clockNow())
    const now = { ...result(), id: draft.id ?? 'new', folder, ...(fresh && { folderStart: undefined, leftOut: undefined }) } as TimeBlock
    // The files on classes from today on are the old folder's.
    const current = fresh ? clearFiles(blocks, records, now, today) : records
    // A layout set earlier in this dialog is brought up to date: the folder may have changed since.
    const initial = layout && !fresh ? withFolderFiles(layout, files) : startingLayout(blocks, current, daysOff, now, files, today)
    const classes = upcomingClasses(blocks, current, daysOff, now, today, files.length * 2 + 20).filter((c) => !c.topic)
    setArranging({ folder, initial, classes })
  }

  async function pinFolder() {
    if (!hasFolders) return
    const picked = await window.api.pickFolder({ title: 'Choose a folder to pin to this block', defaultPath: block.folder ?? mainFolders[0] })
    if (!picked) return
    const inside = ownerOf(mainFolders, picked) !== null
    setFolderNote(inside ? null : 'Pick a folder inside one of your main folders (they’re on Home; add one there).')
    if (inside) await arrange(picked, picked.toLowerCase() !== block.folder?.toLowerCase())
  }

  const saved = draft.schedule
  const clickedDate = item?.shownOn ?? weekDates[weekPlace(draft.weekday)]
  const [repeat, setRepeat] = useState<Repeat>(draft.date ? 'once' : saved?.kind === 'every' || saved?.kind === 'weeks' || saved?.kind === 'dates' ? saved.kind : 'weekly')
  const [date, setDate] = useState(draft.date ?? clickedDate)
  const [weekdays, setWeekdays] = useState(saved?.kind === 'weekdays' ? saved.weekdays : [draft.weekday])
  const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
  const WORK_DAYS = [0, 1, 2, 3, 4]
  const allDays = repeat === 'weekly' && weekdays.length === 7
  const workDays = repeat === 'weekly' && weekdays.length === 5 && WORK_DAYS.every((d) => weekdays.includes(d))
  // Several times a day: the blocks set up together with this one, this one marked THIS_TIME. A numbered name shows as empty.
  // A time with earlier weeks split off counts once: its block on the clicked date.
  const mates = draft.group ? timesOfDay(blocks, { ...draft, id: draft.id ?? 'new' } as TimeBlock, clickedDate) : []
  const ownName = (part: string | undefined) => (part && !(part.startsWith(`${draft.title} `) && /^\d+$/.test(part.slice(draft.title.length + 1))) ? part : '')
  const [times, setTimes] = useState<DayTime[]>(() =>
    mates.length > 1 ? mates.map((b) => ({ id: b.id === draft.id ? THIS_TIME : b.id, part: ownName(b.part), start: b.start, end: b.end })) : [{ id: THIS_TIME, part: '', start: draft.start, end: draft.end }]
  )
  const several = times.length > 1
  // "Same for all" starts from the times as they are: the first gap (from one's end to the next's start) and the first length.
  const [fillEvery, setFillEvery] = useState(() => {
    const s = [...times].sort((a, b) => a.start - b.start)
    return s.length > 1 && s[1].start > s[0].end ? s[1].start - s[0].end : 210
  })
  const [fillLength, setFillLength] = useState(() => Math.max(1, Math.min(...times.map((t) => t.end - t.start))))
  const [fillNote, setFillNote] = useState('')
  /** Whether Spread puts the other times after this one (this one first) or before it (this one last). */
  const [spreadSide, setSpreadSide] = useState<'after' | 'before'>('after')
  /**
   * Spreads the times evenly from this one's start, each `minutes` long with `gap` minutes between them: the others
   * after it, or before it so it is the last. Times that would leave the day are taken off; this one always stays.
   */
  function spreadTimes(gap: number, minutes: number, list = times, note = '', side = spreadSide) {
    const own = list.find((t) => t.id === THIS_TIME) ?? [...list].sort((a, b) => a.start - b.start)[0]
    const kept = spreadFrom(list, own, gap, minutes, side)
    setTimes(kept)
    const lost = list.length - kept.length
    setFillNote(lost > 0 ? ` Only ${kept.length} fit ${side === 'after' ? 'before midnight' : 'after midnight'}, so ${lost === 1 ? '1 time was' : `${lost} times were`} taken off.` : note)
  }
  const breaks = block.breaks ?? []
  const setBreaks = (next: BlockBreak[]) => set({ breaks: next.length ? next : undefined })
  const changeBreak = (i: number, patch: Partial<BlockBreak>) => setBreaks(breaks.map((b, j) => (j === i ? { ...b, ...patch } : b)))
  const blockLength = block.end - block.start
  // Blocks shown as a break inside this one, as long as they are still inside it with the times set here.
  const insideNow = inside.filter((b) => b.start >= block.start && b.end <= block.end && b.end - b.start < blockLength)
  // A guide inside it keeps its time in this block.
  const pausedMinutes = breaks.reduce((sum, b) => sum + b.minutes, 0) + insideNow.reduce((sum, b) => sum + (b.guide ? 0 : b.end - b.start), 0)
  const breaksOk = breaks.every((b) => b.start >= 0 && b.minutes > 0 && b.start + b.minutes <= blockLength)
  /** A new break: in the middle of what's free after the last one, 30 minutes or less. */
  function addBreak() {
    const after = breaks.reduce((end, b) => Math.max(end, b.start + b.minutes), 0)
    const minutes = Math.min(30, Math.max(5, blockLength - after))
    const start = Math.max(0, Math.min(blockLength - minutes, after + Math.round((blockLength - after - minutes) / 2 / 15) * 15))
    setBreaks([...breaks, { title: '', start, minutes }])
  }
  const changeTime = (i: number, patch: Partial<DayTime>) => setTimes((list) => list.map((t, j) => (j === i ? { ...t, ...patch } : t)))
  // A block dragged on its own (to another time, another day or both): its schedule still has the old ones.
  // Changing how it repeats or how many times a day it happens takes the time and weekday it was dragged to, for the whole block.
  const movedDay = item ? weekdayOf(item.shownOn) : draft.weekday
  const movedTime = item && !draft.date && item.moved && (item.shownOn !== item.date || item.start !== draft.start || item.end !== draft.end) ? { start: item.start, end: item.end } : null
  const [tookMovedTime, setTookMovedTime] = useState(false)
  const pendingMove = tookMovedTime ? null : movedTime
  /** The block's own weekday, once it took the one it was dragged to. */
  const ownDay = tookMovedTime ? movedDay : draft.weekday
  function takeMovedTime() {
    if (!pendingMove) return
    setTookMovedTime(true)
    set({ ...pendingMove, weekday: movedDay })
    setWeekdays((days) => (days.length === 1 && days[0] === draft.weekday ? [movedDay] : days))
    setTimes((list) => list.map((t) => (t.id === THIS_TIME ? { ...t, ...pendingMove } : t)))
  }
  /** More or fewer times a day: new ones follow on with the last gap and length; this block's own time stays. */
  function setTimesCount(count: number) {
    takeMovedTime()
    const own = pendingMove ?? { start: block.start, end: block.end }
    const now = several ? (pendingMove ? times.map((t) => (t.id === THIS_TIME ? { ...t, ...pendingMove } : t)) : times) : [{ ...times[0], ...own }]
    if (count < now.length) {
      const others = now.filter((t) => t.id !== THIS_TIME)
      const drop = new Set(others.slice(Math.max(0, count - 1)).map((t) => t.id ?? t))
      return setTimes(now.filter((t) => t.id === THIS_TIME || !drop.has(t.id ?? t)))
    }
    const next = [...now]
    while (next.length < count) {
      const last = next[next.length - 1]
      const length = last.end - last.start
      // From start to start: the last step between the times, or the length and the free gap of Same for all.
      const step = next.length > 1 ? last.start - next[next.length - 2].start : length + fillEvery
      const start = last.start + Math.max(step, length)
      next.push({ part: '', start, end: start + length })
    }
    const length = now.length === 1 ? now[0].end - now[0].start : fillLength
    if (now.length === 1) setFillLength(length)
    setFillNote('')
    if (next.every((t) => t.end <= DAY_MINUTES)) return setTimes(next)
    // They don't all fit before midnight: spread them evenly with a smaller gap, rather than squeezing the last ones.
    const first = Math.min(...next.map((t) => t.start))
    const fits = Math.floor(((DAY_MINUTES - first - count * length) / (count - 1)) / 5) * 5
    const gap = Math.max(0, fits)
    setFillEvery(gap)
    spreadTimes(gap, length, next, fits >= 0 ? ` To fit ${count} before midnight, the gap between them is now ${lengthLabel(gap)}.` : '')
  }
  const timesOk = !several || times.every((t) => t.end > t.start && t.end <= DAY_MINUTES)
  const [pickedDates, setPickedDates] = useState(saved?.kind === 'dates' ? saved.dates : [draft.date ?? clickedDate])
  const [everyDays, setEveryDays] = useState(saved?.kind === 'every' ? saved.days : 2)
  const [everyWeeks, setEveryWeeks] = useState(saved?.kind === 'weeks' ? saved.weeks : 4)
  const [gap, setGap] = useState(saved && item ? extraWeeks(saved, item.date) : 0)
  const [from, setFrom] = useState(saved?.from ?? '')
  const [until, setUntil] = useState(saved?.until ?? '')
  const [endGoal, setEndGoal] = useState(saved?.untilGoal ?? '')
  // A goal that has passed stays on the list for the block already ending at it.
  const goalChoices = goals.filter((g) => g.id === endGoal || upcomingGoals(goals, dayKey(clockNow())).includes(g))

  const startDate = from || clickedDate
  /** These need a start to count from. */
  const counted = repeat === 'every' || repeat === 'weeks'
  const gapShown = item !== undefined && saved?.kind === 'weeks' && repeat === 'weeks'
  const goalStart = goals.find((g) => g.id === endGoal)?.start
  const period = { ...(until && { until }), ...(endGoal && { untilGoal: endGoal }), ...(goalStart !== undefined && { untilStart: goalStart }) }
  const schedule: BlockSchedule | undefined =
    repeat === 'dates'
      ? { kind: 'dates', dates: pickedDates }
      : repeat === 'every'
      ? { kind: 'every', days: everyDays, from: startDate, ...period }
      : repeat === 'weeks'
      ? { kind: 'weeks', weeks: everyWeeks, from: startDate, ...period, ...(saved?.kind === 'weeks' && saved.gaps && { gaps: saved.gaps }) }
      : repeat === 'weekly' && (weekdays.length !== 1 || from || until)
        ? { kind: 'weekdays', weekdays, ...(from && { from }), ...period }
        : undefined

  const periodOk = repeat === 'once' || repeat === 'dates' || !until || until >= (counted ? startDate : from)
  const whenOk = repeat === 'once' ? date !== '' : repeat === 'dates' ? pickedDates.length > 0 : repeat === 'every' ? everyDays >= 1 : repeat === 'weeks' ? everyWeeks >= 1 : weekdays.length > 0
  // A link needs an http(s) address; "What it says" alone isn't one.
  const linkProblem = !linkUrl.trim() ? (linkLabel.trim() ? 'Add the link itself under Your link.' : null) : isWebLink(linkUrl) ? null : 'The link must start with http:// or https://.'
  const ready = block.title.trim() !== '' && (several ? timesOk : block.end > block.start) && whenOk && periodOk && linkProblem === null && (several || breaksOk)

  /** The block as set here. Only what belongs to its way of repeating is kept. */
  function result(): BlockDraft {
    const { date: _date, schedule: _schedule, note: _note, link: _link, topic: _topic, folder: _folder, folderStart, perClass, leftOut, ...rest } = block
    const title = block.title.trim()
    const note = block.note?.trim()
    const pinned = block.folder && repeat !== 'once' ? { folder: block.folder, ...(folderStart && { folderStart }), ...(perClass && perClass > 1 && { perClass }), ...(leftOut?.length && { leftOut }) } : {}
    const details = { ...(note && { note }), ...pinned, ...everyLink(), ...everyTopic() }
    if (repeat === 'once') return { ...rest, ...details, title, date, weekday: weekdayOf(date) }
    const weekday = repeat === 'weekly' ? weekdays[0] : repeat === 'dates' ? weekdayOf(pickedDates[0]) : weekdayOf(startDate)
    return { ...rest, ...details, title, weekday, ...(schedule && { schedule }) }
  }

  const linkNow = linkUrl.trim() ? { label: linkLabel.trim(), url: linkUrl.trim() } : null
  const topicChanged = topic.trim() !== startTopic
  const linkChanged = (linkNow?.label ?? '') !== (item?.link?.label ?? '') || (linkNow?.url ?? '') !== (item?.link?.url ?? '')
  /** "Every block" was on for the clicked block and is turned off here with another link typed: only this block (and its Repeat for) gets that one. */
  const linkOverride = !linkEvery && item?.linkFromBlock === true && linkNow !== null && linkChanged

  /** "Every block" was on for the clicked block and is turned off here with another topic typed: only this block (and its Repeat for) gets that one. */
  const topicOverride = !topicEvery && item?.topicFromBlock === true && topic.trim() !== '' && topicChanged

  /** "Every block from now on" starts on this block, or today when this block is still to come. */
  const everyFrom = item ? (item.date < dayKey(clockNow()) ? item.date : dayKey(clockNow())) : ''

  /** The block's "Every block" topic as set here, like its link. */
  function everyTopic(): { topic?: BlockTopic } {
    if (!item || block.date || repeat === 'once') return block.topic && repeat !== 'once' ? { topic: block.topic } : {}
    if (topicEvery) {
      const days = dayTopics()
      if (!topic.trim() && !days) return {}
      const from = block.topic && block.topic.from < everyFrom ? block.topic.from : everyFrom
      return { topic: { text: topic.trim(), from, ...(days && { byDay: days }) } }
    }
    if (item.topicFromBlock && !topicOverride) return {}
    return block.topic ? { topic: block.topic } : {}
  }

  /** The weekdays a topic can be set for: the block's own days when it repeats on weekdays, else all seven. */
  const topicWeekdays = repeat === 'weekly' ? [...weekdays].sort((a, b) => a - b) : [0, 1, 2, 3, 4, 5, 6]
  /** The weekday topics typed here, for the block's days only; none when "Different on some weekdays" is off. */
  function dayTopics(): Record<string, string> | undefined {
    if (!byWeekday) return undefined
    const days = Object.fromEntries(topicWeekdays.map((d) => [String(d), topicDays[d]?.trim() ?? '']).filter(([, text]) => text !== ''))
    return Object.keys(days).length > 0 ? days : undefined
  }

  /** What "Every block" does to the topic, said beside it; empty when it has nothing to say. */
  function everyTopicText(): string {
    if (topicEvery && repeat !== 'once' && dayTopics()) return `From ${dayLabel(everyFrom, clockNow())} on, with no end, each weekday shows its own topic${topic.trim() ? `, and the other days “${topic.trim()}”` : '; the other days have none'}. A block with a topic or files of its own keeps them.`
    if (topicEvery && repeat !== 'once') return topic.trim() ? `“${topic.trim()}” shows on every block from ${dayLabel(everyFrom, clockNow())} on, with no end. A block with a topic or files of its own keeps them.` : 'Type a topic to put on every block.'
    if (!item?.topicFromBlock || !item.topic) return ''
    if (!topic.trim()) return `“${item.topic}” comes off every block.`
    if (topicOverride) return `Only this block gets this topic${following > 0 ? ` (and ${following} more)` : ''}; the others keep “${item.topic}”.`
    return `“${item.topic}” stops showing on the blocks after ${following > 0 ? `the next ${following}` : 'this one'}.`
  }

  /** The block's "Every block" link as set here. Opened without a block of it, or for a one-time block, it stays as it was. */
  function everyLink(): { link?: BlockLink } {
    if (!item || block.date || repeat === 'once') return block.link && repeat !== 'once' ? { link: block.link } : {}
    if (linkEvery) {
      if (!linkNow) return {}
      const from = block.link && block.link.from < everyFrom ? block.link.from : everyFrom
      return { link: { ...linkNow, from } }
    }
    // Turned off on a block that had it: it stops; a different link typed here is only this block's, and it goes on.
    if (item.linkFromBlock && !linkOverride) return {}
    return block.link ? { link: block.link } : {}
  }

  /** "X on 4 blocks, up to Friday…", for a topic or link put on this block and `count` more, `before` having had it. */
  function spreadText(what: (shown: number) => string, count: number, before: number): string {
    const dates = reach(count + 1)
    const last = dayLabel(dates[dates.length - 1], clockNow())
    const left = dates.length <= count ? ` That’s all that’s left of this block.` : ''
    const dropped = before > count ? (before - count === 1 ? ' The block after that loses it.' : ` The ${before - count} blocks after that lose it.`) : ''
    return `${what(dates.length)} on ${dates.length === 1 ? '1 block' : `${dates.length} blocks`}, up to ${last}.${left}${dropped}`.replace(/^./, (c) => c.toUpperCase())
  }
  const topicText = () => {
    const name = topic.trim()
    return spreadText((shown) => (name ? (numbered && shown > 1 ? `${numberedTopic(name, 0)} to ${numberedTopic(name, shown - 1)}` : name) : 'No topic'), following, run.following)
  }
  /** What "Every block" does to the link, said under it; empty when it has nothing to say. */
  function everyLinkText(): string {
    const name = (link: { label: string; url: string }) => `“${link.label || link.url}”`
    if (linkEvery && repeat !== 'once') return linkNow ? `${name(linkNow)} shows on every block from ${dayLabel(everyFrom, clockNow())} on, with no end. A block with a link of its own keeps it.` : 'Type a link to put on every block.'
    if (!item?.linkFromBlock || !item.link) return ''
    if (!linkNow) return `${name(item.link)} comes off every block.`
    if (linkOverride) return `Only this block gets this link${linkFollowing > 0 ? ` (and ${linkFollowing} more)` : ''}; the others keep ${name(item.link)}.`
    return `${name(item.link)} stops showing on the blocks after ${linkFollowing > 0 ? `the next ${linkFollowing}` : 'this one'}.`
  }
  const linkText = () => spreadText(() => (linkNow ? `The link “${linkNow.label || linkNow.url}”` : 'No link'), linkFollowing, run.link)

  /** What was done to the topic and to the link, each with its own "Repeat for". */
  const topicEdits = (): TopicEdit[] => {
    if (!item) return []
    const edits: TopicEdit[] = []
    if (topicEvery && repeat !== 'once') {
      // The block's topic takes over: this block's own topic, and the blocks it was repeated on, give it up.
      if (item.topic && !item.topicFromBlock) edits.push({ text: '', following: 0, before: run.following, numbered: false })
    } else if (item.topicFromBlock) {
      // Turned off here: what the field says stays on this block and its Repeat for, as its own topic.
      if (topic.trim()) edits.push({ text: topic, following, before: 0, numbered: numbered && following > 0 })
    } else if (topicChanged || following !== run.following || numbered !== run.numbered) edits.push({ text: topic, following, before: run.following, numbered: numbered && following > 0 })
    if (linkEvery && repeat !== 'once') {
      // The block's link takes over: this block's own link, and the blocks it was repeated on, give it up.
      if (item.link && !item.linkFromBlock) edits.push({ link: null, following: 0, before: run.link, numbered: false })
    } else if (item.linkFromBlock) {
      // Turned off here: what the fields say stays on this block and its Repeat for, as its own link.
      if (linkNow) edits.push({ link: linkNow, following: linkFollowing, before: 0, numbered: false })
    } else if (linkChanged || linkFollowing !== run.link) edits.push({ link: linkNow, following: linkFollowing, before: run.link, numbered: false })
    return edits
  }

  /** What the schedule means in words; nothing for plain Weekly, which the picked button already says. */
  function repeatsText(): string {
    if (repeat === 'once') return 'Shows on this date only.'
    if (!whenOk) return 'Pick at least one day.'
    if (!periodOk) return 'The end must be after the start.'
    return schedule ? scheduleText(schedule, daysOff, dayKey(clockNow()), block.end) : ''
  }

  const showDay = item && !item.block.date ? item : null
  const [askedUntil, setAskedUntil] = useState(false)
  /** Starts, Ends and "Or end at a goal": there when set, when the schedule counts from a start, or after Until…. */
  const periodShown = repeat !== 'once' && repeat !== 'dates' && (askedUntil || counted || until !== '' || endGoal !== '')
  const untilButton =
    repeat !== 'once' && repeat !== 'dates' && !periodShown ? (
      <button className="btn btn-small" type="button" onClick={() => setAskedUntil(true)}>
        Until…
      </button>
    ) : null

  // Blocks of this name made separately, now or later, can share this one's note, topic, link and pinned folder.
  const namedShare = blocks.some((b) => b.byName && b.title === block.title && b.id !== draft.id)

  // Options sit at the bottom of the right column, so Time (which grows with custom dates or several times) has the left one to itself.
  const options = (
    <section className="wide-section" data-tour="block-options">
      <h3 className="wide-label">Options</h3>
      <label className="check-row" data-tour="block-lesson">
        <input type="checkbox" checked={block.countsAsLesson === true} onChange={(e) => set({ countsAsLesson: e.target.checked })} />
        Has a tick circle
      </label>
      <label className="check-row">
        <input type="checkbox" checked={block.asBreak === true} onChange={(e) => set({ asBreak: e.target.checked })} />
        Shows as a break inside a longer block
        <Help>Wholly inside a longer block (a meal in a work day), it shows as a band in it with its name and emoji, and its time comes out of that block’s time. Click the band to open it.</Help>
      </label>
      {block.asBreak === true && (
        <label className="check-row check-row-sub">
          <input type="checkbox" checked={block.guide === true} onChange={(e) => set({ guide: e.target.checked })} />
          Just a guide to what goes on then
          <Help>The band only shows what you do at that point of the longer block (a part of a lesson). Its time stays part of the longer block, and it counts no time of its own in Time per block.</Help>
        </label>
      )}
      <label className="check-row">
        <input type="checkbox" checked={block.byName ?? (!draft.id && namedShare)} onChange={(e) => set({ byName: e.target.checked })} />
        Same note, topic, link and folder for every {block.title.trim() || 'block'} block
        <Help>This block’s note, “Every block” topic and link, and pinned folder go to every block with this name, also ones added later. The folder’s files go on all of them as one run, in time order. Times and repeats stay each block’s own. The days of one block already share them.</Help>
      </label>
      {!tagged && (
        <label className="check-row">
          <input type="checkbox" checked={asPreset} onChange={(e) => setAsPreset(e.target.checked)} />
          Also save as a preset
        </label>
      )}
    </section>
  )

  const timesCount = (
    <input className="input" type="number" min={1} max={12} value={times.length} aria-label="Times a day" onChange={(e) => (setFillNote(''), setTimesCount(Math.min(12, Math.max(1, Math.floor(Number(e.target.value)) || 1))))} />
  )
  return (
    <Dialog
      title={draft.id ? 'Edit block' : 'New block'}
      onClose={onClose}
      className="dialog-bands"
      steady
    >
      <form
        className="lesson-edit wide-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!ready) return
          const own = times.find((t) => t.id === THIS_TIME)
          const draftNow = several && own ? { ...result(), start: own.start, end: own.end } : result()
          // Back to one time ends the group; numbering follows the time of day.
          const dayTimes = several ? [...times].sort((a, b) => a.start - b.start) : draft.group ? [{ id: THIS_TIME, part: '', start: draftNow.start, end: draftNow.end }] : undefined
          onSave(draftNow, asPreset, topicEdits(), gapShown ? gap : undefined, { layout, classFiles: classFilesChanged ? classFiles : undefined }, dayTimes, tookMovedTime)
        }}
      >
        <div className="wide-name">
          <div className="wide-name-col">
            <div className="block-fields" data-tour="block-name">
              <label className="lesson-field block-emoji">
                <span className="field-label">Emoji</span>
                <input className="input" value={block.emoji} onChange={(e) => set({ emoji: firstCharacter(e.target.value) })} aria-label="Emoji" />
              </label>
              <label className="lesson-field lesson-field-title">
                <span className="field-label">
                  Name
                  {(draft.id || tagged) && <Help>{tagged ? `${draft.title} is a preset: changing the emoji, name or colour changes the preset and every block named ${draft.title}.` : `Changing the emoji, name or colour changes every block named ${draft.title}.`}</Help>}
                </span>
                <input className="input" value={block.title} onChange={(e) => set({ title: e.target.value })} autoFocus={!draft.id} />
              </label>
            </div>
            <EmojiChooser value={block.emoji} onChange={(emoji) => set({ emoji })} />
          </div>
          <div className="wide-name-col">
            <ColorChooser value={block.color} palette={palette} onChange={(color) => set({ color })} />
          </div>
        </div>
        <div className="wide-body">
          <div className="wide-col">
            {item && showDay && (
              <section className="wide-section" data-tour="block-class">
                <h3 className="wide-label">
                  This block · {dayLabel(item.shownOn, clockNow())}
                  {item.cancelled ? ' (cancelled)' : ''}
                  <Help>{item.cancelled ? 'This block is cancelled and shows crossed out. If another block covers it, it only shows in Edit calendar.' : 'Cancel keeps the block on the calendar, crossed out. To do something else at that time, put another block on top: the cancelled one then hides.'}</Help>
                </h3>
                <div className="class-actions-row">
                  <button className="btn btn-small" type="button" onClick={() => onCancelClass(!item.cancelled)}>
                    {item.cancelled ? 'Bring back' : 'Cancel this block'}
                  </button>
                  <button className="btn btn-small" type="button" onClick={onMoveClass}>
                    Move this block
                  </button>
                  {item.moved && (
                    <button className="btn btn-small" type="button" onClick={onPutBack}>
                      Put back on {dayLabel(item.date, clockNow())}
                    </button>
                  )}
                </div>
                {/* A day dragged to its own time keeps it: the Time below is the block's, for its other days. */}
                {pendingMove && (
                  <div className="moved-day">
                    <p className="moved-day-text">
                      This day only: <strong>{timeBoxValue(pendingMove.start)}–{timeBoxValue(pendingMove.end)}</strong>, {lengthLabel(pendingMove.end - pendingMove.start)}.
                      <br />
                      Every other day (Time below): <strong>{timeBoxValue(block.start)}–{timeBoxValue(block.end)}</strong>, {lengthLabel(block.end - block.start)}.
                    </p>
                    <button className="btn btn-small" type="button" onClick={takeMovedTime}>
                      Use this day’s time for all
                    </button>
                  </div>
                )}
                {gapShown && (
                  <>
                    <hr className="section-divider" />
                    <label className="lesson-field">
                      <span className="field-label">Skip extra weeks after this one</span>
                      <input className="input every-days" type="number" min={0} value={gap} onChange={(e) => setGap(Math.max(0, Math.floor(Number(e.target.value))))} />
                    </label>
                    {gap > 0 && (
                      <p className="helper">
                        {everyWeeks + gap} weeks until the next block, on {dayLabel(addDays(item.date, 7 * (everyWeeks + gap)), clockNow())}. Every block after that moves along.
                      </p>
                    )}
                  </>
                )}
              </section>
            )}
            <section className="wide-section">
              <h3 className="wide-label">{pendingMove ? 'Time · every other day' : 'Time'}</h3>
              <div className="lesson-field" data-tour="block-repeat">
                <span className="field-label">
                  Repeats{repeatsText() && <Help>{repeatsText()}</Help>}
                </span>
                {/* Buttons, not a list: how a block repeats matters, so every choice stays in sight. */}
                <div className="segmented repeat-choices" role="group" aria-label="Repeats">
                  {(
                    [
                      ['Every day', ALL_DAYS, allDays],
                      ['Mon–Fri', WORK_DAYS, workDays]
                    ] as const
                  ).map(([label, days, active]) => (
                    <button
                      key={label}
                      type="button"
                      className={active ? 'active' : ''}
                      aria-pressed={active}
                      onClick={() => {
                        takeMovedTime()
                        setRepeat('weekly')
                        setWeekdays([...days])
                      }}
                    >
                      {label}
                    </button>
                  ))}
                  {REPEATS.map(({ value, label }) => {
                    const active = repeat === value && !(value === 'weekly' && (allDays || workDays))
                    return (
                      <button
                        key={value}
                        type="button"
                        className={active ? 'active' : ''}
                        aria-pressed={active}
                        onClick={() => {
                          // Every day and Mon–Fri are Weekly with those days ticked: Weekly from there goes back to the block's own day.
                          takeMovedTime()
                          if (value === 'weekly' && (allDays || workDays)) setWeekdays([pendingMove ? movedDay : ownDay])
                          setRepeat(value)
                        }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
              {repeat === 'weekly' && <WeekdayPicker picked={weekdays} onChange={setWeekdays} />}
              {repeat === 'dates' && <DatesPicker picked={pickedDates} onChange={setPickedDates} />}
              {repeat === 'once' && (
                <label className="lesson-field">
                  <span className="field-label">Date</span>
                  <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
              )}
              {/* One grid for one time or several: Times a day keeps its narrow last column, and with several times the
                  first three columns say Name, From and How long, with the first time on the same row. */}
              <div className={`time-grid${repeat === 'once' ? ' no-count' : ''}`} data-tour="block-time">
                {!several && (
                  <>
                    <label className="lesson-field">
                      <span className="field-label">From</span>
                      <TimeInput value={timeBoxValue(block.start)} onChange={(v) => set({ start: parseTime(v) ?? block.start })} />
                    </label>
                    <label className="lesson-field">
                      <span className="field-label">To</span>
                      <TimeInput value={timeBoxValue(block.end)} onChange={(v) => set({ end: parseTime(v) || DAY_MINUTES })} />
                    </label>
                    <label className="lesson-field">
                      <span className="field-label">How long</span>
                      <LengthInput value={block.end - block.start} max={DAY_MINUTES - block.start} onChange={(minutes) => set({ end: block.start + minutes })} />
                    </label>
                  </>
                )}
                {several && (
                  <>
                    <span className="field-label">Name</span>
                    <span className="field-label">From</span>
                    <span className="field-label">How long</span>
                    <span className="field-label">Times a day</span>
                  </>
                )}
                {repeat !== 'once' && !several && (
                  <label className="lesson-field times-a-day">
                    <span className="field-label">Times a day</span>
                    {timesCount}
                  </label>
                )}
                {several &&
                  times.map((time, i) => (
                    <Fragment key={time.id ?? `new-${i}`}>
                      <span className="day-time-name-box">
                        <input className="input day-time-name" value={time.part} onChange={(e) => changeTime(i, { part: e.target.value })} placeholder={`${block.title.trim() || 'Block'} ${i + 1}`} aria-label={`Name of time ${i + 1}`} />
                        {time.id === THIS_TIME ? (
                          <span className="day-time-this" title="The block you opened">
                            this one
                          </span>
                        ) : (
                          <button className="icon-btn icon-btn-small day-time-off" type="button" title="Take this time off" aria-label={`Take time ${i + 1} off`} onClick={() => setTimes(times.filter((_, j) => j !== i))}>
                            ×
                          </button>
                        )}
                      </span>
                      <TimeInput
                        value={timeBoxValue(time.start)}
                        aria-label={`Time ${i + 1} starts`}
                        onChange={(v) => {
                          const start = parseTime(v)
                          if (start !== null) changeTime(i, { start, end: Math.min(start + (time.end - time.start), DAY_MINUTES) })
                        }}
                      />
                      <LengthInput value={time.end - time.start} max={DAY_MINUTES - time.start} onChange={(minutes) => changeTime(i, { end: time.start + minutes })} label={`How long time ${i + 1} takes`} />
                      {i === 0 ? <span className="times-a-day">{timesCount}</span> : <span aria-hidden="true" />}
                    </Fragment>
                  ))}
              </div>
              {periodShown && (
                <div className="wide-four">
                  {repeat === 'weeks' && (
                    <label className="lesson-field">
                      <span className="field-label">Every how many weeks</span>
                      <input className="input every-days" type="number" min={1} value={everyWeeks} onChange={(e) => setEveryWeeks(Math.floor(Number(e.target.value)))} />
                    </label>
                  )}
                  {repeat === 'every' && (
                    <label className="lesson-field">
                      <span className="field-label">Every how many days</span>
                      <input className="input every-days" type="number" min={1} value={everyDays} onChange={(e) => setEveryDays(Math.floor(Number(e.target.value)))} />
                    </label>
                  )}
                  <label className="lesson-field">
                    <span className="field-label">{counted ? 'Starts' : 'Starts (optional)'}</span>
                    <input className="input" type="date" value={counted ? startDate : from} onChange={(e) => setFrom(e.target.value)} />
                  </label>
                  <label className="lesson-field">
                    <span className="field-label">Ends (optional)</span>
                    <input className="input" type="date" value={until} disabled={endGoal !== ''} onChange={(e) => setUntil(e.target.value)} />
                  </label>
                  {goalChoices.length > 0 && (
                    <label className="lesson-field">
                      <span className="field-label">Or end at a key date</span>
                      <select
                        className="input"
                        value={endGoal}
                        onChange={(e) => {
                          setEndGoal(e.target.value)
                          const goal = goals.find((g) => g.id === e.target.value)
                          if (goal) setUntil(goal.date)
                        }}
                      >
                        <option value="">No key date</option>
                        {goalChoices.map((goal) => (
                          <option key={goal.id} value={goal.id}>
                            {goal.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}
              {!several && (
                <div className="day-times" data-tour="block-breaks">
                  {(breaks.length > 0 || insideNow.length > 0) && <span className="section-label">Breaks</span>}
                  {breaks.map((b, i) => (
                    <div key={i} className="day-time">
                      <input className="input day-time-name" value={b.title} onChange={(e) => changeBreak(i, { title: e.target.value })} placeholder="Such as Lunch" aria-label={`Name of break ${i + 1}`} />
                      <TimeInput
                        value={timeBoxValue(block.start + b.start)}
                        aria-label={`Break ${i + 1} starts`}
                        onChange={(v) => {
                          const at = parseTime(v)
                          if (at !== null) changeBreak(i, { start: at - block.start })
                        }}
                      />
                      <LengthInput value={b.minutes} max={Math.max(1, blockLength - b.start)} onChange={(minutes) => changeBreak(i, { minutes })} label={`How long break ${i + 1} is`} />
                      <button className="icon-btn icon-btn-small" type="button" title="Take this break off" aria-label={`Take break ${i + 1} off`} onClick={() => setBreaks(breaks.filter((_, j) => j !== i))}>
                        ×
                      </button>
                    </div>
                  ))}
                  {insideNow.map((b) => (
                    <div key={b.key} className="break-inside" title="A block of its own that shows as a break inside this one. Open it from the calendar to change it.">
                      {b.emoji && <span aria-hidden="true">{b.emoji}</span>}
                      <strong>{b.name}</strong>
                      <span className="break-inside-time">
                        {timeLabel(b.start)}–{timeLabel(b.end)} · {lengthLabel(b.end - b.start)}
                      </span>
                      <span className="break-inside-note">{b.guide ? 'its own block, a guide: its time stays in this one' : 'its own block, shown as a break'}</span>
                    </div>
                  ))}
                  {pausedMinutes > 0 && breaksOk && (
                    <p className="helper">
                      Without breaks: <strong>{lengthLabel(Math.max(0, blockLength - pausedMinutes))}</strong> of {lengthLabel(blockLength)}
                    </p>
                  )}
                  <div className="wide-row">
                    <button className="btn btn-small" type="button" onClick={addBreak} disabled={blockLength < 10}>
                      Add a break
                    </button>
                    {breaks.length > 0 && <Help>Breaks move and resize with the block, and show as darker or lighter bands inside it.</Help>}
                    {untilButton}
                  </div>
                  {!breaksOk && <p className="helper error">{'Each break must be inside the block, from ' + timeLabel(block.start) + ' to ' + timeLabel(block.end) + '.'}</p>}
                </div>
              )}
              {several && (
                <div className="day-times" data-tour="block-times">
                  <div className="day-time-fill">
                    <span>
                      Spread them evenly:
                      <Help>
                        One block for each time, all on the same days. Leave a name empty for a numbered one{block.title.trim() ? ` (${block.title.trim()} 1, ${block.title.trim()} 2…)` : ''}. The time between them is from one ending to the next starting.
                      </Help>
                    </span>
                    <LengthInput
                      value={fillEvery}
                      choices={GAPS}
                      onChange={(every) => {
                        setFillEvery(every)
                        spreadTimes(every, fillLength)
                      }}
                      label="Time between them"
                    />
                    <span>between them, each</span>
                    <LengthInput
                      value={fillLength}
                      onChange={(minutes) => {
                        setFillLength(minutes)
                        spreadTimes(fillEvery, minutes)
                      }}
                      label="How long each takes"
                    />
                    <span>long,</span>
                    <select
                      className="input day-time-side"
                      value={spreadSide}
                      aria-label="Where the other times go"
                      onChange={(e) => {
                        const side = e.target.value as 'after' | 'before'
                        setSpreadSide(side)
                        spreadTimes(fillEvery, fillLength, times, '', side)
                      }}
                    >
                      <option value="after">after this one</option>
                      <option value="before">before this one</option>
                    </select>
                  </div>
                  {(fillNote || !timesOk) && (
                    <p className={`helper${timesOk ? '' : ' error'}`}>
                      {fillNote.trim()}
                      {timesOk ? '' : ' Each time must end after it starts, before midnight.'}
                    </p>
                  )}
                </div>
              )}
              {several && <div className="wide-row">{untilButton}</div>}
              {block.end <= block.start && <p className="helper error">The block must end after it starts.</p>}
            </section>
          </div>
          <div className="wide-col">
            <section className="wide-section">
              <h3 className="wide-label">Details</h3>
              <label className="lesson-field" data-tour="block-details">
                <span className="field-label">Note</span>
                <textarea className="input block-note" rows={2} value={block.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Such as the room or the teacher" />
              </label>
              {showDay && (
                <div className="wide-two">
                  <label className="lesson-field">
                    <span className="field-label">{topicEvery && repeat !== 'once' ? (byWeekday ? 'Topic on other days' : 'Topic of every block') : 'Topic of this block'}</span>
                    <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Such as Mini test" />
                  </label>
                  <label className="lesson-field">
                    <span className="field-label">Repeat for</span>
                    <span className="inline-count">
                      <input className="input every-days" type="number" min={0} value={topicEvery && repeat !== 'once' ? '' : following} disabled={topicEvery && repeat !== 'once'} onChange={(e) => setFollowing(Math.max(0, Math.floor(Number(e.target.value))))} aria-label="How many more blocks get this topic" />
                      more {following === 1 ? 'block' : 'blocks'}
                    </span>
                  </label>
                </div>
              )}
              {showDay && repeat !== 'once' && (
                <label className="check-row">
                  <input type="checkbox" checked={topicEvery} onChange={(e) => setTopicEvery(e.target.checked)} />
                  Every block from now on
                  {everyTopicText() && <Help>{everyTopicText()}</Help>}
                </label>
              )}
              {showDay && repeat !== 'once' && topicEvery && (
                <label className="check-row check-row-sub">
                  <input type="checkbox" checked={byWeekday} onChange={(e) => setByWeekday(e.target.checked)} />
                  Different on some weekdays
                  <Help>Type a topic for the weekdays that differ (Pencil art on Monday, Wednesday and Friday, say). The days left empty show the topic above.</Help>
                </label>
              )}
              {showDay && repeat !== 'once' && topicEvery && byWeekday && (
                <div className="topic-days">
                  {topicWeekdays.map((d) => (
                    <label key={d} className="topic-day">
                      <span className="field-label">{WEEKDAYS[d]}</span>
                      <input className="input" value={topicDays[d] ?? ''} onChange={(e) => setTopicDays((all) => ({ ...all, [d]: e.target.value }))} placeholder={topic.trim() || 'No topic'} aria-label={`Topic on ${WEEKDAYS[d]}`} />
                    </label>
                  ))}
                </div>
              )}
              {showDay && !(topicEvery && repeat !== 'once') && (following > 0 || run.following > 0) && (
                <label className="check-row">
                  <input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} />
                  Number them
                  <Help>{topicText()}</Help>
                </label>
              )}
            </section>
            {(showDay || repeat !== 'once') && (
              <section className="wide-section">
                <h3 className="wide-label">Links and files</h3>
                {showDay && (
                  <>
                    <span className="section-label">
                      Web link
                      {!linkProblem && (everyLinkText() || (!linkEvery && (linkFollowing > 0 || run.link > 0))) && (
                        <Help>
                          {everyLinkText()}
                          {!linkEvery && (linkFollowing > 0 || run.link > 0) ? ` ${linkText()}` : ''}
                        </Help>
                      )}
                    </span>
                    <div className="wide-two" data-tour="block-link">
                      <label className="lesson-field">
                        <span className="field-label">What it says</span>
                        <input className="input" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Such as Join Zoom" />
                      </label>
                      <label className="lesson-field">
                        <span className="field-label">Your link</span>
                        <input className="input" inputMode="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" spellCheck={false} />
                      </label>
                      <label className="lesson-field">
                        <span className="field-label">Repeat for</span>
                        <span className="inline-count">
                          <input className="input every-days" type="number" min={0} value={linkEvery && repeat !== 'once' ? '' : linkFollowing} disabled={linkEvery && repeat !== 'once'} onChange={(e) => setLinkFollowing(Math.max(0, Math.floor(Number(e.target.value))))} aria-label="How many more blocks get this link" />
                          more
                        </span>
                      </label>
                    </div>
                    {repeat !== 'once' && (
                      <label className="check-row">
                        <input type="checkbox" checked={linkEvery} onChange={(e) => setLinkEvery(e.target.checked)} />
                        Every block from now on
                      </label>
                    )}
                    {linkProblem && <p className="helper error">{linkProblem}</p>}
                  </>
                )}
                {repeat !== 'once' && (
                  <>
                    {showDay && <hr className="section-divider" />}
                    <span className="section-label" data-tour="block-folder">
                      Pinned folder
                      {hasFolders && (
                        <Help>
                          {!block.folder || !Array.isArray(folderList)
                            ? 'Its files go on the blocks one by one, in name order, as their topics.'
                            : `${folderList.length === 1 ? 'Its 1 file goes' : `Its ${folderList.length} files go`} on the blocks, ${(block.perClass ?? 1) === 1 ? 'one' : block.perClass} per block${layout ? ', as set in Files… once you Save' : ''}. Starts on picks the first block; Files… picks which files and their order. Files added later join at the end.`}
                        </Help>
                      )}
                    </span>
                  </>
                )}
                {repeat !== 'once' && (
                  <div className="block-folder">
                    <span className="block-folder-name">{block.folder ? `📁 ${shownPath(mainFolders, block.folder)}` : 'No folder pinned'}</span>
                    {block.folder && (
                      <button className="btn btn-small" type="button" onClick={() => void arrange(block.folder!, false)} disabled={!Array.isArray(folderList)}>
                        Files…
                      </button>
                    )}
                    <button className="btn btn-small" type="button" onClick={() => void pinFolder()} disabled={!hasFolders}>
                      {block.folder ? 'Change…' : 'Pin a folder…'}
                    </button>
                    {block.folder && (
                      <button
                        className="btn btn-small btn-ghost"
                        type="button"
                        onClick={() => {
                          set({ folder: undefined, folderStart: undefined, perClass: undefined, leftOut: undefined })
                          setLayout(undefined)
                          setClassFiles(item?.files ?? [])
                        }}
                      >
                        Unpin
                      </button>
                    )}
                  </div>
                )}
                {(() => {
                  const plan = folderPlan()
                  if (!plan) return null
                  const { shown, classes } = plan
                  return (
                    <div className="block-fields">
                      <label className="lesson-field lesson-field-title">
                        <span className="field-label">Starts on</span>
                        <select className="input" value={shown.start} onChange={(e) => changePlan(shown, { start: e.target.value })}>
                          {classes.map((c) => (
                            <option key={`${c.blockId}:${c.date}`} value={c.date}>
                              {dayLabel(c.date, clockNow())}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="lesson-field">
                        <span className="field-label">Files per block</span>
                        <input
                          className="input every-days"
                          type="number"
                          min={1}
                          value={shown.perClass}
                          onChange={(e) => changePlan(shown, { perClass: Math.max(1, Math.floor(Number(e.target.value)) || 1) })}
                        />
                      </label>
                    </div>
                  )
                })()}
                {repeat !== 'once' && (folderNote || !hasFolders || folderList === 'missing') && (
                  <p className={`helper${hasFolders || folderNote ? ' error' : ''}`}>{folderNote ?? (!hasFolders ? 'Pick a main folder first to pin one of its folders here.' : 'This folder can’t be found. It may have been moved or renamed.')}</p>
                )}
                {item && showDay && (
                  <>
                    {block.folder && Array.isArray(folderList) && (
                      <div className="lesson-field" data-tour="block-class-files">
                        <span className="field-label">Files of this block</span>
                        {classFiles.map((file) => (
                          <div key={file} className="block-folder">
                            <span className="block-folder-name" title={file}>
                              📄 {fileName(file)}
                            </span>
                            <button
                              className="icon-btn icon-btn-small"
                              type="button"
                              title="Take it off this block"
                              aria-label={`Take ${fileName(file)} off this block`}
                              onClick={() => {
                                setClassFiles(classFiles.filter((f) => f !== file))
                                // Taken off by hand, it doesn't come back by itself.
                                set({ leftOut: [...new Set([...(block.leftOut ?? []), file])] })
                              }}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                        <select
                          className="input"
                          value=""
                          onChange={(e) => {
                            const file = e.target.value
                            if (!file) return
                            setClassFiles([...classFiles, file])
                            set({ leftOut: (block.leftOut ?? []).filter((f) => f !== file) })
                          }}
                          aria-label="Add a file from the folder"
                        >
                          <option value="">Add from the folder…</option>
                          {/* Files already on the block stay in their place, ticked, so the list has no silent gaps. */}
                          {folderList.map((f) => (
                            <option key={f} value={f} disabled={classFiles.includes(f)}>
                              {classFiles.includes(f) ? `✓ ${fileName(f)} (on this block)` : fileName(f)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </section>
            )}
            {options}
          </div>
        </div>
        <div className="dialog-actions" data-tour="block-save">
          {draft.id && (
            <button className="btn dialog-action-left" type="button" onClick={onDelete}>
              Delete
            </button>
          )}
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!ready}>
            Save
          </button>
        </div>
      </form>
      <Tour id="blockEdit" inDialog />
      {arranging && (
        <FolderFilesDialog
          folder={shownPath(mainFolders, arranging.folder)}
          initial={arranging.initial}
          classes={arranging.classes}
          onClose={() => setArranging(null)}
          onSave={(next) => {
            set({ folder: arranging.folder, folderStart: next.start, perClass: next.perClass, leftOut: next.leftOut })
            setLayout(next)
            setArranging(null)
          }}
        />
      )}
    </Dialog>
  )
}
