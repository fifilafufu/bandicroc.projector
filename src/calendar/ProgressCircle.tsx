import { progressState, type Progress, type ProgressState } from '../../shared/lessons'

const DISC = 'M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Z'
/** Cut out of the disc, so the check shows whatever is behind it. */
const CHECK = 'M4.1 8.3 5.4 7l1.7 1.7L10.7 5.1 12 6.4l-4.9 4.9Z'
const LEFT_HALF = 'M8 1.8a6.2 6.2 0 0 0 0 12.4Z'

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function hint(state: ProgressState, { startedAt, doneAt }: Progress): string {
  if (state === 'done') return `Done ${when(doneAt!)}. Click to start over.`
  if (state === 'started') return `Started ${when(startedAt!)}. Click to mark done.`
  return 'Not started. Click to start.'
}

/** Empty ring, half full, or full with a check. A click moves it on. */
export function ProgressCircle({ progress, name, onClick }: { progress: Progress; name: string; onClick: () => void }) {
  const state = progressState(progress)
  const text = hint(state, progress)
  return (
    <button
      type="button"
      className={`progress-circle ${state}`}
      title={text}
      aria-label={`${name}: ${text}`}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      // On a block, a press here isn't a drag, and clicks don't open the block.
      onPointerDown={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        {state === 'done' ? (
          <path fillRule="evenodd" d={`${DISC}${CHECK}`} />
        ) : (
          <>
            <circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
            {state === 'started' && <path d={LEFT_HALF} />}
          </>
        )}
      </svg>
    </button>
  )
}
