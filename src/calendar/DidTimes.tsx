import { useState } from 'react'
import { DAY_MINUTES, parseTime, timeBoxValue } from '../../shared/blocks'

/**
 * Two times, started and done, for what a block really took, with Save. Done after started, on the block's day (done
 * at 00:00 is the end of the day).
 */
export function DidTimes({ from, to, onSave, onCancel }: { from: number; to: number; onSave: (from: number, to: number) => void; onCancel?: () => void }) {
  const [start, setStart] = useState(timeBoxValue(from))
  const [end, setEnd] = useState(timeBoxValue(to))
  const [wrong, setWrong] = useState(false)
  const save = () => {
    const a = parseTime(start)
    const b = parseTime(end)
    const done = b === 0 ? DAY_MINUTES : b
    if (a === null || done === null || done <= a) return setWrong(true)
    onSave(a, done)
  }
  return (
    <span className="did-times">
      <span className="did-times-row">
        <input className="input" type="time" value={start} aria-label="Started at" autoFocus onChange={(e) => (setStart(e.target.value), setWrong(false))} onKeyDown={(e) => e.key === 'Enter' && save()} />
        –
        <input className="input" type="time" value={end} aria-label="Done at" onChange={(e) => (setEnd(e.target.value), setWrong(false))} onKeyDown={(e) => e.key === 'Enter' && save()} />
        <button className="btn btn-small btn-primary" type="button" onClick={save}>
          Save
        </button>
        {onCancel && (
          <button className="btn btn-small btn-ghost" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </span>
      {wrong && <span className="error did-times-error">Done has to be after started.</span>}
    </span>
  )
}
