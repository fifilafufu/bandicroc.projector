import { useEffect, useRef, useState } from 'react'
import { BLOCK_COLORS, clamp, layoutDay, SNAP_MINUTES, snapMinutes, timeLabel } from '../../shared/blocks'
import { changeClass, classesInWeek, moveClass, type CalendarClass } from '../../shared/classes'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { BlockPreset, MovedClass, TimeBlock } from '../../shared/types'
import { addWeeks, hourLabel, hourMarks, weekDays, weekLabel, weekTitle } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { BackIcon, ForwardIcon } from '../components/icons'
import { Toast } from '../components/Toast'
import { BlockDialog, WEEKDAYS, type BlockDraft } from './BlockDialog'
import { DaysOffDialog } from './DaysOffDialog'
import { MoveClassDialog } from './MoveClassDialog'
import { PresetBar } from './PresetBar'
import { useBlocks } from './useBlocks'

const ALL_HOURS = hourMarks(0, 24)
/** Further than this and a press is a drag, not a click. */
const DRAG_PIXELS = 4
const NEW_BLOCK_MINUTES = 60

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
  kind: 'create' | 'move' | 'resize-start' | 'resize-end' | 'preset'
  /** The class being moved or resized. */
  item?: CalendarClass
  /** The preset being dragged onto the grid. */
  preset?: BlockPreset
  /** The mouse is over the grid. */
  over?: boolean
  /** Where the mouse is now. */
  mouseX?: number
  mouseY?: number
  /** Where the press began: the minute, for 'create'; how far into the block, for 'move'. */
  anchor: number
  x: number
  y: number
  moved: boolean
  span: Span
}

/** One week, starting with the one that has today in it, one row per hour of `range`. Empty time is free time. */
export function WeekGrid({
  range,
  onRangeChange,
  daysOff,
  onDaysOffChange
}: {
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
}) {
  const { data, change, classes, changeClasses, failed } = useBlocks()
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
  const [deleting, setDeleting] = useState<TimeBlock | null>(null)
  const [deletingPreset, setDeletingPreset] = useState<BlockPreset | null>(null)
  const week = useRef<HTMLDivElement>(null)
  // A drag that started on a preset ends in a click on it, which must not pick it.
  const skipClick = useRef(false)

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

  const now = new Date()
  const days = weekDays(addWeeks(now, weeksFromNow))
  const weekDates = days.map(dayKey)
  const today = dayKey(now)
  const hours = hourMarks(range.start, range.end)
  const first = range.start * 60
  const last = range.end * 60

  /** The day and minute under the mouse. */
  function pointAt(e: React.PointerEvent) {
    const columns = [...week.current!.querySelectorAll('.week-column')].map((c) => c.getBoundingClientRect())
    const found = columns.findIndex((c) => e.clientX < c.right)
    const weekday = found < 0 ? columns.length - 1 : found
    const { top, height, bottom } = columns[weekday]
    const over = e.clientX >= columns[0].left && e.clientX <= columns[columns.length - 1].right && e.clientY >= top && e.clientY <= bottom
    return { weekday, over, minute: first + ((e.clientY - top) / height) * (last - first) }
  }

  function press(e: React.PointerEvent, next: Pick<Drag, 'kind' | 'item' | 'preset' | 'anchor' | 'span'>) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ ...next, x: e.clientX, y: e.clientY, moved: false })
  }

  function pressColumn(e: React.PointerEvent, weekday: number) {
    const minute = clamp(Math.floor(pointAt(e).minute / SNAP_MINUTES) * SNAP_MINUTES, first, last - SNAP_MINUTES)
    press(e, { kind: 'create', anchor: minute, span: { weekday, start: minute, end: minute + SNAP_MINUTES } })
  }

  function pressBlock(e: React.PointerEvent, item: CalendarClass, kind: Drag['kind']) {
    press(e, { kind, item, anchor: pointAt(e).minute - item.start, span: { weekday: item.weekday, start: item.start, end: item.end } })
  }

  function pressPreset(e: React.PointerEvent, preset: BlockPreset) {
    skipClick.current = false
    press(e, { kind: 'preset', preset, anchor: 0, span: { weekday: 0, start: first, end: first } })
  }

  function onPointerMove(e: React.PointerEvent) {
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
        case 'create': {
          const at = clamp(snapMinutes(minute), first, last)
          const start = Math.min(anchor, at)
          return { ...span, start, end: Math.max(anchor, at, start + SNAP_MINUTES) }
        }
        case 'move': {
          const start = clamp(snapMinutes(minute - anchor), first, last - length)
          return { weekday, start, end: start + length }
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
  }

  function onPointerUp() {
    const drag = liveDrag.current
    if (!drag || !data) return
    setDrag(null)
    if (drag.kind === 'preset') dropPreset(drag)
    else if (drag.kind === 'create') place(drag)
    else if (!drag.moved) setEditing({ draft: drag.item!.block, item: drag.item })
    else if (movesAlone(drag.item!)) changeClasses(moveClass(classes, drag.item!.block, drag.item!.date, { date: weekDates[drag.span.weekday], start: drag.span.start, end: drag.span.end }))
    else change({ ...data, blocks: data.blocks.map((b) => (b.id === drag.item!.block.id ? movedTo(b, drag.span) : b)) })
  }

  /** Dragging a class of a schedule moves that class only. A plain weekly block moves in every week. */
  function movesAlone({ block, moved }: CalendarClass): boolean {
    return !block.date && (block.schedule !== undefined || moved)
  }

  /** A one-time block dragged to another day takes that day's date. */
  function movedTo(block: TimeBlock, span: Span): TimeBlock {
    return { ...block, ...span, ...(block.date && { date: weekDates[span.weekday] }) }
  }

  function dropPreset({ preset, moved, over, span }: Drag) {
    skipClick.current = moved
    if (moved && over) add({ title: preset!.title, emoji: preset!.emoji, color: preset!.color, ...span })
  }

  /** A click makes a block of the usual length; a drag makes one of the length dragged. */
  function place({ moved, span }: Drag) {
    const length = picked?.minutes ?? NEW_BLOCK_MINUTES
    const start = moved ? span.start : clamp(span.start, first, last - length)
    const at = { weekday: span.weekday, start, end: moved ? span.end : Math.min(start + length, last) }
    if (picked) add({ title: picked.title, emoji: picked.emoji, color: picked.color, ...at })
    else setEditing({ draft: { title: '', emoji: '', color: BLOCK_COLORS.colourful[4], ...at } })
  }

  function add(block: Omit<TimeBlock, 'id'>) {
    change({ ...data!, blocks: [...data!.blocks, { ...block, id: crypto.randomUUID() }] })
  }

  function save(draft: BlockDraft, asPreset: boolean) {
    const block = { ...draft, id: draft.id ?? crypto.randomUUID() }
    const blocks = draft.id ? data!.blocks.map((b) => (b.id === draft.id ? block : b)) : [...data!.blocks, block]
    const preset = { id: crypto.randomUUID(), title: block.title, emoji: block.emoji, color: block.color, minutes: block.end - block.start }
    change({ blocks, presets: asPreset ? [...data!.presets.filter((p) => p.title !== block.title), preset] : data!.presets })
    setEditing(null)
  }

  if (!data) return null

  // Classes as they look right now, with the one being dragged where the mouse has it.
  const items = classesInWeek(data.blocks, classes, daysOff, weekDates).map((c) => (drag?.moved && drag.item?.key === c.key ? { ...c, ...drag.span } : c))
  const inRange = (b: Span) => b.start < last && b.end > first
  const shown = items.filter(inRange)
  const hidden = items.length - shown.length
  const ghost = drag?.moved && (drag.kind === 'create' || (drag.kind === 'preset' && drag.over)) ? drag.span : null
  const ghostColor = drag?.preset?.color ?? picked?.color ?? 'var(--accent)'
  const lanes = WEEKDAYS.map((_, weekday) => layoutDay(shown.filter((c) => c.weekday === weekday).map((c) => ({ id: c.key, start: c.start, end: c.end }))))

  const position = (b: Span, lane = 0, count = 1) =>
    ({
      '--block-day': b.weekday + lane / count,
      '--block-width': 1 / count,
      '--block-top': (Math.max(b.start, first) - first) / 60,
      '--block-height': (Math.min(b.end, last) - Math.max(b.start, first)) / 60
    }) as React.CSSProperties

  return (
    <section className="card" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => setDrag(null)}>
      <div className="week-head">
        <div className="week-nav">
          <button className="icon-btn" onClick={() => setWeeksFromNow(weeksFromNow - 1)} title="Previous week" aria-label="Previous week">
            <BackIcon />
          </button>
          <button className="icon-btn" onClick={() => setWeeksFromNow(weeksFromNow + 1)} title="Next week" aria-label="Next week">
            <ForwardIcon />
          </button>
          <div>
            <h2>{weekTitle(weeksFromNow)}</h2>
            <p className="helper">{weekLabel(days)}</p>
          </div>
          {weeksFromNow !== 0 && (
            <button className="btn btn-small" onClick={() => setWeeksFromNow(0)}>
              Back to this week
            </button>
          )}
        </div>
        <div className="week-range">
          <label className="lesson-field">
            <span className="field-label">From</span>
            <HourSelect value={range.start} hours={ALL_HOURS.filter((h) => h < range.end)} onChange={(start) => onRangeChange({ ...range, start })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">To</span>
            <HourSelect value={range.end} hours={ALL_HOURS.filter((h) => h > range.start)} onChange={(end) => onRangeChange({ ...range, end })} />
          </label>
          <button className="btn week-days-off" onClick={() => setSettingDaysOff(true)}>
            Days off
          </button>
        </div>
      </div>
      <PresetBar
        saved={data.presets}
        picked={picked}
        onPick={(preset) => {
          if (!skipClick.current) setPicked(preset)
          skipClick.current = false
        }}
        onPress={pressPreset}
        onDelete={setDeletingPreset}
      />
      <div className="week-scroll">
        <div
          ref={week}
          className={`week${picked ? ' placing' : ''}`}
          style={{ '--week-hours': hours.length - 1 } as React.CSSProperties}
        >
          <span />
          {days.map((day) => (
            <div key={dayKey(day)} className={`week-day${dayKey(day) === today ? ' today' : ''}`}>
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
            <div key={dayKey(day)} className={`week-column${dayKey(day) === today ? ' today' : ''}${daysOff.includes(weekday) ? ' off' : ''}`} style={{ gridColumn: weekday + 2 }} onPointerDown={(e) => pressColumn(e, weekday)} />
          ))}
          <div className="week-blocks">
            {shown.map((item) => {
              const { block } = item
              const { lane, lanes: count } = lanes[item.weekday].get(item.key) ?? { lane: 0, lanes: 1 }
              const note = item.cancelled ? 'cancelled' : item.moved ? 'moved' : block.date ? 'once' : null
              return (
                <div
                  key={item.key}
                  className={`block${block.date ? ' one-time' : ''}${item.cancelled ? ' cancelled' : ''}${drag?.moved && drag.item?.key === item.key ? ' dragging' : ''}`}
                  style={{ ...position(item, lane, count), '--block-color': block.color } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  title={`${block.title}, ${timeLabel(item.start)}–${timeLabel(item.end)}${note ? `, ${note}` : ''}`}
                  onPointerDown={(e) => pressBlock(e, item, 'move')}
                  onKeyDown={(e) => e.key === 'Enter' && setEditing({ draft: block, item })}
                >
                  {!item.cancelled && <span className="block-edge block-edge-start" onPointerDown={(e) => pressBlock(e, item, 'resize-start')} />}
                  <span className="block-title">{blockName(block)}</span>
                  <span className="block-time">
                    {timeLabel(item.start)}–{timeLabel(item.end)}
                    {note && ` · ${note}`}
                  </span>
                  {!item.cancelled && <span className="block-edge block-edge-end" onPointerDown={(e) => pressBlock(e, item, 'resize-end')} />}
                </div>
              )
            })}
            {ghost && (
              <div className="block block-ghost" style={{ ...position(ghost), '--block-color': ghostColor } as React.CSSProperties}>
                {drag?.preset && (
                  <span className="block-title">{blockName(drag.preset)}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {drag?.kind === 'preset' && drag.moved && !drag.over && (
        <span className="preset-chip preset-floating" style={{ left: drag.mouseX, top: drag.mouseY }}>
          {drag.preset!.emoji} {drag.preset!.title}
        </span>
      )}
      {hidden > 0 && <p className="helper">{hidden === 1 ? '1 block is' : `${hidden} blocks are`} outside this time range this week.</p>}
      {editing && (
        <BlockDialog
          draft={editing.draft}
          item={editing.item}
          weekDates={weekDates}
          daysOff={daysOff}
          onClose={() => setEditing(null)}
          onSave={save}
          onDelete={() => {
            setDeleting(editing.draft as TimeBlock)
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
      {settingDaysOff && <DaysOffDialog daysOff={daysOff} onChange={onDaysOffChange} onClose={() => setSettingDaysOff(false)} />}
      {deleting && (
        <ConfirmDelete
          title="Delete this block?"
          text={deleteText(deleting, now)}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            change({ ...data, blocks: data.blocks.filter((b) => b.id !== deleting.id) })
            changeClasses(classes.filter((c) => c.blockId !== deleting.id))
            setDeleting(null)
          }}
        />
      )}
      {deletingPreset && (
        <ConfirmDelete
          title="Delete this preset?"
          text={`The preset “${deletingPreset.title}” will be removed. Blocks already on the calendar stay.`}
          onClose={() => setDeletingPreset(null)}
          onDelete={() => {
            change({ ...data, presets: data.presets.filter((p) => p.id !== deletingPreset.id) })
            if (picked?.id === deletingPreset.id) setPicked(null)
            setDeletingPreset(null)
          }}
        />
      )}
      {failed && <Toast text="Couldn’t save your calendar" error />}
    </section>
  )
}

function deleteText(block: TimeBlock, now: Date): string {
  if (block.date) return `“${block.title}” on ${dayLabel(block.date, now)} will be removed. This can’t be undone.`
  if (block.schedule) return `“${block.title}” and all its classes will be removed. This can’t be undone.`
  return `“${block.title}” on ${WEEKDAYS[block.weekday]} will be removed from every week. This can’t be undone.`
}

/** The emoji stays on the same line as the start of the name. */
function blockName({ emoji, title }: { emoji: string; title: string }): string {
  return emoji ? `${emoji} ${title}` : title
}

function ConfirmDelete({ title, text, onClose, onDelete }: { title: string; text: string; onClose: () => void; onDelete: () => void }) {
  return (
    <Dialog title={title} onClose={onClose}>
      <p className="helper">{text}</p>
      <div className="dialog-actions">
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary" onClick={onDelete}>
          Delete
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
