import { timeLabel, shownTitle } from '../../shared/blocks'
import { doneEarlyAt, lateTimes, type CalendarClass, type LateChoice } from '../../shared/classes'
import { shownTopic } from '../../shared/folders'
import { LinkIcon } from '../components/icons'
import { classTitle } from './blockText'
import { BlockTitle } from './BlockTitle'
import { BreakBands, breaksText, type InsideBlock } from './BreakBands'
import { DoneEarlyTail } from './DoneEarlyTail'
import { ProgressCircle } from './ProgressCircle'
import type { Drag } from './useWeekDrag'
import { BlockBody } from './BlockBody'
import { PassedPart, passedMinute } from './PassedPart'

/** One class on the week grid. In Edit calendar it moves and resizes; otherwise a click opens it to read. */
export function WeekBlock({
  item,
  style,
  covered,
  passed,
  passedShare,
  selected,
  dragging,
  circle,
  editMode,
  onPress,
  onOpen,
  onEdit,
  onFire,
  onAdvance,
  onLate,
  inside
}: {
  item: CalendarClass
  /** Where it sits and its colours. */
  style: React.CSSProperties
  /** Cancelled with another block over it: shown faint in Edit calendar only. */
  covered: boolean
  passed: boolean
  /** How much of it is over, 0 to 1 (part of a running block, up to the now line). */
  passedShare: number
  selected: boolean
  dragging: boolean
  /** It counts as a lesson, so it has the not started / started / done circle. */
  circle: boolean
  editMode: boolean
  onPress: (e: React.PointerEvent, kind: Drag['kind']) => void
  onOpen: () => void
  onEdit: () => void
  /** Double-click outside Edit calendar: opens its link or first file. */
  onFire: () => void
  onAdvance: () => void
  /** The choice on the circle once the block is over. */
  onLate: (choice: LateChoice) => void
  /** Blocks shown as a break inside this one. */
  inside?: InsideBlock[]
}) {
  const { block } = item
  const note = covered ? 'cancelled · hides after editing' : item.cancelled ? 'cancelled' : block.date ? 'once' : null
  const topic = shownTopic(item)
  const early = item.cancelled ? null : doneEarlyAt(item)
  const className = `block${circle ? ' has-circle' : ''}${block.date ? ' one-time' : ''}${covered ? ' covered' : ''}${item.cancelled ? ' cancelled' : passed ? ' past' : ''}${selected ? ' selected' : ''}${dragging ? ' dragging' : ''}`
  const resizable = editMode && !item.cancelled

  return (
    <div
      className={className}
      style={style}
      data-key={item.key}
      data-tour="block"
      role="button"
      tabIndex={0}
      title={`${classTitle(shownTitle(block), topic)}, ${timeLabel(item.start)}–${timeLabel(item.end)}${item.cancelled ? '' : breaksText(block.breaks, item.start, item.end)}${early === null ? '' : `, done early at ${timeLabel(early)}`}${note ? `, ${note}` : ''}`}
      onPointerDown={editMode ? (e) => onPress(e, 'move') : undefined}
      onClick={editMode ? undefined : onOpen}
      onDoubleClick={editMode ? onEdit : onFire}
      onKeyDown={(e) => e.key === 'Enter' && (editMode ? onEdit() : onOpen())}
    >
      {resizable && <span className="block-edge block-edge-start" onPointerDown={(e) => onPress(e, 'resize-start')} />}
      {/* A cancelled block hides its own breaks but keeps the blocks shown as a break inside it, which still happen. */}
      {!item.cancelled && <PassedPart share={passedShare} />}
      <BreakBands breaks={item.cancelled ? undefined : block.breaks} start={item.start} end={item.end} inside={inside} nowAt={item.cancelled ? undefined : passedMinute(passedShare, item.start, item.end)} />
      <DoneEarlyTail from={early} start={item.start} end={item.end} />
      <BlockBody>
        <BlockTitle block={block} topic={topic} />
        <span className="block-time">
          {timeLabel(item.start)}–{timeLabel(item.end)}
          {item.link && (
            <span className="block-link-mark" title="Has a link">
              <LinkIcon />
            </span>
          )}
          {note && <span className="block-note"> · {note}</span>}
        </span>
      </BlockBody>
      {resizable && <span className="block-edge block-edge-end" onPointerDown={(e) => onPress(e, 'resize-end')} />}
      {circle && <ProgressCircle progress={item} name={classTitle(shownTitle(block), topic)} onClick={onAdvance} late={passed ? lateTimes(item) : undefined} onLate={onLate} />}
    </div>
  )
}
