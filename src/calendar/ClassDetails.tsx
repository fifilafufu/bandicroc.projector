import { durationLabel, timeLabel } from '../../shared/blocks'
import { minutesLeft, scheduleText, type CalendarClass } from '../../shared/classes'
import { dayKey, dayLabel, progressState, type ProgressState } from '../../shared/lessons'
import { Dialog } from '../components/Dialog'

const STATES: Record<ProgressState, string> = { 'not-started': 'Not started', started: 'Started', done: 'Done' }

/** What the calendar knows about one class, to read only. */
export function ClassDetails({ item, title, daysOff, marked, now, onClose }: { item: CalendarClass; title: string; daysOff: number[]; marked: boolean; now: Date; onClose: () => void }) {
  const { block } = item
  const repeats = block.date ? 'One time' : block.schedule ? scheduleText(block.schedule, daysOff, dayKey(now), block.end) : 'Every week'
  const left = item.cancelled ? null : minutesLeft(item.shownOn, item.start, item.end, dayKey(now), now.getHours() * 60 + now.getMinutes())
  const note = item.cancelled ? 'Cancelled' : item.moved ? `Moved from ${dayLabel(item.date, now)}` : null

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="class-details">
        {item.topic && <p className="block-tag">{item.topic}</p>}
        <p>
          {dayLabel(item.shownOn, now)}, {timeLabel(item.start)}–{timeLabel(item.end)} · {durationLabel(item.end - item.start)}
          {left !== null && ` · ${durationLabel(left)} left`}
        </p>
        {note && <p>{note}</p>}
        {item.cancelled && <p className="helper">To bring it back, click Edit calendar, select it and press the bring-back arrow (or open it and choose Bring back).</p>}
        <p className="helper">{repeats}</p>
        {marked && !item.cancelled && <p className="helper">{STATES[progressState(item)]}</p>}
      </div>
    </Dialog>
  )
}
