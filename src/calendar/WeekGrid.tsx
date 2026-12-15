import { useOpenOnDouble } from './useOpenOnDouble'
import { WEEK_SHIFT_CHOICES, type FocusHides, type WeekShiftHides } from '../../shared/focus'
import { ShiftHideMenu, useShiftHideMenu } from './ShiftHideMenu'
import { useEffect, useRef, useState } from 'react'
import { pressed } from '../app/shortcuts'
import { dialogOpen, isTyping, useWindowKeys } from '../app/keys'
import { clamp, countsAsLesson, showsAsBreak, shownTitle, DAY_MINUTES, DRAG_STEP, DEFAULT_BLOCK_COLOR, coveredCancelled, layoutDay, sidesAfterDrop, SNAP_MINUTES, timeLabel, cutsTime } from '../../shared/blocks'
import { blockShades, blockVars, goalColor } from '../../shared/colors'
import { classesFrom, classesInWeek, linkRun, topicRun, breakBlocks, hasPassed, insideKeys, isoAt, lateText, lateTimes, passedShare, sameSeries, type CalendarClass } from '../../shared/classes'
import { daysLeftText, goalsInWeek, goalsToShow, goalTimeText } from '../../shared/goals'
import { dayKey, dayLabel, nextProgress } from '../../shared/lessons'
import type { BlockPreset, Goal, Settings, TimeBlock } from '../../shared/types'
import { addWeeks, hourLabel, hourMarks, weekDays, weekdayAt, weekLabel, weekPlace, weekTitle, type TimeRange } from '../../shared/week'
import { BackIcon, FileIcon, ForwardIcon, PencilIcon, TrashIcon, UndoIcon } from '../components/icons'
import { fileName, useGoalFile } from './files'
import { Toast, UndoToast, UNDO_TOAST_MS, useToast } from '../components/Toast'
import { OnPage } from '../components/OnPage'
import { BlockDialog, WEEKDAYS } from './BlockDialog'
import { blockName, deleteManyText, deleteText, fromPreset } from './blockText'
import { calendarEdits, type Editing } from './calendarEdits'
import { ClassDetails } from './ClassDetails'
import { ConfirmDelete } from './ConfirmDelete'
import type { InsideBlock } from './BreakBands'
import { DeleteBlocksDialog, type DeleteChoice } from './DeleteBlocksDialog'
import { TimeDialog } from './TimeDialog'
import { canDropWeekday, changeStart } from '../../shared/series'
import { DaysOffDialog } from './DaysOffDialog'
import { GoalsDialog } from './GoalsDialog'
import { MoveClassDialog } from './MoveClassDialog'
import { PaletteDialog } from './PaletteDialog'
import { PlanDialog } from './PlanDialog'
import { PresetBar } from './PresetBar'
import { BulkPresetDialog } from './BulkPresetDialog'
import { PresetDialog } from './PresetDialog'
import { ImportPresetsDialog, StarterDialog } from './StarterDialog'
import { useBlocks } from './useBlocks'
import { shifted, useWeekDrag, type Drag, type Span } from './useWeekDrag'
import { PassedNet } from './PassedNet'
import { WeekBlock } from './WeekBlock'
import { tickStamp, useNow, useTestClock } from '../app/dayClock'
import { clockNow } from '../../shared/clock'
import { TestClock } from './TestClock'
import { Tour } from '../tour/Tour'
import { BlockBody, NOW_MOVED } from './BlockBody'

const ALL_HOURS = hourMarks(0, 24)
const NEW_BLOCK_MINUTES = 60

/** What dragging or resizing a class of a repeating block changes. A right-click goes to the next one. */
const MOVE_MODES = [
  { mode: 'class', name: 'Only this block', text: 'Only the block you drag moves. Its other days stay where they are.' },
  { mode: 'weekday', name: 'This day from now on', text: 'This weekday moves for this whole week and every week after. Other weekdays and past weeks stay.' },
  { mode: 'all', name: 'All days from now on', text: 'Every day of the block gets this time, for this whole week and every week after. Past weeks stay.' }
] as const

/** How many weeks from this week to the week a date like 2026-11-04 is in. */
function weeksUntil(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const from = weekDays(clockNow())[0]
  const to = weekDays(new Date(y, m - 1, d))[0]
  return Math.round((Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) / (7 * 86_400_000))
}

/** Minutes either side of the now time where its pill would cover an hour label, so that label steps aside. */
const NOW_LABEL_ROOM = 15

/** One week, starting with the one that has today in it, one row per hour of `range`. Empty time is free time. */
export function WeekGrid({
  hides,
  shiftHides,
  onShiftHidesChange,
  range,
  onRangeChange,
  beginsOn,
  onBeginsOnChange,
  daysOff,
  onDaysOffChange,
  hideDaysOff,
  onHideDaysOffChange,
  palette,
  onPaletteChange,
  onPlanImported,
  onShowZen,
  onShowYear,
  onShowMonth,
  openOn = null,
  latitude
}: {
  /** Parts hidden by Shift (shared/focus.ts). */
  hides: FocusHides
  /** What the second Shift hides here, picked by right-clicking the week's head outside Edit calendar. */
  shiftHides: WeekShiftHides
  onShiftHidesChange: (hides: WeekShiftHides) => void
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  beginsOn: string | null
  onBeginsOnChange: (date: string | null) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
  /** The days off are left out of the week. */
  hideDaysOff: boolean
  onHideDaysOffChange: (hide: boolean) => void
  palette: string
  onPaletteChange: (palette: string) => void
  onPlanImported: (settings: Settings) => void
  onShowZen: () => void
  onShowYear: () => void
  onShowMonth: () => void
  /** The week to open on (a day clicked in the Year view); null for this week. */
  openOn?: string | null
  /** For the Test date's sunrise and sunset (dev only). */
  latitude: number
}) {
  const { data, change, classes, changeClasses, goals, changeGoals, failed, undo, redo } = useBlocks(daysOff)
  // Ctrl+Z and Ctrl+Y (the Undo and Redo keys from Settings) take back and redo calendar changes, unless typing or in a dialog.
  useWindowKeys((e) => {
    if (isTyping(e) || dialogOpen()) return
    const back = pressed(e, 'undo')
    if (!back && !pressed(e, 'redo')) return
    e.preventDefault()
    if (back ? undo() : redo()) setSelected([])
  })
  // Every change to the calendar, on the calendar as it is now.
  const edits = data ? calendarEdits({ data, change, classes, changeClasses, goals, changeGoals }, daysOff) : null
  const [picked, setPicked] = useState<BlockPreset | null>(null)
  /** Right-click on the week's head: what the second Shift hides. */
  const hideMenu = useShiftHideMenu()
  const [weeksFromNow, setWeeksFromNow] = useState(() => (openOn ? weeksUntil(openOn) : 0))
  const [editing, setEditing] = useState<Editing | null>(null)
  const [moving, setMoving] = useState<CalendarClass | null>(null)
  const [settingDaysOff, setSettingDaysOff] = useState(false)
  const [choosingPalette, setChoosingPalette] = useState(false)
  const [settingGoals, setSettingGoals] = useState(false)
  const goalFile = useGoalFile()
  /** A goal with a file opens it; any other opens the goals. While editing, every goal opens the goals. */
  const openGoal = (goal: Goal) => (goal.file && !editMode ? goalFile.open(goal) : setSettingGoals(true))
  const [movingPlan, setMovingPlan] = useState(false)
  /** The time per block is open. */
  const [showingTime, setShowingTime] = useState(false)
  /** The "I'm a…" starter sets are open. */
  const [choosingStarter, setChoosingStarter] = useState(false)
  /** Presets read from a file, waiting for Replace or Add. */
  const [importingPresets, setImportingPresets] = useState<BlockPreset[] | null>(null)
  const [presetNote, setPresetNote] = useToast<{ text: string; error?: boolean }>()
  /** What a circle choice, a Did change or a Bring back just did, with Undo. */
  const [undoNote, setUndoNote] = useToast<string>(null, UNDO_TOAST_MS)
  const askedStarter = useRef(false)
  /** Off, the calendar is only to look at: everything that changes it is hidden. */
  const [editMode, setEditMode] = useState(false)
  /** The class open to read. */
  const [details, setDetails] = useState<CalendarClass | null>(null)
  const opener = useOpenOnDouble(setDetails)
  const [moveMode, setMoveMode] = useState(0)
  const { mode } = MOVE_MODES[moveMode]
  const [clearing, setClearing] = useState(false)
  const [deleting, setDeleting] = useState<CalendarClass | null>(null)
  const [deletingMany, setDeletingMany] = useState<CalendarClass[] | null>(null)
  /** The keys of the classes that were clicked or dragged over. */
  const [selected, setSelected] = useState<string[]>([])
  // The selected classes on screen, for the keyboard.
  const selectedItems = useRef<CalendarClass[]>([])
  /** The blocks on screen, for Alt-dragging every time of a block together. */
  const shownNow = useRef<CalendarClass[]>([])
  /** Every class of the week on screen, blocks shown as a break included. */
  const weekNow = useRef<CalendarClass[]>([])
  /** One time of a block that happens several times a day, being deleted: only it, or all its times that day. */
  const [deletingTimes, setDeletingTimes] = useState<{ item: CalendarClass; mates: CalendarClass[] } | null>(null)
  /** An Alt-drag happened: letting go of Alt then mustn't open the window's menu bar. */
  const altDragged = useRef(false)
  useEffect(() => {
    const keepMenuHidden = (e: KeyboardEvent) => {
      if (e.key !== 'Alt' || !altDragged.current) return
      e.preventDefault()
      altDragged.current = false
    }
    window.addEventListener('keyup', keepMenuHidden)
    return () => window.removeEventListener('keyup', keepMenuHidden)
  }, [])
  /** The presets waiting for "Delete": one from its ×, or several picked with Select. */
  const [deletingPresets, setDeletingPresets] = useState<BlockPreset[] | null>(null)
  /** The preset in its dialog: null for a new one. */
  const [editingPreset, setEditingPreset] = useState<BlockPreset | null | undefined>(undefined)
  /** The presets picked with Select, getting the same settings. */
  const [changingPresets, setChangingPresets] = useState<BlockPreset[] | null>(null)
  const now = useNow()
  const week = useRef<HTMLDivElement>(null)
  // A drag that started on a preset ends in a click on it, which must not pick it.
  const skipClick = useRef(false)
  // Esc puts the picked preset down instead of leaving the screen.
  useWindowKeys(
    (e) => {
      if (e.key !== 'Escape' || dialogOpen()) return
      e.stopPropagation()
      setPicked(null)
    },
    { capture: true, enabled: picked !== null }
  )

  // Del deletes the selected block, Esc only lets go of it.
  useWindowKeys(
    (e) => {
      const items = selectedItems.current
      if (!items.length || isTyping(e) || dialogOpen()) return
      if (e.key === 'Delete') askDelete(items)
      // Up and Down nudge the selected blocks by 5 minutes (15 with Shift), as the right-click mode says.
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault()
        nudge(items, (e.key === 'ArrowUp' ? -1 : 1) * (e.shiftKey ? 15 : DRAG_STEP))
      }
      if (e.key === 'Escape') {
        e.stopPropagation()
        setSelected([])
      }
    },
    { capture: true }
  )

  /** Moves the selected blocks by `minutes`, keeping them selected. */
  function nudge(items: CalendarClass[], minutes: number) {
    const moving = items.filter((c) => !c.cancelled)
    if (!edits || moving.length === 0) return
    if (moving.some((c) => c.start + minutes < 0 || c.end + minutes > DAY_MINUTES)) return
    const keys = edits.move(mode, moving.map((item) => ({ item, to: { date: weekDates[item.weekday], start: item.start + minutes, end: item.end + minutes } })), moveStart)
    if (!keys) return setPresetNote({ text: 'That move would have lost the block, so nothing was changed. Details were saved for fixing it.', error: true })
    setSelected(items.map((c) => keys.get(c.key) ?? c.key))
  }

  function askDelete(items: CalendarClass[]) {
    // One time of a block that happens several times a day (Meal 2): first asks whether all its times go.
    const one = items.length === 1 ? items[0] : null
    const mates = one?.block.group ? weekNow.current.filter((c) => c.block.group === one.block.group && c.shownOn === one.shownOn) : []
    if (one && mates.length > 1) return setDeletingTimes({ item: one, mates })
    if (items.length === 1) setDeleting(items[0])
    else setDeletingMany(items)
  }

  function toggleEditMode() {
    setEditMode(!editMode)
    setSelected([])
    setPicked(null)
  }

  function goToWeek(weeks: number) {
    setWeeksFromNow(weeks)
    setSelected([])
  }

  const days = weekDays(addWeeks(now, weeksFromNow))
  const weekDates = days.map(dayKey)
  const today = dayKey(now)
  const hours = hourMarks(range.start, range.end)
  const first = range.start * 60
  const last = range.end * 60
  const { testMinute } = useTestClock()
  const minuteNow = testMinute ?? now.getHours() * 60 + now.getMinutes()
  // In the grid a "weekday" is the day's place in the week as shown (0 is the first day, Sunday when weeks start on
  // Sunday); stored weekdays (blocks, days off) count from Monday and go through weekPlace and weekdayAt.
  const isOff = (place: number) => daysOff.includes(weekdayAt(place))
  /** The days shown as columns, left to right: all seven, or without the days off (never none). */
  const columnDays = hideDaysOff && daysOff.length < 7 ? WEEKDAYS.map((_, d) => d).filter((d) => !isOff(d)) : WEEKDAYS.map((_, d) => d)
  const columnOf = (weekday: number) => Math.max(0, columnDays.indexOf(weekday))
  const todayShown = weekDates.includes(today) && columnDays.includes(weekDates.indexOf(today))
  /** How many shown columns are wholly in the past. */
  const pastDays = columnDays.filter((d) => weekDates[d] < today).length
  /** How many days of this week are before the calendar starts: those stay blank. */
  const blankDays = beginsOn ? weekDates.filter((date) => date < beginsOn).length : 0
  const blankColumns = columnDays.filter((d) => d < blankDays).length
  const nowShown = todayShown && minuteNow >= first && minuteNow <= last
  // Blocks look again where the now line crosses them, as it moves.
  useEffect(() => {
    window.dispatchEvent(new Event(NOW_MOVED))
  }, [minuteNow])


  const { drag, press, pointAt } = useWeekDrag({
    week,
    first,
    last,
    blankDays,
    columnDays,
    onSelect: setSelected,
    onEnd: endDrag,
    // What a drag snaps to: the starts and ends of the other blocks that day.
    edgesOn: (weekday, except) => weekNow.current.filter((c) => c.weekday === weekday && !c.cancelled && !except.includes(c.key)).flatMap((c) => [c.start, c.end])
  })

  function endDrag(drag: Drag) {
    if (drag.kind === 'preset') dropPreset(drag)
    else if (drag.kind === 'select') {
      if (drag.moved) return
      if (!drag.item) return place(drag)
      // Shift+click selects every block from the last one clicked up to this one, in time order; Ctrl+click adds this
      // one to the selection or takes it off.
      const key = drag.item.key
      if (drag.range) return setSelected(rangeTo(key))
      anchorKey.current = key
      setSelected((before) => (before.includes(key) ? before.filter((k) => k !== key) : [...before, key]))
    } else if (!drag.moved) {
      // A plain click picks only this block.
      anchorKey.current = drag.item!.key
      setSelected([drag.item!.key])
    } else finishMove(drag)
  }
  /** The block a Shift+click range starts from: the last one clicked. */
  const anchorKey = useRef<string | null>(null)
  /** The keys of the blocks shown from the last one clicked to `key`, both included, in time order (day, then time). */
  function rangeTo(key: string): string[] {
    const order = [...shownNow.current].sort((a, b) => a.shownOn.localeCompare(b.shownOn) || a.start - b.start || a.end - b.end)
    const to = order.findIndex((c) => c.key === key)
    const from = order.findIndex((c) => c.key === anchorKey.current)
    if (from < 0 || to < 0) {
      anchorKey.current = key
      return [key]
    }
    return order.slice(Math.min(from, to), Math.max(from, to) + 1).map((c) => c.key)
  }
  /** The sides a sideways drag would give, left to right, as last drawn. */
  const sideDropRef = useRef<CalendarClass[] | null>(null)
  /** The last side drop worked out: for which block over which side, and the order it gives. */
  const sideTried = useRef<{ key: string; order: string[] | null } | null>(null)

  function pressColumn(e: React.PointerEvent, weekday: number) {
    const minute = clamp(Math.floor(pointAt(e).minute / SNAP_MINUTES) * SNAP_MINUTES, first, last - SNAP_MINUTES)
    // With Ctrl held, the box adds to what is selected.
    press(e, { kind: 'select', anchor: 0, span: { weekday, start: minute, end: minute + SNAP_MINUTES }, keep: e.ctrlKey || e.metaKey ? selected : undefined })
  }

  function pressBlock(e: React.PointerEvent, item: CalendarClass, kind: Drag['kind']) {
    // Ctrl or Shift on a block selects, never moves: a click adds it (Ctrl) or the range up to it (Shift), a drag draws
    // a box that adds the blocks it touches.
    if (kind === 'move' && (e.ctrlKey || e.metaKey || e.shiftKey)) {
      const span = { weekday: item.weekday, start: item.start, end: item.end }
      return press(e, { kind: 'select', item, anchor: 0, span, keep: selected, range: e.shiftKey && !(e.ctrlKey || e.metaKey) })
    }
    // A cancelled class stays where it is, so it doesn't move with the others.
    const picked = selected.length > 1 && selected.includes(item.key) ? selectedItems.current.filter((c) => !c.cancelled) : [item]
    // Alt on a block that happens several times a day takes every time of it on that day along, by the same amount.
    if (e.altKey) altDragged.current = true
    const times = e.altKey && kind === 'move' ? shownNow.current.filter((c) => !c.cancelled && c.shownOn === item.shownOn && (c.key === item.key || (item.block.group !== undefined && c.block.group === item.block.group))) : []
    const group = kind !== 'move' ? undefined : times.length > 1 ? [...picked, ...times.filter((c) => !picked.some((p) => p.key === c.key))] : picked
    press(e, { kind, item, group, anchor: pointAt(e).minute - item.start, span: { weekday: item.weekday, start: item.start, end: item.end } })
  }

  function pressPreset(e: React.PointerEvent, preset: BlockPreset) {
    skipClick.current = false
    press(e, { kind: 'preset', preset, anchor: 0, span: { weekday: 0, start: first, end: first } })
  }

  /** Puts the blocks where the drag left them. */
  function finishMove(drag: Drag) {
    // Dropped on the other side of the blocks beside it, at the same time: only the sides change.
    if (sideDropRef.current) return edits!.setSides(sideDropRef.current)
    const group = drag.group ?? [drag.item!]
    const spanOf = (c: CalendarClass) => (drag.group ? shifted(c, drag) : drag.span)
    const moves = group.map((item) => {
      const { weekday, start, end } = spanOf(item)
      return { item, to: { date: weekDates[weekday], start, end } }
    })
    // Moved together, a time near the start or end of the day could be pushed past midnight.
    if (moves.some(({ to }) => to.start < 0 || to.end > DAY_MINUTES)) return setPresetNote({ text: 'That would push a block past midnight, so nothing was moved.', error: true })
    const keys = edits!.move(mode, moves, moveStart)
    if (!keys) return setPresetNote({ text: 'That move would have lost the block, so nothing was changed. Details were saved for fixing it.', error: true })
    // The classes have other keys now. The selection stays on them.
    if (drag.group && selected.includes(drag.item!.key)) setSelected(group.map((c) => keys.get(c.key) ?? c.key))
  }

  /** From which date a "from now on" move changes things: the start of this week, or of the dragged block's week when that is earlier. */
  function moveStart({ date }: CalendarClass): string {
    return changeStart(today, date)
  }

  /** Deletes repeating blocks as chosen in the delete dialog. */
  function deleteAs(items: CalendarClass[], choice: DeleteChoice) {
    if (choice === 'only') edits!.removeOnly(items)
    else if (choice === 'all') edits!.deleteSeries(items)
    else edits!.deleteFrom(items, choice === 'weekday')
    setSelected([])
  }

  function dropPreset({ preset, moved, over, span }: Drag) {
    skipClick.current = moved
    if (moved && over) edits!.add({ ...fromPreset(preset!), ...span, weekday: weekdayAt(span.weekday) })
  }

  /** A click on empty time makes a block of the usual length. */
  function place({ span }: Drag) {
    // With a block selected, a click on empty time only lets go of it.
    setSelected([])
    if (selected.length && !picked) return
    const length = picked?.minutes ?? NEW_BLOCK_MINUTES
    const start = clamp(span.start, first, last - length)
    const at = { weekday: weekdayAt(span.weekday), start, end: Math.min(start + length, last) }
    if (picked) edits!.add({ ...fromPreset(picked), ...at })
    else setEditing({ draft: { title: '', emoji: '', color: DEFAULT_BLOCK_COLOR, ...at } })
  }

  // The first time the Calendar opens, it asks who it's for.
  useEffect(() => {
    if (data && data.presetsReady === false && !askedStarter.current) {
      askedStarter.current = true
      setChoosingStarter(true)
    }
  }, [data])

  function applyPresets(incoming: BlockPreset[], replaceOrAdd: 'replace' | 'add', renamed?: Map<string, string>) {
    edits!.applyPresets(incoming, replaceOrAdd, renamed)
    setPicked(null)
  }

  async function exportPresets() {
    try {
      const name = await window.api.exportPresets(data!.presets)
      if (name) setPresetNote({ text: `Presets saved as ${name}` })
    } catch {
      setPresetNote({ text: 'Couldn’t save the presets file', error: true })
    }
  }

  async function importPresets() {
    const picked = await window.api.pickPresets()
    if (picked === 'unreadable') setPresetNote({ text: 'That file isn’t a Bandicroc presets file. Nothing was changed.', error: true })
    else if (picked && picked.length === 0) setPresetNote({ text: 'That presets file is empty. Nothing was changed.', error: true })
    else if (picked) setImportingPresets(picked)
  }

  if (!data || !edits) return null

  const presets = data.presets
  const presetColors = new Map(presets.map((p) => [p.title, p.color]))
  const colorOf = (block: TimeBlock) => presetColors.get(block.title) ?? block.color
  const loose = data.blocks.filter((b, i) => !presetColors.has(b.title) && data.blocks.findIndex((o) => o.title === b.title) === i)

  // Classes as they look right now, with the one being dragged where the mouse has it.
  const beingDragged = (c: CalendarClass) =>
    drag?.moved === true && drag.kind !== 'select' && (drag.group ?? (drag.item ? [drag.item] : [])).some((d) => d.key === c.key || (mode === 'all' && !c.block.date && sameSeries(d.block, c.block) && c.date >= moveStart(d)))
  const items = classesInWeek(data.blocks, classes, daysOff, weekDates).filter((c) => !beginsOn || c.shownOn >= beginsOn).map((c) => {
    c = { ...c, weekday: weekPlace(c.weekday) }
    if (!beingDragged(c)) return c
    return { ...c, ...(drag!.group ? shifted(c, drag!) : { start: drag!.span.start, end: drag!.span.end }) }
  })
  const inRange = (b: Span) => b.start < last && b.end > first
  const goalKey = (id: string) => `goal:${id}`
  const weekGoals = goalsInWeek(goals, weekDates).filter((g) => !beginsOn || g.goal.date >= beginsOn).map((g) => ({ ...g, weekday: weekPlace(g.weekday) }))
  const shownGoals = weekGoals.filter((g) => inRange(g) && columnDays.includes(g.weekday))
  // A cancelled class with another block over it hides outside Edit calendar; in Edit calendar it shows faint.
  const covered = coveredCancelled([
    ...items.map((c) => ({ id: c.key, day: c.weekday, start: c.start, end: c.end, cancelled: c.cancelled, asBreak: showsAsBreak(c.block, presets) })),
    ...weekGoals.map((g) => ({ id: goalKey(g.goal.id), day: g.weekday, start: g.start, end: g.end }))
  ])
  const onScreen = items.filter((c) => inRange(c) && (editMode || !covered.has(c.key)) && columnDays.includes(c.weekday))
  // Blocks shown as a break inside a longer block are bands in it, not blocks beside it.
  const breakHosts = breakBlocks(onScreen, (c) => showsAsBreak(c.block, presets))
  const inside = insideKeys(breakHosts)
  const shown = onScreen.filter((c) => !inside.has(c.key))
  /** The bands of the blocks shown as a break inside `item`: a click opens them as a block of their own. */
  const bandsIn = (item: CalendarClass): InsideBlock[] =>
    (breakHosts.get(item.key) ?? []).map((c) => ({
      key: c.key,
      name: shownTitle(c.block),
      emoji: c.block.emoji,
      start: c.start,
      end: c.end,
      ...(!cutsTime(c) && { guide: true }),
      onOpen: () => (editMode ? setEditing({ draft: c.block, item: c }) : setDetails(c)),
      ...(editMode && { onPress: (e: React.PointerEvent) => pressBlock(e, c, 'move'), selected: selected.includes(c.key) })
    }))
  /** The block a band sits in, for the band's key: the buttons of a selected band sit in that block's lane. */
  const hostOf = new Map([...breakHosts].flatMap(([host, bands]) => bands.map((c) => [c.key, host] as const)))
  const coveredShown = editMode && shown.some((c) => covered.has(c.key))
  // Bands of blocks shown as a break can be selected too.
  const chosenItems = onScreen.filter((c) => selected.includes(c.key))
  selectedItems.current = chosenItems
  shownNow.current = onScreen
  weekNow.current = items
  // The buttons sit on the last one of the selected blocks.
  const chosen = chosenItems[chosenItems.length - 1]
  const ghost = drag?.moved && drag.kind === 'preset' && drag.over ? drag.span : null
  const ghostColor = drag?.preset?.color ?? picked?.color
  /** A saved colour as it looks in the palette in use. */
  const colored = (color: string) => {
    return blockVars(blockShades(color, palette))
  }
  const layout = (orders?: Map<string, number>) =>
    WEEKDAYS.map((_, weekday) =>
      layoutDay([
        ...shown.filter((c) => c.weekday === weekday).map((c) => ({ id: c.key, start: c.start, end: c.end, order: orders?.get(c.key) ?? c.block.order })),
        ...shownGoals.filter((g) => g.weekday === weekday).map((g) => ({ id: goalKey(g.goal.id), start: g.start, end: g.end }))
      ])
    )
  const baseLanes = layout()
  /**
   * A block dragged sideways in its own day, at its own time, over another side of the blocks beside it:
   * the order of those blocks from left to right as they'd be after dropping it there.
   */
  if (!drag) sideTried.current = null
  const sideDrop = ((): CalendarClass[] | null => {
    if (!drag?.moved || drag.kind !== 'move' || !drag.item || (drag.group && drag.group.length > 1) || drag.mouseX === undefined) return null
    const { item, span } = drag
    if (span.weekday !== item.weekday || span.start !== item.start || span.end !== item.end) return null
    const day = baseLanes[item.weekday]
    const own = day.get(item.key)
    const column = week.current?.querySelectorAll('.week-column')[columnOf(item.weekday)]?.getBoundingClientRect()
    if (!own || own.lanes < 2 || !column) return null
    const target = clamp(Math.floor(((drag.mouseX - column.left) / column.width) * own.lanes), 0, own.lanes - 1)
    // Worked out once for each side the mouse is over, not on every move of it.
    const key = `${item.key}:${target}`
    if (sideTried.current?.key !== key) {
      const order = sidesAfterDrop(
        [
          ...shown.filter((c) => c.weekday === item.weekday).map((c) => ({ id: c.key, start: c.start, end: c.end, order: c.block.order })),
          ...shownGoals.filter((g) => g.weekday === item.weekday).map((g) => ({ id: goalKey(g.goal.id), start: g.start, end: g.end, fixed: true }))
        ],
        item.key,
        target
      )
      sideTried.current = { key, order }
    }
    const order = sideTried.current.order
    return order && order.map((id) => shown.find((c) => c.key === id)!)
  })()
  sideDropRef.current = sideDrop
  const lanes = sideDrop ? layout(new Map(sideDrop.map((c, i) => [c.key, i]))) : baseLanes
  const alertColor = goalColor(palette)
  const alertStyle = blockVars(alertColor)

  const position = (b: Span, lane = 0, count = 1, span = 1) =>
    ({
      '--block-day': columnOf(b.weekday) + lane / count,
      '--block-width': span / count,
      '--block-top': (Math.max(b.start, first) - first) / 60,
      '--block-height': (Math.min(b.end, last) - Math.max(b.start, first)) / 60
    }) as React.CSSProperties

  return (
    <section
      className={`card week-card${hides.tools ? ' hide-tools' : ''}${hides.title ? ' hide-title' : ''}${hides.pills ? ' hide-pills' : ''}`}
      onContextMenu={(e) => {
        if (!editMode || (e.target as Element).closest('.dialog-backdrop')) return
        e.preventDefault()
        setMoveMode((moveMode + 1) % MOVE_MODES.length)
      }}
    >
      <div className="week-head" onContextMenu={editMode ? undefined : hideMenu.onContextMenu}>
        {goalsToShow(goals, today, minuteNow).length > 0 && (
          <div className="week-goals" data-tour="goal-pills">
            {goalsToShow(goals, today, minuteNow).map((goal) => (
              <button key={goal.id} className={`goal-pill${goal.highPriority ? ' high' : ''}`} onClick={() => openGoal(goal)} title={[goal.highPriority && 'High priority', dayLabel(goal.date, now), goalTimeText(goal), goal.file && !editMode && `opens ${fileName(goal.file)}`].filter(Boolean).join(', ')}>
                {goal.file && <FileIcon />}
                {goal.title}
                <strong>{daysLeftText(goal, today, minuteNow)}</strong>
              </button>
            ))}
          </div>
        )}
        <div className="week-nav" data-tour="week-nav">
          <div className="segmented week-arrows" role="group" aria-label="Week">
            <button type="button" onClick={() => goToWeek(weeksFromNow - 1)} title="Previous week" aria-label="Previous week">
              <BackIcon />
            </button>
            <button type="button" onClick={() => goToWeek(weeksFromNow + 1)} title="Next week" aria-label="Next week">
              <ForwardIcon />
            </button>
          </div>
          <div>
            <h2 title={weekTitle(weeksFromNow)}>{weekTitle(weeksFromNow)}</h2>
            <p className="helper" title={weekLabel(days)}>
              {weekLabel(days)}
            </p>
          </div>
          {weeksFromNow !== 0 && (
            <button className="btn btn-small" onClick={() => goToWeek(0)}>
              Back to this week
            </button>
          )}
        </div>
        <div className="week-range">
          {editMode && (
            <>
              <label className="lesson-field" data-tour="calendar-tools">
                <span className="field-label">Calendar starts</span>
                <input className="input" type="date" value={beginsOn ?? ''} onChange={(e) => onBeginsOnChange(e.target.value || null)} />
              </label>
              <label className="lesson-field" data-tour="calendar-tools">
                <span className="field-label">From</span>
                <HourSelect value={range.start} hours={ALL_HOURS.filter((h) => h < range.end)} onChange={(start) => onRangeChange({ ...range, start })} />
              </label>
              <label className="lesson-field" data-tour="calendar-tools">
                <span className="field-label">To</span>
                <HourSelect value={range.end} hours={ALL_HOURS.filter((h) => h > range.start)} onChange={(end) => onRangeChange({ ...range, end })} />
              </label>
              <button className="btn week-days-off" onClick={() => setClearing(true)} disabled={data.blocks.length === 0} data-tour="calendar-tools">
                Clear
              </button>
              <button className="btn week-days-off" onClick={() => setChoosingPalette(true)} data-tour="calendar-tools">
                Colours
              </button>
              <button className="btn week-days-off" onClick={() => setSettingDaysOff(true)} data-tour="calendar-tools">
                Days off
              </button>
              <button className="btn week-days-off" onClick={() => setSettingGoals(true)} data-tour="calendar-tools">
                Key dates
              </button>
            </>
          )}
          {!editMode && (
            <div className="segmented" role="group" aria-label="Calendar view" data-tour="calendar-views">
              <button type="button" className="active" aria-pressed="true" title="The week, hour by hour">
                Week
              </button>
              <button type="button" onClick={onShowZen} title="Just one day, in a quiet scene" data-tour="zen-button">
                Zen
              </button>
              <button type="button" onClick={onShowMonth} title="The month, day by day">
                Month
              </button>
              <button type="button" onClick={onShowYear} title="The whole year at a glance">
                Year
              </button>
            </div>
          )}
          <div className="segmented" role="group" aria-label="Show" data-tour="calendar-show">
            <button
              type="button"
              className={hideDaysOff ? 'active' : undefined}
              onClick={() => onHideDaysOffChange(!hideDaysOff)}
              aria-pressed={hideDaysOff}
              disabled={daysOff.length === 0}
              title={hideDaysOff ? 'Show the days off again' : 'Leave the days off out of the week'}
            >
              Hide days off
            </button>
            <button type="button" onClick={() => setShowingTime(true)} title="How much time each block takes, planned and actual">
              Time
            </button>
          </div>
          <button className={`btn week-days-off${editMode ? ' btn-primary' : ''}`} onClick={toggleEditMode} data-tour="edit-calendar">
            {editMode ? 'Done editing' : 'Edit calendar'}
          </button>
        </div>
      </div>
      {editMode && (
        <PresetBar
          presets={presets}
          picked={picked}
          onPick={(preset) => {
            if (!skipClick.current) setPicked(preset)
            skipClick.current = false
          }}
          onPress={pressPreset}
          onAdd={() => setEditingPreset(null)}
          onEdit={(preset) => {
            setPicked(null)
            setEditingPreset(preset)
          }}
          onDelete={(preset) => setDeletingPresets([preset])}
          onDeleteMany={setDeletingPresets}
          onStarter={() => {
            setPicked(null)
            setChoosingStarter(true)
          }}
          onImport={importPresets}
          onExport={exportPresets}
          onChangeMany={(chosen) => {
            setPicked(null)
            setChangingPresets(chosen)
          }}
        />
      )}
      <ShiftHideMenu at={hideMenu.at} choices={WEEK_SHIFT_CHOICES} value={shiftHides} onChange={onShiftHidesChange} onClose={hideMenu.close} />
      {editMode ? <Tour id="calendarEdit" /> : <Tour id="calendar" />}
      <div className="week-scroll" data-tour="week-grid">
        <div
          ref={week}
          className={`week${picked ? ' placing' : ''}${editMode ? '' : ' viewing'}`}
          style={{ '--week-hours': hours.length - 1, '--week-days': columnDays.length } as React.CSSProperties}
        >
          <span className="week-corner" />
          {columnDays.map((d) => days[d]).map((day) => (
            <div key={dayKey(day)} className={`week-day${dayKey(day) === today ? ' today' : ''}${beginsOn && dayKey(day) < beginsOn ? ' blank' : ''}`}>
              <span className="week-day-name">{day.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
              <span className="week-day-number">{day.getDate()}</span>
            </div>
          ))}
          <div className="week-hours">
            {hours.map((hour, i) => (
              <span key={hour} className={`week-hour${nowShown && Math.abs(minuteNow - hour * 60) < NOW_LABEL_ROOM ? ' under-now' : ''}`} style={{ '--week-row': i } as React.CSSProperties}>
                {hourLabel(hour)}
              </span>
            ))}
          </div>
          {columnDays.map((weekday) => [days[weekday], weekday] as const).map(([day, weekday]) => (
            <div key={dayKey(day)} className={`week-column${dayKey(day) === today ? ' today' : ''}${isOff(weekday) ? ' off' : ''}`} style={{ gridColumn: columnOf(weekday) + 2 }} onPointerDown={editMode && weekday >= blankDays ? (e) => pressColumn(e, weekday) : undefined} />
          ))}
          <div className={`week-blocks${nowShown ? ' has-now' : ''}`} style={nowShown ? ({ '--now-row': (minuteNow - first) / 60 } as React.CSSProperties) : undefined}>
            {pastDays > 0 && <div className="week-past" style={{ '--block-day': 0, '--block-width': pastDays, '--block-height': hours.length - 1 } as React.CSSProperties} />}
            {todayShown && minuteNow > first && (
              <div className="week-past" style={{ '--block-day': columnOf(weekDates.indexOf(today)), '--block-width': 1, '--block-height': (Math.min(minuteNow, last) - first) / 60 } as React.CSSProperties} />
            )}
            {pastDays > 0 && <PassedNet className="week-past" style={{ '--block-day': 0, '--block-width': pastDays, '--block-height': hours.length - 1 } as React.CSSProperties} />}
            {todayShown && minuteNow > first && (
              <PassedNet className="week-past" style={{ '--block-day': columnOf(weekDates.indexOf(today)), '--block-width': 1, '--block-height': (Math.min(minuteNow, last) - first) / 60 } as React.CSSProperties} />
            )}
            {blankColumns > 0 && (
              <div className={`week-before${blankColumns < columnDays.length ? ' edge' : ''}`} style={{ '--block-width': blankColumns, '--block-height': hours.length - 1 } as React.CSSProperties}>
                {blankColumns > 1 && <span>Your calendar starts on {dayLabel(beginsOn!, now).replace(/^(Today|Tomorrow), /, '')}</span>}
              </div>
            )}
            {shown.map((item) => {
              const { lane, lanes: count, span } = lanes[item.weekday].get(item.key) ?? { lane: 0, lanes: 1 }
              return (
                <WeekBlock
                  key={item.key}
                  item={item}
                  style={{ ...position(item, lane, count, span), ...colored(colorOf(item.block)) } as React.CSSProperties}
                  covered={covered.has(item.key)}
                  passed={hasPassed(weekDates[item.weekday], item.end, today, minuteNow)}
                  passedShare={passedShare(weekDates[item.weekday], item.start, item.end, today, minuteNow)}
                  selected={selected.includes(item.key)}
                  dragging={beingDragged(item)}
                  circle={!item.cancelled && countsAsLesson(item.block, presets)}
                  editMode={editMode}
                  onPress={(e, kind) => pressBlock(e, item, kind)}
                  onOpen={() => opener.click(item)}
                  onFire={() => opener.double(item)}
                  onEdit={() => setEditing({ draft: item.block, item })}
                  onAdvance={() => edits.advance(item)}
                  inside={bandsIn(item)}
                  onLate={(choice) => {
                    edits.late(item, choice)
                    setUndoNote(`${blockName(item.block)}: ${lateText(choice)}`)
                  }}
                />
              )
            })}
            {shownGoals.map((span) => {
              const { goal } = span
              const { lane, lanes: count, span: wide } = lanes[span.weekday].get(goalKey(goal.id)) ?? { lane: 0, lanes: 1 }
              return (
                <div
                  key={goal.id}
                  className={`block one-time goal${hasPassed(goal.date, span.end, today, minuteNow) ? ' past' : ''}`}
                  style={{ ...position(span, lane, count, wide), ...alertStyle } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  title={`${goal.title}, ${goalTimeText(goal)}, ${daysLeftText(goal, today, minuteNow)}`}
                  onClick={() => openGoal(goal)}
                  onKeyDown={(e) => e.key === 'Enter' && openGoal(goal)}
                >
                  <BlockBody>
                    <span className="block-title">! {goal.title}</span>
                    <span className="block-time">{goalTimeText(goal)}</span>
                  </BlockBody>
                </div>
              )
            })}
            {nowShown && (
              <div className="week-now" style={{ '--block-day': columnOf(weekDates.indexOf(today)), '--block-top': (minuteNow - first) / 60 } as React.CSSProperties}>
                <span className="week-now-time">{timeLabel(minuteNow)}</span>
              </div>
            )}
            {chosen && !drag?.moved && (
              <div className="block-actions" style={(() => { const lane = lanes[chosen.weekday].get(hostOf.get(chosen.key) ?? chosen.key); return position(chosen, lane?.lane, lane?.lanes, lane?.span) })()}>
                {chosenItems.length === 1 && (
                  <button className="icon-btn icon-btn-small" onClick={() => setEditing({ draft: chosen.block, item: chosen })} title="Edit" aria-label={`Edit ${chosen.block.title}`}>
                    <PencilIcon />
                  </button>
                )}
                {chosenItems.some((c) => c.cancelled) && (
                  <button
                    className="icon-btn icon-btn-small"
                    onClick={() => edits.bringBack(chosenItems)}
                    title="Bring back (un-cancel)"
                    aria-label={chosenItems.length === 1 ? `Bring back ${chosen.block.title}` : 'Bring back the cancelled blocks'}
                  >
                    <UndoIcon />
                  </button>
                )}
                <button className="icon-btn icon-btn-small" onClick={() => askDelete(chosenItems)} title="Delete (Del)" aria-label={chosenItems.length === 1 ? `Delete ${chosen.block.title}` : `Delete ${chosenItems.length} blocks`}>
                  <TrashIcon />
                </button>
              </div>
            )}
            {ghost && (
              <div className="block block-ghost" style={{ ...position(ghost), ...(ghostColor ? colored(ghostColor) : { '--block-color': 'var(--accent)', '--block-ink': 'var(--accent-ink)' }) } as React.CSSProperties}>
                {drag?.preset && (
                  <BlockBody>
                    <span className="block-title">{blockName(drag.preset)}</span>
                    <span className="block-time">
                      {timeLabel(ghost.start)}–{timeLabel(ghost.end)}
                    </span>
                  </BlockBody>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {drag?.kind === 'select' && drag.moved && (
        <OnPage>
          <div
            className="week-marquee"
            style={{ left: Math.min(drag.x, drag.mouseX!), top: Math.min(drag.y, drag.mouseY!), width: Math.abs(drag.mouseX! - drag.x), height: Math.abs(drag.mouseY! - drag.y) }}
          />
        </OnPage>
      )}
      {drag?.kind === 'preset' && drag.moved && !drag.over && (
        <OnPage>
          <span className="preset-chip preset-floating" style={{ left: drag.mouseX, top: drag.mouseY }}>
            {drag.preset!.emoji} {drag.preset!.title}
          </span>
        </OnPage>
      )}
      {editMode && (
        <div className="week-foot">
          <p className="week-mode" role="status" data-tour="move-mode">
            <strong>
              {moveMode + 1}. {MOVE_MODES[moveMode].name}
            </strong>
            <span>{MOVE_MODES[moveMode].text}</span>
            <span className="week-mode-hint">Right-click to switch · For a block that happens several times a day (Meal 1, Meal 2…), hold Alt while dragging to move all of that day’s times together</span>
          </p>
          <button className="btn btn-small week-plan" onClick={() => setMovingPlan(true)} data-tour="plan-file">
            Plan file
          </button>
        </div>
      )}
      <TestClock now={now} latitude={latitude} />
      {coveredShown && <p className="helper">Faint cancelled blocks have another block over them. They hide when you click Done editing; open one to bring it back.</p>}
      {editing && (
        <BlockDialog
          draft={{ ...editing.draft, color: presetColors.get(editing.draft.title) ?? editing.draft.color, countsAsLesson: countsAsLesson(editing.draft, presets), ...(showsAsBreak(editing.draft, presets) ? { asBreak: true } : {}) }}
          item={editing.item}
          inside={editing.item ? bandsIn(editing.item) : []}
          tagged={presetColors.has(editing.draft.title)}
          weekDates={weekDates}
          daysOff={daysOff}
          goals={goals}
          run={editing.item ? { ...(editing.item.topic ? topicRun(editing.item.block, classes, daysOff, editing.item.date, data.blocks) : { following: 0, numbered: false }), link: linkRun(editing.item.block, classes, daysOff, editing.item.date, data.blocks) } : { following: 0, numbered: false, link: 0 }}
          reach={(count) => (editing.item ? classesFrom(editing.item.block, classes, daysOff, editing.item.date, count, data.blocks).map((c) => c.shownOn) : [])}
          onClose={() => setEditing(null)}
          onSave={(...args) => {
            edits.saveBlock(editing, ...args)
            setEditing(null)
          }}
          blocks={data.blocks}
          records={classes}
          palette={palette}
          onDelete={() => {
            askDelete([editing.item!])
            setEditing(null)
          }}
          onCancelClass={(cancelled) => {
            edits.cancel(editing.item!, cancelled)
            setEditing(null)
          }}
          onMoveClass={() => {
            setMoving(editing.item!)
            setEditing(null)
          }}
          onPutBack={() => {
            edits.changeOne(editing.item!, { movedTo: undefined })
            setEditing(null)
          }}
        />
      )}
      {moving && (
        <MoveClassDialog
          item={moving}
          onClose={() => setMoving(null)}
          onMove={(to) => {
            edits.moveOne(moving, to)
            setMoving(null)
          }}
        />
      )}
      {showingTime && <TimeDialog blocks={data.blocks} records={classes} daysOff={daysOff} presets={data.presets} palette={palette} beginsOn={beginsOn} today={today} onClose={() => setShowingTime(false)} />}
      {movingPlan && <PlanDialog presets={data.presets} goals={goals} onImported={onPlanImported} onClose={() => setMovingPlan(false)} />}
      {settingDaysOff && <DaysOffDialog daysOff={daysOff} onChange={onDaysOffChange} onClose={() => setSettingDaysOff(false)} />}
      {details && (
        <ClassDetails
          item={details}
          inside={breakHosts.get(details.key)?.filter(cutsTime)}
          title={blockName(details.block)}
          marked={countsAsLesson(details.block, presets)}
          now={now}
          onClose={() => setDetails(null)}
          onAdvance={() => {
            const stamp = tickStamp()
            edits?.advance(details, stamp)
            // Done goes back to not started: the times are cleared, not just left out.
            const next = nextProgress(details, stamp)
            setDetails({ ...details, startedAt: next.startedAt, doneAt: next.doneAt })
          }}
          late={hasPassed(details.shownOn, details.end, today, minuteNow) ? lateTimes(details) : undefined}
          onLate={(choice) => {
            edits?.late(details, choice)
            const times = choice.kind === 'planned' ? lateTimes(details) : choice.kind === 'times' ? choice : null
            setDetails(times ? { ...details, startedAt: isoAt(details.shownOn, times.from), doneAt: isoAt(details.shownOn, times.to) } : { ...details, cancelled: true, startedAt: undefined, doneAt: undefined })
            setUndoNote(`${blockName(details.block)}: ${lateText(choice)}`)
          }}
          onTimes={(from, to) => {
            edits?.setTimes(details, from, to)
            setDetails({ ...details, startedAt: isoAt(details.shownOn, from), doneAt: isoAt(details.shownOn, to) })
            setUndoNote(`${blockName(details.block)}: ${lateText({ kind: 'times', from, to })}`)
          }}
          onBringBack={
            details.block.date
              ? undefined
              : () => {
                  edits?.bringBack([details])
                  setDetails({ ...details, cancelled: false })
                  setUndoNote(`${blockName(details.block)}: brought back`)
                }
          }
        />
      )}
      {settingGoals && (
        <GoalsDialog
          goals={goals}
          today={today}
          readOnly={!editMode}
          blocksEndingAt={(goal) => data.blocks.filter((b) => b.schedule?.untilGoal === goal.id).length}
          onSave={edits.saveGoal}
          onDelete={edits.deleteGoal}
          onImport={edits.importGoals}
          onClearAll={edits.clearGoals}
          onClose={() => setSettingGoals(false)}
        />
      )}
      {deletingTimes && (
        <ConfirmDelete
          title={`Delete “${blockName(deletingTimes.item.block)}”?`}
          text={`${deletingTimes.item.block.title} happens ${deletingTimes.mates.length} times a day. Delete only this time, or all ${deletingTimes.mates.length}? Next you choose which days.`}
          onlyLabel={`Only ${blockName(deletingTimes.item.block)}`}
          deleteLabel={`All ${deletingTimes.mates.length} times`}
          onClose={() => setDeletingTimes(null)}
          onOnlyThis={() => {
            setDeleting(deletingTimes.item)
            setDeletingTimes(null)
          }}
          onDelete={() => {
            setDeletingMany(deletingTimes.mates)
            setDeletingTimes(null)
          }}
        />
      )}
      {deleting &&
        (deleting.block.date ? (
          <ConfirmDelete
            title="Delete this block?"
            text={deleteText(deleting, now)}
            onClose={() => setDeleting(null)}
            onDelete={() => {
              edits.deleteSeries([deleting])
              setDeleting(null)
              setSelected([])
            }}
          />
        ) : (
          <DeleteBlocksDialog
            items={[deleting]}
            title={`Delete “${blockName(deleting.block)}”?`}
            weekdayOk={canDropWeekday(data.blocks, deleting.block)}
            onClose={() => setDeleting(null)}
            onChoose={(choice) => {
              deleteAs([deleting], choice)
              setDeleting(null)
            }}
          />
        ))}
      {clearing && (
        <ConfirmDelete
          title="Clear the whole calendar?"
          text={`All ${data.blocks.length === 1 ? '1 block' : `${data.blocks.length} blocks`} will be removed from every week, with their cancelled and moved blocks. Your presets and key dates stay. This can’t be undone.`}
          deleteLabel="Clear calendar"
          onClose={() => setClearing(false)}
          onDelete={() => {
            edits.clearAll()
            setClearing(false)
            setSelected([])
          }}
        />
      )}
      {deletingMany &&
        (deletingMany.every((c) => c.block.date) ? (
          <ConfirmDelete
            title={`Delete ${deletingMany.length} blocks?`}
            text={deleteManyText(deletingMany)}
            onClose={() => setDeletingMany(null)}
            onDelete={() => {
              edits.deleteSeries(deletingMany)
              setDeletingMany(null)
              setSelected([])
            }}
          />
        ) : (
          <DeleteBlocksDialog
            items={deletingMany}
            title={`Delete ${deletingMany.length} blocks?`}
            weekdayOk={deletingMany.every((c) => c.block.date || canDropWeekday(data.blocks, c.block))}
            onClose={() => setDeletingMany(null)}
            onChoose={(choice) => {
              deleteAs(deletingMany, choice)
              setDeletingMany(null)
            }}
          />
        ))}
      {choosingPalette && <PaletteDialog palette={palette} tags={[...presets, ...loose]} onChange={onPaletteChange} onTagColor={edits.setTagColor} onClose={() => setChoosingPalette(false)} />}
      {editingPreset !== undefined && (
        <PresetDialog
          preset={editingPreset ?? undefined}
          palette={palette}
          onClose={() => setEditingPreset(undefined)}
          onSave={(preset) => {
            const same = presets.find((p) => p.title === preset.title)
            edits.savePreset(editingPreset ? preset : { ...preset, id: same?.id ?? preset.id }, editingPreset?.title ?? preset.title)
            setEditingPreset(undefined)
          }}
        />
      )}
      {changingPresets && (
        <BulkPresetDialog
          presets={changingPresets}
          palette={palette}
          onClose={() => setChangingPresets(null)}
          onSave={(changes) => {
            edits.changePresets(changingPresets, changes)
            setChangingPresets(null)
          }}
        />
      )}
      {deletingPresets && (
        <ConfirmDelete
          title={deletingPresets.length === 1 ? 'Delete this preset?' : `Delete ${deletingPresets.length} presets?`}
          text={
            deletingPresets.length === 1
              ? `The preset “${deletingPresets[0].title}” will be removed. Blocks already on the calendar stay.`
              : `${deletingPresets.map((p) => p.title).join(', ')} will be removed. Blocks already on the calendar stay.`
          }
          onClose={() => setDeletingPresets(null)}
          onDelete={() => {
            edits.deletePresets(deletingPresets)
            if (picked && deletingPresets.some((p) => p.id === picked.id)) setPicked(null)
            setDeletingPresets(null)
          }}
        />
      )}
      {choosingStarter && (
        <StarterDialog
          mine={data.presets}
          palette={palette}
          onApply={(chosen, replaceOrAdd, renamed) => {
            applyPresets(chosen, replaceOrAdd, renamed)
            setChoosingStarter(false)
          }}
          onClose={() => setChoosingStarter(false)}
        />
      )}
      {importingPresets && (
        <ImportPresetsDialog
          presets={importingPresets}
          mine={data.presets}
          onApply={(replaceOrAdd) => {
            applyPresets(importingPresets, replaceOrAdd)
            setImportingPresets(null)
          }}
          onClose={() => setImportingPresets(null)}
        />
      )}
      {presetNote && <Toast text={presetNote.text} error={presetNote.error} />}
      {undoNote && (
        <UndoToast
          text={undoNote}
          onUndo={() => {
            undo()
            setUndoNote(null)
            setDetails(null)
          }}
        />
      )}
      {goalFile.missing && !settingGoals && <Toast text={`File not found: ${goalFile.missing}`} error />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}

function HourSelect({ value, hours, onChange }: { value: number; hours: number[]; onChange: (hour: number) => void }) {
  return (
    <select className="input" value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {hours.map((hour) => (
        <option key={hour} value={hour}>
          {hourLabel(hour)}
        </option>
      ))}
    </select>
  )
}
