import { useContext, useEffect, useRef, useState } from 'react'
import { clamp, countsAsLesson, DEFAULT_BLOCK_COLOR, coveredCancelled, followPreset, layoutDay, shiftInside, withPreset, SNAP_MINUTES, snapMinutes, timeLabel } from '../../shared/blocks'
import { blockColor, blockInk, goalColor } from '../../shared/colors'
import { advanceClass, applyMove, changeClass, classesFrom, classesInWeek, hasPassed, moveClass, sameSeries, setTopics, withLongGap, type CalendarClass, type TopicEdit } from '../../shared/classes'
import { daysLeftText, followGoal, goalsInWeek, goalsToShow, goalTimeText, mergeGoals, releaseGoal, withGoal } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import { keepColors, mergePresets } from '../../shared/presets'
import type { BlockPreset, Goal, MovedClass, Settings, TimeBlock } from '../../shared/types'
import { addWeeks, hourLabel, hourMarks, weekDays, weekdayOf, weekLabel, weekTitle } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { BackIcon, ForwardIcon, PencilIcon, TrashIcon, UndoIcon, LinkIcon } from '../components/icons'
import { Toast } from '../components/Toast'
import { BlockDialog, WEEKDAYS, type BlockDraft } from './BlockDialog'
import { ClassDetails } from './ClassDetails'
import { DaysOffDialog } from './DaysOffDialog'
import { GoalsDialog } from './GoalsDialog'
import { MoveClassDialog } from './MoveClassDialog'
import { PaletteDialog, type ColorTag } from './PaletteDialog'
import { PlanDialog } from './PlanDialog'
import { PresetBar } from './PresetBar'
import { applyChange, BulkPresetDialog } from './BulkPresetDialog'
import { PresetDialog } from './PresetDialog'
import { ImportPresetsDialog, StarterDialog } from './StarterDialog'
import { ProgressCircle } from './ProgressCircle'
import { useBlocks } from './useBlocks'
import { applyLayout, clearFiles, shownTopic, type FolderLayout } from '../../shared/folders'
import { fillPinnedFolders } from './files'
import { useTestClock } from '../app/dayClock'
import { TestClock } from './TestClock'
import { Tour } from '../tour/Tour'

const ALL_HOURS = hourMarks(0, 24)
/** Further than this and a press is a drag, not a click. */
const DRAG_PIXELS = 4
const NEW_BLOCK_MINUTES = 60

/** What dragging or resizing a class of a repeating block changes. A right-click goes to the next one. */
const MOVE_MODES = [
  { mode: 'class', name: 'Only this block', text: 'Only the block in hand moves. The others stay where they are.' },
  { mode: 'weekday', name: 'This day from now on', text: 'This weekday moves, in this week and the next ones. The other days and earlier weeks stay.' },
  { mode: 'all', name: 'All days from now on', text: 'Every day of the block from today on gets this time. Earlier days stay.' }
] as const

export interface TimeRange {
  start: number
  end: number
}

interface Span {
  weekday: number
  start: number
  end: number
}

/** What a press on the grid is doing. `span` is where the block would end up. */
interface Drag {
  kind: 'select' | 'move' | 'resize-start' | 'resize-end' | 'preset'
  /** The class being moved or resized. */
  item?: CalendarClass
  /** Every class moving with it, itself included, for 'move'. */
  group?: CalendarClass[]
  /** The preset being dragged onto the grid. */
  preset?: BlockPreset
  /** The mouse is over the grid. */
  over?: boolean
  /** Where the mouse is now. */
  mouseX?: number
  mouseY?: number
  /** How far into the block the press began, for 'move'. */
  anchor: number
  x: number
  y: number
  moved: boolean
  span: Span
}

/** The time, updated as each minute starts. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wait = () => {
      timer = setTimeout(() => {
        setNow(new Date())
        wait()
      }, 60000 - (Date.now() % 60000))
    }
    wait()
    return () => clearTimeout(timer)
  }, [])
  return now
}

/** One week, starting with the one that has today in it, one row per hour of `range`. Empty time is free time. */
export function WeekGrid({
  range,
  onRangeChange,
  beginsOn,
  onBeginsOnChange,
  daysOff,
  onDaysOffChange,
  palette,
  onPaletteChange,
  onPlanImported,
  onShowZen,
  latitude
}: {
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  beginsOn: string | null
  onBeginsOnChange: (date: string | null) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
  palette: string
  onPaletteChange: (palette: string) => void
  onPlanImported: (settings: Settings) => void
  onShowZen: () => void
  /** For the Test date's sunrise and sunset (dev only). */
  latitude: number
}) {
  const { data, change, classes, changeClasses, goals, changeGoals, failed } = useBlocks(daysOff)
  const [picked, setPicked] = useState<BlockPreset | null>(null)
  const [weeksFromNow, setWeeksFromNow] = useState(0)
  const [drag, showDrag] = useState<Drag | null>(null)
  // The drag as it is right now: the mouse can be faster than React draws.
  const liveDrag = useRef<Drag | null>(null)
  const setDrag = (next: Drag | null) => {
    liveDrag.current = next
    showDrag(next)
  }
  const [editing, setEditing] = useState<{ draft: BlockDraft; item?: CalendarClass } | null>(null)
  const [moving, setMoving] = useState<CalendarClass | null>(null)
  const [settingDaysOff, setSettingDaysOff] = useState(false)
  const [choosingPalette, setChoosingPalette] = useState(false)
  const [settingGoals, setSettingGoals] = useState(false)
  const [movingPlan, setMovingPlan] = useState(false)
  /** The "I'm a…" starter sets are open. */
  const [choosingStarter, setChoosingStarter] = useState(false)
  /** Presets read from a file, waiting for Replace or Add. */
  const [importingPresets, setImportingPresets] = useState<BlockPreset[] | null>(null)
  const [presetNote, setPresetNote] = useState<{ text: string; error?: boolean } | null>(null)
  const askedStarter = useRef(false)
  /** Off, the calendar is only to look at: everything that changes it is hidden. */
  const [editMode, setEditMode] = useState(false)
  /** The class open to read. */
  const [details, setDetails] = useState<CalendarClass | null>(null)
  const [moveMode, setMoveMode] = useState(0)
  const { mode } = MOVE_MODES[moveMode]
  const [clearing, setClearing] = useState(false)
  const [deleting, setDeleting] = useState<CalendarClass | null>(null)
  const [deletingMany, setDeletingMany] = useState<CalendarClass[] | null>(null)
  /** The keys of the classes that were clicked or dragged over. */
  const [selected, setSelected] = useState<string[]>([])
  // The selected classes on screen, for the keyboard.
  const selectedItems = useRef<CalendarClass[]>([])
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
  // A drag can end anywhere in the window, so the window listens. This keeps it on the newest handlers.
  const dragging = useRef({ move: (_: PointerEvent) => {}, end: () => {} })

  useEffect(() => {
    const move = (e: PointerEvent) => dragging.current.move(e)
    const end = () => dragging.current.end()
    const cancel = () => setDrag(null)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [])

  // Esc puts the picked preset down instead of leaving the screen.
  useEffect(() => {
    if (!picked) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelector('.dialog-backdrop')) return
      e.stopPropagation()
      setPicked(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [picked])

  // Del deletes the selected block, Esc only lets go of it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const items = selectedItems.current
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement
      if (!items.length || typing || document.querySelector('.dialog-backdrop')) return
      if (e.key === 'Delete') askDelete(items)
      if (e.key === 'Escape') {
        e.stopPropagation()
        setSelected([])
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  function askDelete(items: CalendarClass[]) {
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

  /** The keys of the blocks that touch the box between two points of the screen. */
  function blocksIn(x1: number, y1: number, x2: number, y2: number): string[] {
    const blocks = [...week.current!.querySelectorAll<HTMLElement>('.block[data-key]')]
    return blocks
      .filter((block) => {
        const r = block.getBoundingClientRect()
        return r.left < Math.max(x1, x2) && r.right > Math.min(x1, x2) && r.top < Math.max(y1, y2) && r.bottom > Math.min(y1, y2)
      })
      .map((block) => block.dataset.key!)
  }

  const days = weekDays(addWeeks(now, weeksFromNow))
  const weekDates = days.map(dayKey)
  const today = dayKey(now)
  const hours = hourMarks(range.start, range.end)
  const first = range.start * 60
  const last = range.end * 60
  const { testMinute } = useTestClock()
  const minuteNow = testMinute ?? now.getHours() * 60 + now.getMinutes()
  const pastDays = weekDates.filter((date) => date < today).length
  const todayShown = weekDates.includes(today)
  /** How many days of this week are before the calendar starts: those stay blank. */
  const blankDays = beginsOn ? weekDates.filter((date) => date < beginsOn).length : 0
  const nowShown = todayShown && minuteNow >= first && minuteNow <= last

  /** The day and minute under the mouse. */
  function pointAt(e: { clientX: number; clientY: number }) {
    const columns = [...week.current!.querySelectorAll('.week-column')].map((c) => c.getBoundingClientRect())
    const found = columns.findIndex((c) => e.clientX < c.right)
    const weekday = found < 0 ? columns.length - 1 : found
    const { top, height, bottom } = columns[weekday]
    const over = weekday >= blankDays && e.clientX >= columns[0].left && e.clientX <= columns[columns.length - 1].right && e.clientY >= top && e.clientY <= bottom
    return { weekday, over, minute: first + ((e.clientY - top) / height) * (last - first) }
  }

  function press(e: React.PointerEvent, next: Pick<Drag, 'kind' | 'item' | 'group' | 'preset' | 'anchor' | 'span'>) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ ...next, x: e.clientX, y: e.clientY, moved: false })
  }

  function pressColumn(e: React.PointerEvent, weekday: number) {
    const minute = clamp(Math.floor(pointAt(e).minute / SNAP_MINUTES) * SNAP_MINUTES, first, last - SNAP_MINUTES)
    press(e, { kind: 'select', anchor: 0, span: { weekday, start: minute, end: minute + SNAP_MINUTES } })
  }

  function pressBlock(e: React.PointerEvent, item: CalendarClass, kind: Drag['kind']) {
    // A cancelled class stays where it is, so it doesn't move with the others.
    const group = kind !== 'move' ? undefined : selected.length > 1 && selected.includes(item.key) ? selectedItems.current.filter((c) => !c.cancelled) : [item]
    press(e, { kind, item, group, anchor: pointAt(e).minute - item.start, span: { weekday: item.weekday, start: item.start, end: item.end } })
  }

  function pressPreset(e: React.PointerEvent, preset: BlockPreset) {
    skipClick.current = false
    press(e, { kind: 'preset', preset, anchor: 0, span: { weekday: 0, start: first, end: first } })
  }

  function onPointerMove(e: PointerEvent) {
    const drag = liveDrag.current
    // A cancelled class stays where it is: it can only be opened.
    if (!drag || drag.item?.cancelled) return
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PIXELS
    if (!moved) return
    const { weekday, minute, over } = pointAt(e)
    const { span, anchor } = drag
    const length = span.end - span.start
    const next = (): Span => {
      switch (drag.kind) {
        case 'select':
          return span
        case 'move': {
          const { days, minutes } = shiftInside(drag.group!, weekday - drag.item!.weekday, snapMinutes(minute - anchor) - drag.item!.start, first, last, blankDays)
          return { weekday: drag.item!.weekday + days, start: drag.item!.start + minutes, end: drag.item!.end + minutes }
        }
        case 'resize-start':
          return { ...span, start: clamp(snapMinutes(minute), first, span.end - SNAP_MINUTES) }
        case 'resize-end':
          return { ...span, end: clamp(snapMinutes(minute), span.start + SNAP_MINUTES, last) }
        case 'preset': {
          // The block hangs from the mouse by its middle.
          const minutes = drag.preset!.minutes
          const start = clamp(snapMinutes(minute - minutes / 2), first, last - minutes)
          return { weekday, start, end: Math.min(start + minutes, last) }
        }
      }
    }
    setDrag({ ...drag, moved, over, mouseX: e.clientX, mouseY: e.clientY, span: next() })
    if (drag.kind === 'select') setSelected(blocksIn(drag.x, drag.y, e.clientX, e.clientY))
  }

  function onPointerUp() {
    const drag = liveDrag.current
    if (!drag || !data) return
    setDrag(null)
    if (drag.kind === 'preset') dropPreset(drag)
    else if (drag.kind === 'select') {
      if (!drag.moved) place(drag)
    } else if (!drag.moved) setSelected([drag.item!.key])
    else finishMove(drag)
  }

  dragging.current = { move: onPointerMove, end: onPointerUp }

  /** Puts the blocks where the drag left them. */
  function finishMove(drag: Drag) {
    const group = drag.group ?? [drag.item!]
    const spanOf = (c: CalendarClass) => (drag.group ? shifted(c, drag) : drag.span)
    const moves = group.map((item) => {
      const { weekday, start, end } = spanOf(item)
      return { item, to: { date: weekDates[weekday], start, end } }
    })
    const result = applyMove(data!.blocks, classes, daysOff, mode, moves, moveStart, () => crypto.randomUUID())
    if (result.records !== classes) changeClasses(result.records)
    if (result.blocks !== data!.blocks) change({ ...data!, blocks: result.blocks })
    // The classes have other keys now. The selection stays on them.
    if (drag.group && selected.includes(drag.item!.key)) setSelected(group.map((c) => result.keys.get(c.key) ?? c.key))
  }

  /** From which date a move of this class changes things. With all days, what already happened stays, but never the class in hand. */
  function moveStart({ date }: CalendarClass): string {
    if (mode === 'weekday') return date
    // All days from now on means from today, also when the drag is in a later week.
    return date < today ? date : today
  }

  function dropPreset({ preset, moved, over, span }: Drag) {
    skipClick.current = moved
    if (moved && over) add({ ...fromPreset(preset!), ...span })
  }

  /** A click on empty time makes a block of the usual length. */
  function place({ span }: Drag) {
    // With a block selected, a click on empty time only lets go of it.
    setSelected([])
    if (selected.length && !picked) return
    const length = picked?.minutes ?? NEW_BLOCK_MINUTES
    const start = clamp(span.start, first, last - length)
    const at = { weekday: span.weekday, start, end: Math.min(start + length, last) }
    if (picked) add({ ...fromPreset(picked), ...at })
    else setEditing({ draft: { title: '', emoji: '', color: DEFAULT_BLOCK_COLOR, ...at } })
  }

  function add(block: Omit<TimeBlock, 'id'>) {
    change({ ...data!, blocks: [...data!.blocks, { ...block, id: crypto.randomUUID() }] })
  }

  function save(draft: BlockDraft, asPreset: boolean, topic?: TopicEdit, gap?: number, files?: { layout?: FolderLayout; classFiles?: string[] }) {
    const saved = { ...draft, id: draft.id ?? crypto.randomUUID() }
    const withTopics = topic ? setTopics(classes, saved, daysOff, editing!.item!.date, topic) : classes
    const { block, records } = gap === undefined ? { block: saved, records: withTopics } : withLongGap(saved, withTopics, editing!.item!.date, gap)
    // The note and the pinned folder belong to every part of a split block.
    const { note, folder, folderStart, perClass, leftOut } = block
    const changed = draft.id
      ? data!.blocks.map((b) => (b.id === draft.id ? block : sameSeries(b, block) ? { ...b, note, folder, folderStart, perClass, leftOut } : b))
      : [...data!.blocks, block]
    // The name and emoji belong to every block of that name.
    const blocks = draft.id ? followPreset(changed, editing!.draft.title, block) : changed
    const same = data!.presets.find((p) => p.title === block.title)
    const preset = { id: same?.id ?? crypto.randomUUID(), title: block.title, emoji: block.emoji, color: same?.color ?? block.color, minutes: block.end - block.start, countsAsLesson: block.countsAsLesson === true }
    change({ ...data!, blocks, presets: asPreset ? withPreset(data!.presets, preset) : data!.presets })
    // A folder pinned, changed or unpinned: the files come off the classes from today on, and the new folder's go
    // on, as laid out in the Files dialog. Then the clicked class gets the files picked for it.
    const today = dayKey(new Date())
    const item = editing!.item
    const repinned = (editing!.draft.folder ?? '') !== (block.folder ?? '')
    let next = records
    if (block.folder && files?.layout) next = applyLayout(blocks, next, daysOff, block, files.layout, today)
    else if (repinned && draft.id) next = clearFiles(blocks, next, block, today)
    if (item && files?.classFiles) next = changeClass(next, item.block.id, item.date, { files: files.classFiles.length > 0 ? files.classFiles : undefined })
    if (next !== classes) changeClasses(next)
    if (repinned && block.folder && !files?.layout) {
      fillPinnedFolders(blocks, next, daysOff, today, block).then((filled) => {
        if (filled !== next) changeClasses(filled)
      })
    }
    setEditing(null)
  }

  /** Saves a preset, and the blocks that had its old name follow it. */
  function savePreset(preset: BlockPreset, oldTitle: string) {
    change({ ...data!, blocks: followPreset(data!.blocks, oldTitle, preset), presets: withPreset(data!.presets, preset) })
  }

  /** A preset colours the blocks with its name. Blocks of a name with no preset keep a colour of their own. */
  function setTagColor(tag: ColorTag, color: string) {
    const preset = data!.presets.find((p) => p.title === tag.title)
    if (preset) savePreset({ ...preset, color }, preset.title)
    else change({ ...data!, blocks: data!.blocks.map((b) => (b.title === tag.title ? { ...b, color } : b)) })
  }

  /** Removes the blocks of these classes, with every part they were split into. */
  function deleteSeries(items: CalendarClass[]) {
    const gone = new Set(data!.blocks.filter((b) => items.some((c) => sameSeries(b, c.block))).map((b) => b.id))
    change({ ...data!, blocks: data!.blocks.filter((b) => !gone.has(b.id)) })
    changeClasses(classes.filter((c) => !gone.has(c.blockId)))
  }

  /** Saves a goal, and the blocks ending at it follow its date. */
  function saveGoal(goal: Goal) {
    changeGoals(withGoal(goals, goal))
    change({ ...data!, blocks: followGoal(data!.blocks, goal) })
  }

  /** Goals from a file, in place of mine or added to them; blocks follow or let go of the goals they end at. */
  function importGoals(incoming: Goal[], mode: 'replace' | 'add') {
    const merged = mergeGoals(goals, incoming, data!.blocks, mode)
    changeGoals(merged.goals)
    if (merged.blocks !== data!.blocks) change({ ...data!, blocks: merged.blocks })
  }

  /** Deletes every goal; blocks ending at one keep ending on its date. */
  function clearGoals() {
    changeGoals([])
    change({ ...data!, blocks: goals.reduce((blocks, goal) => releaseGoal(blocks, goal.id), data!.blocks) })
  }

  function deleteGoal(goal: Goal) {
    changeGoals(goals.filter((g) => g.id !== goal.id))
    change({ ...data!, blocks: releaseGoal(data!.blocks, goal.id) })
  }

  // The first time the Calendar opens, it asks who it's for.
  useEffect(() => {
    if (data && data.presetsReady === false && !askedStarter.current) {
      askedStarter.current = true
      setChoosingStarter(true)
    }
  }, [data])

  useEffect(() => {
    if (!presetNote) return
    const timer = setTimeout(() => setPresetNote(null), 3500)
    return () => clearTimeout(timer)
  }, [presetNote])

  /** Presets from a starter set or a file, in place of mine or added to them. Blocks of a preset that goes keep its colour. */
  function applyPresets(incoming: BlockPreset[], replaceOrAdd: 'replace' | 'add') {
    const next = mergePresets(data!.presets, incoming, replaceOrAdd)
    change({ blocks: keepColors(data!.blocks, data!.presets, next), presets: next, presetsReady: true })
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

  if (!data) return null

  const presets = data.presets
  const presetColors = new Map(presets.map((p) => [p.title, p.color]))
  const colorOf = (block: TimeBlock) => presetColors.get(block.title) ?? block.color
  const loose = data.blocks.filter((b, i) => !presetColors.has(b.title) && data.blocks.findIndex((o) => o.title === b.title) === i)

  // Classes as they look right now, with the one being dragged where the mouse has it.
  const beingDragged = (c: CalendarClass) =>
    drag?.moved === true && (drag.group ?? (drag.item ? [drag.item] : [])).some((d) => d.key === c.key || (mode === 'all' && !c.block.date && sameSeries(d.block, c.block) && c.date >= moveStart(d)))
  const items = classesInWeek(data.blocks, classes, daysOff, weekDates).filter((c) => !beginsOn || c.shownOn >= beginsOn).map((c) => {
    if (!beingDragged(c)) return c
    return { ...c, ...(drag!.group ? shifted(c, drag!) : { start: drag!.span.start, end: drag!.span.end }) }
  })
  const inRange = (b: Span) => b.start < last && b.end > first
  const goalKey = (id: string) => `goal:${id}`
  const weekGoals = goalsInWeek(goals, weekDates).filter((g) => !beginsOn || g.goal.date >= beginsOn)
  const shownGoals = weekGoals.filter(inRange)
  // A cancelled class with another block over it hides outside Edit calendar; in Edit calendar it shows faint.
  const covered = coveredCancelled([
    ...items.map((c) => ({ id: c.key, day: c.weekday, start: c.start, end: c.end, cancelled: c.cancelled })),
    ...weekGoals.map((g) => ({ id: goalKey(g.goal.id), day: g.weekday, start: g.start, end: g.end }))
  ])
  const shown = items.filter((c) => inRange(c) && (editMode || !covered.has(c.key)))
  const hidden = items.filter((c) => !covered.has(c.key)).length - shown.filter((c) => !covered.has(c.key)).length + weekGoals.length - shownGoals.length
  const coveredShown = editMode && shown.some((c) => covered.has(c.key))
  const chosenItems = shown.filter((c) => selected.includes(c.key))
  selectedItems.current = chosenItems
  // The buttons sit on the last one of the selected blocks.
  const chosen = chosenItems[chosenItems.length - 1]
  const ghost = drag?.moved && drag.kind === 'preset' && drag.over ? drag.span : null
  const ghostColor = drag?.preset?.color ?? picked?.color
  /** A saved colour as it looks in the palette in use. */
  const colored = (color: string) => {
    const shown = blockColor(color, palette)
    return { '--block-color': shown, '--block-ink': blockInk(shown) }
  }
  const lanes = WEEKDAYS.map((_, weekday) =>
    layoutDay([
      ...shown.filter((c) => c.weekday === weekday).map((c) => ({ id: c.key, start: c.start, end: c.end })),
      ...shownGoals.filter((g) => g.weekday === weekday).map((g) => ({ id: goalKey(g.goal.id), start: g.start, end: g.end }))
    ])
  )
  const alertColor = goalColor(palette)
  const alertStyle = { '--block-color': alertColor, '--block-ink': blockInk(alertColor) }

  const position = (b: Span, lane = 0, count = 1) =>
    ({
      '--block-day': b.weekday + lane / count,
      '--block-width': 1 / count,
      '--block-top': (Math.max(b.start, first) - first) / 60,
      '--block-height': (Math.min(b.end, last) - Math.max(b.start, first)) / 60
    }) as React.CSSProperties

  return (
    <section
      className="card week-card week-frame"
      onContextMenu={(e) => {
        if (!editMode || (e.target as Element).closest('.dialog-backdrop')) return
        e.preventDefault()
        setMoveMode((moveMode + 1) % MOVE_MODES.length)
      }}
    >
      <div className="week-head">
        <div className="week-nav" data-tour="week-nav">
          <button className="icon-btn" onClick={() => goToWeek(weeksFromNow - 1)} title="Previous week" aria-label="Previous week">
            <BackIcon />
          </button>
          <button className="icon-btn" onClick={() => goToWeek(weeksFromNow + 1)} title="Next week" aria-label="Next week">
            <ForwardIcon />
          </button>
          <div>
            <h2>{weekTitle(weeksFromNow)}</h2>
            <p className="helper">{weekLabel(days)}</p>
          </div>
          {weeksFromNow !== 0 && (
            <button className="btn btn-small" onClick={() => goToWeek(0)}>
              Back to this week
            </button>
          )}
        </div>
        {goalsToShow(goals, today).length > 0 && (
          <div className="week-goals" data-tour="goal-pills">
            {goalsToShow(goals, today).map((goal) => (
              <button key={goal.id} className={`goal-pill${goal.highPriority ? ' high' : ''}`} onClick={() => setSettingGoals(true)} title={[dayLabel(goal.date, now), goalTimeText(goal)].filter(Boolean).join(', ')}>
                {goal.title}
                <strong>{daysLeftText(goal.date, today)}</strong>
              </button>
            ))}
          </div>
        )}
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
                Goals
              </button>
            </>
          )}
          {!editMode && (
            <button className="btn week-days-off" onClick={onShowZen} title="Just one day, in a quiet scene" data-tour="zen-button">
              Zen
            </button>
          )}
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
      {editMode ? <Tour id="calendarEdit" /> : <Tour id="calendar" />}
      <div className="week-scroll" data-tour="week-grid">
        <div
          ref={week}
          className={`week${picked ? ' placing' : ''}${editMode ? '' : ' viewing'}`}
          style={{ '--week-hours': hours.length - 1 } as React.CSSProperties}
        >
          <span className="week-corner" />
          {days.map((day) => (
            <div key={dayKey(day)} className={`week-day${dayKey(day) === today ? ' today' : ''}${beginsOn && dayKey(day) < beginsOn ? ' blank' : ''}`}>
              <span className="week-day-name">{day.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
              <span className="week-day-number">{day.getDate()}</span>
            </div>
          ))}
          <div className="week-hours">
            {hours.map((hour, i) => (
              <span key={hour} className="week-hour" style={{ '--week-row': i } as React.CSSProperties}>
                {hourLabel(hour)}
              </span>
            ))}
          </div>
          {days.map((day, weekday) => (
            <div key={dayKey(day)} className={`week-column${dayKey(day) === today ? ' today' : ''}${daysOff.includes(weekday) ? ' off' : ''}`} style={{ gridColumn: weekday + 2 }} onPointerDown={editMode && weekday >= blankDays ? (e) => pressColumn(e, weekday) : undefined} />
          ))}
          <div className="week-blocks">
            {pastDays > 0 && <div className="week-past" style={{ '--block-day': 0, '--block-width': pastDays, '--block-height': hours.length - 1 } as React.CSSProperties} />}
            {todayShown && minuteNow > first && (
              <div className="week-past" style={{ '--block-day': pastDays, '--block-width': 1, '--block-height': (Math.min(minuteNow, last) - first) / 60 } as React.CSSProperties} />
            )}
            {blankDays > 0 && (
              <div className={`week-before${blankDays < 7 ? ' edge' : ''}`} style={{ '--block-width': blankDays, '--block-height': hours.length - 1 } as React.CSSProperties}>
                {blankDays > 1 && <span>Your calendar starts on {dayLabel(beginsOn!, now).replace(/^(Today|Tomorrow), /, '')}</span>}
              </div>
            )}
            {shown.map((item) => {
              const { block } = item
              const { lane, lanes: count } = lanes[item.weekday].get(item.key) ?? { lane: 0, lanes: 1 }
              const isCovered = covered.has(item.key)
              const note = isCovered ? 'cancelled · hides after editing' : item.cancelled ? 'cancelled' : block.date ? 'once' : null
              const circle = !item.cancelled && countsAsLesson(block, presets)
              return (
                <div
                  key={item.key}
                  className={`block${circle ? ' has-circle' : ''}${block.date ? ' one-time' : ''}${isCovered ? ' covered' : ''}${item.cancelled ? ' cancelled' : hasPassed(weekDates[item.weekday], item.end, today, minuteNow) ? ' past' : ''}${selected.includes(item.key) ? ' selected' : ''}${beingDragged(item) ? ' dragging' : ''}`}
                  style={{ ...position(item, lane, count), ...colored(colorOf(block)) } as React.CSSProperties}
                  data-key={item.key}
                  data-tour="block"
                  role="button"
                  tabIndex={0}
                  title={`${classTitle(block.title, shownTopic(item))}, ${timeLabel(item.start)}–${timeLabel(item.end)}${note ? `, ${note}` : ''}`}
                  onPointerDown={editMode ? (e) => pressBlock(e, item, 'move') : undefined}
                  onClick={editMode ? undefined : () => setDetails(item)}
                  onDoubleClick={editMode ? () => setEditing({ draft: block, item }) : undefined}
                  onKeyDown={(e) => e.key === 'Enter' && (editMode ? setEditing({ draft: block, item }) : setDetails(item))}
                >
                  {editMode && !item.cancelled && <span className="block-edge block-edge-start" onPointerDown={(e) => pressBlock(e, item, 'resize-start')} />}
                  <div className="block-body">
                    <span className="block-title">{classTitle(blockName(block), shownTopic(item))}</span>
                    <span className="block-time">
                      {timeLabel(item.start)}–{timeLabel(item.end)}
                      {item.link && (
                        <span className="block-link-mark" title="Has a link">
                          <LinkIcon />
                        </span>
                      )}
                      {note && <span className="block-note"> · {note}</span>}
                    </span>
                  </div>
                  {editMode && !item.cancelled && <span className="block-edge block-edge-end" onPointerDown={(e) => pressBlock(e, item, 'resize-end')} />}
                  {circle && <ProgressCircle progress={item} name={classTitle(block.title, shownTopic(item))} onClick={() => changeClasses(advanceClass(classes, item, new Date().toISOString()))} />}
                </div>
              )
            })}
            {shownGoals.map((span) => {
              const { goal } = span
              const { lane, lanes: count } = lanes[span.weekday].get(goalKey(goal.id)) ?? { lane: 0, lanes: 1 }
              return (
                <div
                  key={goal.id}
                  className={`block one-time goal${hasPassed(goal.date, span.end, today, minuteNow) ? ' past' : ''}`}
                  style={{ ...position(span, lane, count), ...alertStyle } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  title={`${goal.title}, ${goalTimeText(goal)}, ${daysLeftText(goal.date, today)}`}
                  onClick={() => setSettingGoals(true)}
                  onKeyDown={(e) => e.key === 'Enter' && setSettingGoals(true)}
                >
                  <div className="block-body">
                    <span className="block-title">! {goal.title}</span>
                    <span className="block-time">{goalTimeText(goal)}</span>
                  </div>
                </div>
              )
            })}
            {nowShown && (
              <div className="week-now" style={{ '--block-day': pastDays, '--block-top': (minuteNow - first) / 60 } as React.CSSProperties}>
                <span className="week-now-time">{timeLabel(minuteNow)}</span>
                <span className="week-now-dot" />
              </div>
            )}
            {chosen && !drag?.moved && (
              <div className="block-actions" style={position(chosen, lanes[chosen.weekday].get(chosen.key)?.lane, lanes[chosen.weekday].get(chosen.key)?.lanes)}>
                {chosenItems.length === 1 && (
                  <button className="icon-btn icon-btn-small" onClick={() => setEditing({ draft: chosen.block, item: chosen })} title="Edit" aria-label={`Edit ${chosen.block.title}`}>
                    <PencilIcon />
                  </button>
                )}
                {chosenItems.some((c) => c.cancelled) && (
                  <button
                    className="icon-btn icon-btn-small"
                    onClick={() => changeClasses(chosenItems.filter((c) => c.cancelled).reduce((records, c) => changeClass(records, c.block.id, c.date, { cancelled: false }), classes))}
                    title="Bring back (un-cancel)"
                    aria-label={chosenItems.length === 1 ? `Bring back ${chosen.block.title}` : 'Bring back the cancelled classes'}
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
                  <span className="block-title">{blockName(drag.preset)}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {drag?.kind === 'select' && drag.moved && (
        <div
          className="week-marquee"
          style={{ left: Math.min(drag.x, drag.mouseX!), top: Math.min(drag.y, drag.mouseY!), width: Math.abs(drag.mouseX! - drag.x), height: Math.abs(drag.mouseY! - drag.y) }}
        />
      )}
      {drag?.kind === 'preset' && drag.moved && !drag.over && (
        <span className="preset-chip preset-floating" style={{ left: drag.mouseX, top: drag.mouseY }}>
          {drag.preset!.emoji} {drag.preset!.title}
        </span>
      )}
      {editMode && (
        <div className="week-foot">
          <p className="week-mode" role="status" data-tour="move-mode">
            <strong>
              {moveMode + 1}. {MOVE_MODES[moveMode].name}
            </strong>
            <span>{MOVE_MODES[moveMode].text}</span>
            <span className="week-mode-hint">Right-click to switch</span>
          </p>
          <button className="btn btn-small week-plan" onClick={() => setMovingPlan(true)} data-tour="plan-file">
            Plan file
          </button>
        </div>
      )}
      <TestClock now={now} latitude={latitude} />
      {coveredShown && <p className="helper">Faint cancelled classes have another block over them. They hide when you click Done editing; open one to bring it back.</p>}
      {hidden > 0 && <p className="helper">{hidden === 1 ? '1 block is' : `${hidden} blocks are`} outside this time range this week.</p>}
      {editing && (
        <BlockDialog
          draft={{ ...editing.draft, countsAsLesson: countsAsLesson(editing.draft, presets) }}
          item={editing.item}
          tagged={presetColors.has(editing.draft.title)}
          weekDates={weekDates}
          daysOff={daysOff}
          goals={goals}
          reach={(count) => (editing.item ? classesFrom(editing.item.block, classes, daysOff, editing.item.date, count) : [])}
          onClose={() => setEditing(null)}
          onSave={save}
          blocks={data.blocks}
          records={classes}
          onDelete={() => {
            setDeleting(editing.item!)
            setEditing(null)
          }}
          onCancelClass={(cancelled) => {
            changeClasses(changeClass(classes, editing.item!.block.id, editing.item!.date, { cancelled }))
            setEditing(null)
          }}
          onMoveClass={() => {
            setMoving(editing.item!)
            setEditing(null)
          }}
          onPutBack={() => {
            changeClasses(changeClass(classes, editing.item!.block.id, editing.item!.date, { movedTo: undefined }))
            setEditing(null)
          }}
        />
      )}
      {moving && (
        <MoveClassDialog
          item={moving}
          onClose={() => setMoving(null)}
          onMove={(to: MovedClass) => {
            changeClasses(moveClass(classes, moving.block, moving.date, to))
            setMoving(null)
          }}
        />
      )}
      {movingPlan && <PlanDialog presets={data.presets} onImported={onPlanImported} onClose={() => setMovingPlan(false)} />}
      {settingDaysOff && <DaysOffDialog daysOff={daysOff} onChange={onDaysOffChange} onClose={() => setSettingDaysOff(false)} />}
      {details && <ClassDetails item={details} title={blockName(details.block)} daysOff={daysOff} marked={countsAsLesson(details.block, presets)} now={now} onClose={() => setDetails(null)} />}
      {settingGoals && (
        <GoalsDialog
          goals={goals}
          today={today}
          readOnly={!editMode}
          blocksEndingAt={(goal) => data.blocks.filter((b) => b.schedule?.untilGoal === goal.id).length}
          onSave={saveGoal}
          onDelete={deleteGoal}
          onImport={importGoals}
          onClearAll={clearGoals}
          onClose={() => setSettingGoals(false)}
        />
      )}
      {deleting && (
        <ConfirmDelete
          title="Delete this block?"
          text={deleteText(deleting, now)}
          deleteLabel={deleting.block.date ? 'Delete' : 'All classes'}
          onClose={() => setDeleting(null)}
          onOnlyThis={
            deleting.block.date || deleting.cancelled
              ? undefined
              : () => {
                  changeClasses(changeClass(classes, deleting.block.id, deleting.date, { cancelled: true }))
                  setDeleting(null)
                }
          }
          onDelete={() => {
            deleteSeries([deleting])
            setDeleting(null)
            setSelected([])
          }}
        />
      )}
      {clearing && (
        <ConfirmDelete
          title="Clear the whole calendar?"
          text={`All ${data.blocks.length === 1 ? '1 block' : `${data.blocks.length} blocks`} will be removed from every week, with their cancelled and moved classes. Your presets and goals stay. This can’t be undone.`}
          deleteLabel="Clear calendar"
          onClose={() => setClearing(false)}
          onDelete={() => {
            change({ ...data, blocks: [] })
            changeClasses([])
            setClearing(false)
            setSelected([])
          }}
        />
      )}
      {deletingMany && (
        <ConfirmDelete
          title={`Delete ${deletingMany.length} blocks?`}
          text={deleteManyText(deletingMany)}
          deleteLabel={deletingMany.some((c) => !c.block.date) ? 'All classes' : 'Delete'}
          onlyLabel="Only these classes"
          onClose={() => setDeletingMany(null)}
          onOnlyThis={
            deletingMany.some((c) => !c.block.date && !c.cancelled)
              ? () => {
                  const gone = new Set(deletingMany.filter((c) => c.block.date).map((c) => c.block.id))
                  const cancelled = deletingMany.filter((c) => !c.block.date).reduce((records, c) => changeClass(records, c.block.id, c.date, { cancelled: true }), classes)
                  change({ ...data, blocks: data.blocks.filter((b) => !gone.has(b.id)) })
                  changeClasses(cancelled.filter((c) => !gone.has(c.blockId)))
                  setDeletingMany(null)
                  setSelected([])
                }
              : undefined
          }
          onDelete={() => {
            deleteSeries(deletingMany)
            setDeletingMany(null)
            setSelected([])
          }}
        />
      )}
      {choosingPalette && <PaletteDialog palette={palette} tags={[...presets, ...loose]} onChange={onPaletteChange} onTagColor={setTagColor} onClose={() => setChoosingPalette(false)} />}
      {editingPreset !== undefined && (
        <PresetDialog
          preset={editingPreset ?? undefined}
          palette={palette}
          onClose={() => setEditingPreset(undefined)}
          onSave={(preset) => {
            const same = presets.find((p) => p.title === preset.title)
            savePreset(editingPreset ? preset : { ...preset, id: same?.id ?? preset.id }, editingPreset?.title ?? preset.title)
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
            const ids = new Set(changingPresets.map((p) => p.id))
            change({ ...data, presets: data.presets.map((p) => (ids.has(p.id) ? applyChange(p, changes) : p)) })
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
            // Their blocks keep the colour the preset gave them.
            const gone = new Map(deletingPresets.map((p) => [p.title, p.color]))
            const ids = new Set(deletingPresets.map((p) => p.id))
            change({ ...data, blocks: data.blocks.map((b) => (gone.has(b.title) ? { ...b, color: gone.get(b.title)! } : b)), presets: data.presets.filter((p) => !ids.has(p.id)) })
            if (picked && ids.has(picked.id)) setPicked(null)
            setDeletingPresets(null)
          }}
        />
      )}
      {choosingStarter && (
        <StarterDialog
          hasPresets={data.presets.length > 0}
          palette={palette}
          onApply={(chosen, replaceOrAdd) => {
            applyPresets(chosen, replaceOrAdd)
            setChoosingStarter(false)
          }}
          onClose={() => setChoosingStarter(false)}
        />
      )}
      {importingPresets && (
        <ImportPresetsDialog
          presets={importingPresets}
          hasPresets={data.presets.length > 0}
          onApply={(replaceOrAdd) => {
            applyPresets(importingPresets, replaceOrAdd)
            setImportingPresets(null)
          }}
          onClose={() => setImportingPresets(null)}
        />
      )}
      {presetNote && <Toast text={presetNote.text} error={presetNote.error} />}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}

/** Where a class ends up when the block being dragged has gone where `span` says. */
function shifted(c: CalendarClass, { item, span }: Drag): Span {
  const minutes = span.start - item!.start
  // Another class of a moved block can go past the end of the week: it comes back at the start.
  return { weekday: (c.weekday + span.weekday - item!.weekday + 7) % 7, start: c.start + minutes, end: c.end + minutes }
}

/** Said wherever a class gets cancelled, so nobody deletes a whole block just to clear its slot. */
export const COVER_TIP = 'To use its time for something else, put another block over it: the crossed-out class then hides by itself.'

function deleteText({ block, shownOn, cancelled }: CalendarClass, now: Date): string {
  if (block.date) return `“${block.title}” on ${dayLabel(block.date, now)} will be removed. This can’t be undone.`
  const all = `All classes removes “${block.title}” from every week, and can’t be undone.`
  return cancelled ? all : `Only this class cancels ${dayLabel(shownOn, now)}: it stays crossed out and can be brought back. ${COVER_TIP} ${all}`
}

function deleteManyText(items: CalendarClass[]): string {
  if (items.every((c) => c.block.date)) return 'These one-time blocks will be removed. This can’t be undone.'
  const all = 'All classes removes these blocks from every week, and can’t be undone.'
  if (items.every((c) => c.block.date || c.cancelled)) return all
  const once = items.some((c) => c.block.date) ? ' One-time blocks among them are removed.' : ''
  return `Only these classes cancels the selected classes: they stay crossed out and can be brought back. ${COVER_TIP}${once} ${all}`
}

/** What a block placed from a preset starts with. */
function fromPreset({ title, emoji, color, countsAsLesson }: BlockPreset) {
  return { title, emoji, color, countsAsLesson: countsAsLesson !== false }
}

/** History: Mini test 1 */
export const classTitle = (name: string, topic?: string): string => (topic ? `${name}: ${topic}` : name)

/** The emoji stays on the same line as the start of the name. */
export function blockName({ emoji, title }: { emoji: string; title: string }): string {
  return emoji ? `${emoji} ${title}` : title
}

function ConfirmDelete({
  title,
  text,
  deleteLabel = 'Delete',
  onlyLabel = 'Only this class',
  onClose,
  onOnlyThis,
  onDelete
}: {
  title: string
  text: string
  deleteLabel?: string
  onlyLabel?: string
  onClose: () => void
  /** Offers the smaller choice, which Enter then picks. */
  onOnlyThis?: () => void
  onDelete: () => void
}) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="helper">{text}</p>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        {onOnlyThis && (
          <button className="btn" onClick={onOnlyThis} autoFocus>
            {onlyLabel}
          </button>
        )}
        <button className="btn btn-primary" onClick={onDelete} autoFocus={deleteLabel === 'Delete'}>
          {deleteLabel}
        </button>
      </div>
    </Dialog>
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
