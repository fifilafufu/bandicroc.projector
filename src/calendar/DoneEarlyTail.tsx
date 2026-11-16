import { durationLabel, timeLabel } from '../../shared/blocks'

/** The rest of a block that was ticked done before its planned end: a faint dashed area from the tick on, with how long was freed. */
export function DoneEarlyTail({ from, start, end }: { from: number | null; start: number; end: number }) {
  if (from === null || from >= end) return null
  const length = end - start
  return (
    <span className="block-done-early" style={{ top: `${((from - start) / length) * 100}%` }} title={`Done early at ${timeLabel(from)}, ${durationLabel(end - from)} freed`}>
      <span className="block-done-early-label">
        <span className="block-done-early-name">done early</span> <span className="block-done-early-time">{durationLabel(end - from)} freed</span>
      </span>
    </span>
  )
}
