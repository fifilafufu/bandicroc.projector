import { useEffect, useState } from 'react'
import { useNow } from '../app/dayClock'
import { daysLeftText, goalTimeText, upcomingGoals } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { Goal } from '../../shared/types'

/**
 * The days left to the nearest goal (hours and minutes on its day). Reads the goals each time it's shown, so it's
 * never behind the Calendar, and moves on to the next goal the minute one ends.
 */
export function DaysLeftPill({ onClick }: { onClick: () => void }) {
  const [goals, setGoals] = useState<Goal[]>([])

  useEffect(() => {
    window.api.getGoals().then(setGoals)
  }, [])

  const now = useNow()
  const today = dayKey(now)
  const minuteNow = now.getHours() * 60 + now.getMinutes()
  const [nearest] = upcomingGoals(goals, today, minuteNow)
  if (!nearest) return null

  return (
    <button className={`goal-pill${nearest.highPriority ? ' high' : ''}`} data-tour="days-left" onClick={onClick} title={[nearest.title, dayLabel(nearest.date, now), goalTimeText(nearest)].filter(Boolean).join(', ')}>
      <span className="goal-pill-name">{nearest.title}</span>
      <strong>{daysLeftText(nearest, today, minuteNow)}</strong>
    </button>
  )
}
