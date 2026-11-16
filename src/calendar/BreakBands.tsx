import { breaksIn, timeLabel } from '../../shared/blocks'
import type { BlockBreak } from '../../shared/types'

/** The breaks of a block for its tooltip: ", Lunch 13:45–14:30", since a short band has no room for its text. */
export function breaksText(breaks: BlockBreak[] | undefined, start: number, end: number): string {
  return breaksIn(breaks, start, end)
    .map((b) => `, ${b.title || 'Break'} ${timeLabel(b.start)}–${timeLabel(b.end)}`)
    .join('')
}

/** The breaks inside a block, as rounded bands in a shade of its colour at their place in it, with their name and time when there's room. */
export function BreakBands({ breaks, start, end }: { breaks?: BlockBreak[]; start: number; end: number }) {
  const shown = breaksIn(breaks, start, end)
  if (shown.length === 0) return null
  const length = end - start
  return (
    <>
      {shown.map((b) => (
        <span
          key={`${b.start}-${b.title}`}
          className="block-break"
          style={{ top: `${((b.start - start) / length) * 100}%`, height: `calc(${((b.end - b.start) / length) * 100}% - 2px)`, '--break-height': `calc(${((b.end - b.start) / length) * 100}cqh - 2px)` } as React.CSSProperties}
          title={`${b.title || 'Break'}, ${timeLabel(b.start)}–${timeLabel(b.end)}`}
        >
          <span className="block-break-label">
            <span className="block-break-name">{b.title || 'Break'}</span>{' '}
            <span className="block-break-time">
              {timeLabel(b.start)}–{timeLabel(b.end)}
            </span>
          </span>
        </span>
      ))}
    </>
  )
}
