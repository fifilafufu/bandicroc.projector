import { breaksIn, timeLabel } from '../../shared/blocks'
import type { BlockBreak } from '../../shared/types'

/** The breaks of a block for its tooltip: ", Lunch 13:45–14:30", since a short band has no room for its text. */
export function breaksText(breaks: BlockBreak[] | undefined, start: number, end: number): string {
  return breaksIn(breaks, start, end)
    .map((b) => `, ${b.title || 'Break'} ${timeLabel(b.start)}–${timeLabel(b.end)}`)
    .join('')
}

/** A block shown as a break inside this one (`asBreak`): its own name and emoji, and a click opens it. */
export interface InsideBlock {
  key: string
  name: string
  emoji: string
  start: number
  end: number
  /** Only a guide to what goes on then (`guide`): its time stays part of the longer block. */
  guide?: boolean
  onOpen: () => void
  /** Edit calendar: a press here moves or selects it like any block, and a double-click opens it. */
  onPress?: (e: React.PointerEvent) => void
  selected?: boolean
}

/**
 * The breaks inside a block, as bands in a shade of its colour at their place in it, with their name and time when
 * there's room; blocks shown as a break inside it (`inside`) the same, with their emoji instead of the pause mark.
 */
export function BreakBands({
  breaks,
  start,
  end,
  inside = [],
  nowAt
}: {
  breaks?: BlockBreak[]
  start: number
  end: number
  inside?: InsideBlock[]
  /** The now line's minute while the block is part over (Infinity once it has ended): each band greys down to it. */
  nowAt?: number
}) {
  const shown = breaksIn(breaks, start, end)
  if (shown.length === 0 && inside.length === 0) return null
  const length = end - start
  // How far down a band is over, as --passed (0% to 100%), so it greys with its block (.block-break in components.css).
  const passed = (from: number, to: number) => (nowAt === undefined || nowAt <= from ? 0 : to <= from || nowAt >= to ? 100 : ((nowAt - from) / (to - from)) * 100)
  // The block is 2px shorter than its time (the gap to the next block), so its full time is 100% + 2px: a band takes its
  // own minutes of that, less the same 2px, and so is as tall as a block of its length would be, in a short block or a long one.
  const share = (minutes: number) => `${(minutes / length) * 100}% + ${(minutes / length) * 2}px`
  const place = (from: number, to: number) =>
    ({ top: `calc(${share(from - start)})`, height: `calc(${share(to - from)} - 2px)`, '--passed': `${passed(from, to)}%` }) as React.CSSProperties
  return (
    <>
      {shown.map((b) => (
        <span
          key={`${b.start}-${b.title}`}
          className="block-break"
          style={place(b.start, b.end)}
          title={`${b.title || 'Break'}, ${timeLabel(b.start)}–${timeLabel(b.end)}`}
        >
          <span className="block-break-label">
            <span className="block-break-head">
              <span className="block-break-name">{b.title || 'Break'}</span>
            </span>{' '}
            <span className="block-break-time">
              {timeLabel(b.start)}–{timeLabel(b.end)}
            </span>
          </span>
        </span>
      ))}
      {inside.map((b) => (
        <span
          key={b.key}
          className={`block-break block-break-block${b.selected ? ' selected' : ''}`}
          style={place(b.start, b.end)}
          data-key={b.key}
          role="button"
          tabIndex={0}
          title={`${b.name}, ${timeLabel(b.start)}–${timeLabel(b.end)}. ${b.onPress ? 'Drag to move it, double-click to edit it.' : 'Click to open it.'}`}
          // Its own block: a press here never drags or opens the block around it, only this one.
          onPointerDown={(e) => {
            e.stopPropagation()
            b.onPress?.(e)
          }}
          onDoubleClick={(e) => {
            e.stopPropagation()
            if (b.onPress) b.onOpen()
          }}
          onClick={(e) => {
            e.stopPropagation()
            if (!b.onPress) b.onOpen()
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.stopPropagation()
            b.onOpen()
          }}
        >
          <span className="block-break-label">
            <span className="block-break-head">
              {b.emoji && <span aria-hidden="true">{b.emoji}</span>}
              <span className="block-break-name">{b.name}</span>
            </span>{' '}
            <span className="block-break-time">
              {timeLabel(b.start)}–{timeLabel(b.end)}
            </span>
          </span>
        </span>
      ))}
    </>
  )
}
