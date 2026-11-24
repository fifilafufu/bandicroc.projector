import { useEffect, useRef, useState } from 'react'
import { clamp, DRAG_STEP, magnetEdge, magnetShift, shiftInside, snapMinutes } from '../../shared/blocks'
import type { CalendarClass } from '../../shared/classes'
import type { BlockPreset } from '../../shared/types'

/** Further than this and a press is a drag, not a click. */
const DRAG_PIXELS = 4
/** Up or down less than this on a drag that goes mostly sideways, a moved block keeps its time. */
const SIDEWAYS_PIXELS = 10
/** Up and down a drag may wander for each pixel it goes sideways and still count as sideways. */
const SIDEWAYS_SLOPE = 0.7

export interface Span {
  weekday: number
  start: number
  end: number
}

/** What a press on the grid is doing. `span` is where the block would end up. */
export interface Drag {
  kind: 'select' | 'move' | 'resize-start' | 'resize-end' | 'preset'
  /** The class being moved or resized; for 'select', the block a Ctrl or Shift press began on. */
  item?: CalendarClass
  /** For 'select': the blocks already selected, which the box adds to (Ctrl held). */
  keep?: string[]
  /** For 'select' begun on a block: Shift was held (a click selects the range up to it). */
  range?: boolean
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

export type Press = Pick<Drag, 'kind' | 'item' | 'group' | 'preset' | 'anchor' | 'span' | 'keep' | 'range'>

/** Where a class ends up when the block being dragged has gone where `span` says. */
export function shifted(c: CalendarClass, { item, span }: Drag): Span {
  const minutes = span.start - item!.start
  // Another class of a moved block can go past the end of the week: it comes back at the start.
  return { weekday: (c.weekday + span.weekday - item!.weekday + 7) % 7, start: c.start + minutes, end: c.end + minutes }
}

interface Options {
  week: React.RefObject<HTMLDivElement | null>
  /** The minutes the grid shows, from and to. */
  first: number
  last: number
  /** Days at the start of the week before the calendar starts: nothing can go there. */
  blankDays: number
  /** The weekday of each column, left to right (days off can be left out). */
  columnDays: number[]
  /** A box drag touches these blocks (their data-key). */
  onSelect: (keys: string[]) => void
  /** The press or drag is over. */
  onEnd: (drag: Drag) => void
  /** The starts and ends of the blocks on a weekday, leaving out these keys (the ones being dragged): a drag snaps to them. */
  edgesOn: (weekday: number, except: string[]) => number[]
}

/**
 * Pressing and dragging on the week: boxes to select, blocks to move or resize, presets to drop. A drag can end anywhere
 * in the window, so the window listens; the handlers always see the newest options.
 */
export function useWeekDrag(options: Options) {
  const latest = useRef(options)
  latest.current = options
  const [drag, showDrag] = useState<Drag | null>(null)
  // The drag as it is right now: the mouse can be faster than React draws.
  const live = useRef<Drag | null>(null)
  const setDrag = (next: Drag | null) => {
    live.current = next
    showDrag(next)
  }

  /** The day and minute under the mouse. */
  function pointAt(e: { clientX: number; clientY: number }) {
    const { week, first, last, blankDays, columnDays } = latest.current
    const columns = [...week.current!.querySelectorAll('.week-column')].map((c) => c.getBoundingClientRect())
    const found = columns.findIndex((c) => e.clientX < c.right)
    const column = found < 0 ? columns.length - 1 : found
    const weekday = columnDays[column] ?? column
    const { top, height, bottom } = columns[column]
    const over = weekday >= blankDays && e.clientX >= columns[0].left && e.clientX <= columns[columns.length - 1].right && e.clientY >= top && e.clientY <= bottom
    return { weekday, over, minute: first + ((e.clientY - top) / height) * (last - first) }
  }

  /** The keys of the blocks that touch the box between two points of the screen. */
  function blocksIn(x1: number, y1: number, x2: number, y2: number): string[] {
    const blocks = [...latest.current.week.current!.querySelectorAll<HTMLElement>('.block[data-key], .block-break-block[data-key]')]
    return blocks
      .filter((block) => {
        const r = block.getBoundingClientRect()
        return r.left < Math.max(x1, x2) && r.right > Math.min(x1, x2) && r.top < Math.max(y1, y2) && r.bottom > Math.min(y1, y2)
      })
      .map((block) => block.dataset.key!)
  }

  function press(e: React.PointerEvent, next: Press) {
    if (e.button !== 0) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ ...next, x: e.clientX, y: e.clientY, moved: false })
  }

  function onMove(e: PointerEvent) {
    const drag = live.current
    // A cancelled class stays where it is: it can only be opened (a box can still start on it).
    if (!drag || (drag.item?.cancelled && drag.kind !== 'select')) return
    const moved = drag.moved || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > DRAG_PIXELS
    if (!moved) return
    const { first, last, blankDays } = latest.current
    const { weekday, minute, over } = pointAt(e)
    const { span, anchor } = drag
    const next = (): Span => {
      switch (drag.kind) {
        case 'select':
          return span
        case 'move': {
          // A mostly sideways drag keeps the time, so a wobble doesn't move the block a few minutes. Within its own day
          // the further sideways it goes the more wobble is let through, so swapping sides with narrow blocks works by hand.
          const across = Math.abs(e.clientX - drag.x)
          const wobble = weekday === drag.item!.weekday ? Math.max(SIDEWAYS_PIXELS, across * SIDEWAYS_SLOPE) : SIDEWAYS_PIXELS
          const down = Math.abs(e.clientY - drag.y)
          // Only a drag that goes mostly sideways keeps its time through a small wobble; straight up or down, every
          // few pixels count, in 5-minute steps, so a block can be moved by just 5 minutes.
          const item = drag.item!
          let wanted = down < wobble && across > down ? 0 : snapMinutes(minute - anchor, DRAG_STEP) - item.start
          if (wanted !== 0) {
            // Close to another block's start or end, it snaps to touch it.
            wanted += magnetShift(item.start + wanted, item.end + wanted, latest.current.edgesOn(weekday, (drag.group ?? [item]).map((c) => c.key)))
          }
          const { days, minutes } = shiftInside(drag.group!, weekday - item.weekday, wanted, first, last, blankDays)
          return { weekday: item.weekday + days, start: item.start + minutes, end: item.end + minutes }
        }
        case 'resize-start': {
          const edges = latest.current.edgesOn(span.weekday, [drag.item!.key])
          return { ...span, start: clamp(magnetEdge(snapMinutes(minute, DRAG_STEP), edges), first, span.end - DRAG_STEP) }
        }
        case 'resize-end': {
          const edges = latest.current.edgesOn(span.weekday, [drag.item!.key])
          return { ...span, end: clamp(magnetEdge(snapMinutes(minute, DRAG_STEP), edges), span.start + DRAG_STEP, last) }
        }
        case 'preset': {
          // The block hangs from the mouse by its middle.
          const minutes = drag.preset!.minutes
          const snapped = snapMinutes(minute - minutes / 2, DRAG_STEP)
          const start = clamp(snapped + magnetShift(snapped, snapped + minutes, latest.current.edgesOn(weekday, [])), first, last - minutes)
          return { weekday, start, end: Math.min(start + minutes, last) }
        }
      }
    }
    setDrag({ ...drag, moved, over, mouseX: e.clientX, mouseY: e.clientY, span: next() })
    if (drag.kind === 'select') latest.current.onSelect([...new Set([...(drag.keep ?? []), ...blocksIn(drag.x, drag.y, e.clientX, e.clientY)])])
  }

  function onUp() {
    const drag = live.current
    if (!drag) return
    setDrag(null)
    latest.current.onEnd(drag)
  }

  const handlers = useRef({ onMove, onUp })
  handlers.current = { onMove, onUp }

  useEffect(() => {
    const move = (e: PointerEvent) => handlers.current.onMove(e)
    const up = () => handlers.current.onUp()
    const cancel = () => setDrag(null)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [])

  return { drag, press, pointAt }
}
