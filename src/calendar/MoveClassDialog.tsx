import { useState } from 'react'
import { DAY_MINUTES, parseTime, timeLabel, shownTitle } from '../../shared/blocks'
import type { CalendarClass } from '../../shared/classes'
import type { MovedClass } from '../../shared/types'
import { Dialog } from '../components/Dialog'

/** Puts one class on another date and time. The rest of the series stays. */
export function MoveClassDialog({ item, onClose, onMove }: { item: CalendarClass; onClose: () => void; onMove: (to: MovedClass) => void }) {
  const [to, setTo] = useState<MovedClass>({ date: item.shownOn, start: item.start, end: item.end })
  const ready = to.date !== '' && to.end > to.start

  return (
    <Dialog title={`Move this block of ${shownTitle(item.block)}`} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onMove(to)
        }}
      >
        <div className="block-fields">
          <label className="lesson-field lesson-field-title">
            <span className="field-label">Date</span>
            <input className="input" type="date" value={to.date} onChange={(e) => setTo({ ...to, date: e.target.value })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">From</span>
            <input className="input" type="time" value={timeLabel(to.start % DAY_MINUTES)} onChange={(e) => setTo({ ...to, start: parseTime(e.target.value) ?? to.start })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">To</span>
            <input className="input" type="time" value={timeLabel(to.end % DAY_MINUTES)} onChange={(e) => setTo({ ...to, end: parseTime(e.target.value) || DAY_MINUTES })} />
          </label>
        </div>
        <p className="helper">The other blocks stay where they are.{to.end <= to.start ? ' The end must be after the start.' : ''}</p>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!ready}>
            Move
          </button>
        </div>
      </form>
    </Dialog>
  )
}
