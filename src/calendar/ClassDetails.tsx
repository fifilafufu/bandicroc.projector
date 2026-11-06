import { durationLabel, timeLabel } from '../../shared/blocks'
import { scheduleText, type CalendarClass } from '../../shared/classes'
import { dayKey, dayLabel, progressState, type ProgressState } from '../../shared/lessons'
import { Dialog } from '../components/Dialog'

const STATES: Record<ProgressState, string> = { 'not-started': 'Not started', started: 'Started', done: 'Done' }

/** What the calendar knows about one class, to read only. */
export function ClassDetails({ item, title, daysOff, marked, onClose }: { item: CalendarClass; title: string; daysOff: number[]; marked: boolean; onClose: () => void }) {
  const { block } = item
  const now = new Date()
  const repeats = block.date ? 'One time' : block.schedule ? scheduleText(block.schedule, daysOff, dayKey(now), block.end) : 'Every week'
  const note = item.cancelled ? 'Cancelled' : item.moved ? `Moved from ${dayLabel(item.date, now)}` : null

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="class-details">
        {item.topic && <p className="block-tag">{item.topic}</p>}
        <p>
          {dayLabel(item.shownOn, now)}, {timeLabel(item.start)}–{timeLabel(item.end)} · {durationLabel(item.end - item.start)}
        </p>
        {note && <p>{note}</p>}
        <p className="helper">{repeats}</p>
        {marked && !item.cancelled && <p className="helper">{STATES[progressState(item)]}</p>}
      </div>
    </Dialog>
  )
}
