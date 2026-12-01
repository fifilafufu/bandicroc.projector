import { useEffect, useState } from 'react'
import { useNow } from '../app/dayClock'
import { daysLeftText, goalTimeText, upcomingGoals } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { Goal } from '../../shared/types'
import { FileIcon } from './icons'
import { useToast } from './Toast'

/**
 * The days left to the nearest goal (hours and minutes on its day). Reads the goals each time it's shown, so it's
 * never behind the Calendar, and moves on to the next goal the minute one ends. A goal with a file opens the file (a
 * worksheet ready to fill in); any other opens the Calendar.
 */
export function DaysLeftPill({ onClick, onOpenFile }: { onClick: () => void; onOpenFile: (path: string) => Promise<boolean> }) {
  const [goals, setGoals] = useState<Goal[]>([])
  const [missing, setMissing] = useToast<true>()

  useEffect(() => {
    window.api.getGoals().then(setGoals)
    // A key date changed in any window (a pop-out, a plan import): read them again.
    return window.api.onCalendarChanged((patch) => {
      if (patch.goals) window.api.getGoals().then(setGoals)
    })
  }, [])

  const now = useNow()
  const today = dayKey(now)
  const minuteNow = now.getHours() * 60 + now.getMinutes()
  const [nearest] = upcomingGoals(goals, today, minuteNow)
  if (!nearest) return null

  const { file } = nearest
  const name = file?.split(/[\\/]/).pop()
  return (
    <button
      className={`goal-pill${nearest.highPriority ? ' high' : ''}`}
      data-tour="days-left"
      onClick={() => (file ? void onOpenFile(file).then((opened) => setMissing(opened ? null : true)) : onClick())}
      title={[nearest.title, nearest.highPriority && 'high priority', dayLabel(nearest.date, now), goalTimeText(nearest), name && `opens ${name}`].filter(Boolean).join(', ')}
    >
      {file && <FileIcon />}
      <span className="goal-pill-name">{nearest.title}</span>
      <strong className={missing ? 'error' : undefined}>{missing ? 'File not found' : daysLeftText(nearest, today, minuteNow)}</strong>
    </button>
  )
}
