import { timeLabel, shownTitle } from '../../shared/blocks'
import { doneEarlyAt, type CalendarClass } from '../../shared/classes'
import { shownTopic } from '../../shared/folders'
import { LinkIcon } from '../components/icons'
import { blockName, classTitle } from './blockText'
import { BreakBands, breaksText } from './BreakBands'
import { DoneEarlyTail } from './DoneEarlyTail'
import { ProgressCircle } from './ProgressCircle'
import type { Drag } from './useWeekDrag'

/** One class on the week grid. In Edit calendar it moves and resizes; otherwise a click opens it to read. */
export function WeekBlock({
  item,
  style,
  covered,
  passed,
  selected,
  dragging,
  circle,
  editMode,
  onPress,
  onOpen,
  onEdit,
  onAdvance
}: {
  item: CalendarClass
  /** Where it sits and its colours. */
  style: React.CSSProperties
  /** Cancelled with another block over it: shown faint in Edit calendar only. */
  covered: boolean
  passed: boolean
  selected: boolean
  dragging: boolean
  /** It counts as a lesson, so it has the not started / started / done circle. */
  circle: boolean
  editMode: boolean
  onPress: (e: React.PointerEvent, kind: Drag['kind']) => void
  onOpen: () => void
  onEdit: () => void
  onAdvance: () => void
}) {
  const { block } = item
  const note = covered ? 'cancelled · hides after editing' : item.cancelled ? 'cancelled' : block.date ? 'once' : null
  const topic = shownTopic(item)
  const early = item.cancelled ? null : doneEarlyAt(item)
  const className = `block${circle ? ' has-circle' : ''}${early === null ? '' : ' done-early'}${block.date ? ' one-time' : ''}${covered ? ' covered' : ''}${item.cancelled ? ' cancelled' : passed ? ' past' : ''}${selected ? ' selected' : ''}${dragging ? ' dragging' : ''}`
  const resizable = editMode && !item.cancelled

  return (
    <div
      className={className}
      style={early === null ? style : ({ ...style, '--done-at': `${((early - item.start) / (item.end - item.start)) * 100}%` } as React.CSSProperties)}
      data-key={item.key}
      data-tour="block"
      role="button"
      tabIndex={0}
      title={`${classTitle(shownTitle(block), topic)}, ${timeLabel(item.start)}–${timeLabel(item.end)}${item.cancelled ? '' : breaksText(block.breaks, item.start, item.end)}${early === null ? '' : `, done early at ${timeLabel(early)}`}${note ? `, ${note}` : ''}`}
      onPointerDown={editMode ? (e) => onPress(e, 'move') : undefined}
      onClick={editMode ? undefined : onOpen}
      onDoubleClick={editMode ? onEdit : undefined}
      onKeyDown={(e) => e.key === 'Enter' && (editMode ? onEdit() : onOpen())}
    >
      {resizable && <span className="block-edge block-edge-start" onPointerDown={(e) => onPress(e, 'resize-start')} />}
      {!item.cancelled && <BreakBands breaks={block.breaks} start={item.start} end={item.end} />}
      <DoneEarlyTail from={early} start={item.start} end={item.end} />
      <div className="block-body">
        <span className="block-title">{classTitle(blockName(block), topic)}</span>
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
      {resizable && <span className="block-edge block-edge-end" onPointerDown={(e) => onPress(e, 'resize-end')} />}
      {circle && <ProgressCircle progress={item} name={classTitle(shownTitle(block), topic)} onClick={onAdvance} />}
    </div>
  )
}
