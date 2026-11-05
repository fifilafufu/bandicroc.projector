import { useState } from 'react'
import { DAY_MINUTES, parseTime, timeLabel } from '../../shared/blocks'
import { daysLeftText, goalTimeText, passedGoals, upcomingGoals } from '../../shared/goals'
import { dayLabel } from '../../shared/lessons'
import type { Goal } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { PencilIcon, TrashIcon } from '../components/icons'

/** The goals with their days left. Unless `readOnly`, adds, changes and deletes them, which applies straight away. */
export function GoalsDialog({
  goals,
  today,
  readOnly,
  blocksEndingAt,
  onSave,
  onDelete,
  onClose
}: {
  goals: Goal[]
  today: string
  readOnly: boolean
  /** How many blocks end at a goal. */
  blocksEndingAt: (goal: Goal) => number
  onSave: (goal: Goal) => void
  onDelete: (goal: Goal) => void
  onClose: () => void
}) {
  const [editing, setEditing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  const upcoming = upcomingGoals(goals, today)
  const passed = passedGoals(goals, today)

  if (deleting) {
    const ending = blocksEndingAt(deleting)
    return (
      <Dialog title="Delete this goal?" onClose={() => setDeleting(null)}>
        <p className="helper">
          “{deleting.title}” will be removed. This can’t be undone.
          {ending > 0 && ` ${ending === 1 ? '1 block ends' : `${ending} blocks end`} at this goal and will keep ending on its date.`}
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setDeleting(null)}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            autoFocus
            onClick={() => {
              onDelete(deleting)
              if (editing?.id === deleting.id) setEditing(null)
              setDeleting(null)
            }}
          >
            Delete
          </button>
        </div>
      </Dialog>
    )
  }

  const row = (goal: Goal, countdown: boolean) => (
    <div key={goal.id} className={`goal-row${countdown ? '' : ' passed'}`}>
      <div className="goal-text">
        <span className="goal-title" title={goal.title}>
          {goal.title}
        </span>
        <span className="helper">
          {dayLabel(goal.date, new Date())}
          {goal.start !== undefined && ` · ${goalTimeText(goal)}`}
          {goal.highPriority && ' · High priority'}
        </span>
      </div>
      {countdown && <span className="goal-days">{daysLeftText(goal.date, today)}</span>}
      {!readOnly && (
        <>
          <button className="icon-btn icon-btn-small" onClick={() => setEditing(goal)} title="Edit goal" aria-label={`Edit ${goal.title}`}>
            <PencilIcon />
          </button>
          <button className="icon-btn icon-btn-small" onClick={() => setDeleting(goal)} title="Delete goal" aria-label={`Delete ${goal.title}`}>
            <TrashIcon />
          </button>
        </>
      )}
    </div>
  )

  return (
    <Dialog title="Goals" onClose={onClose}>
      {!readOnly && (
        <GoalForm
          key={editing?.id ?? 'new'}
          goal={editing}
          onCancel={() => setEditing(null)}
          onSave={(goal) => {
            onSave(goal)
            setEditing(null)
          }}
        />
      )}
      {goals.length === 0 && <p className="helper">Add finals, matura or holidays to see the days left above the calendar.</p>}
      {upcoming.length > 0 && <div className="goal-list">{upcoming.map((goal) => row(goal, true))}</div>}
      {passed.length > 0 && (
        <>
          <span className="field-label">Passed</span>
          <div className="goal-list">{passed.map((goal) => row(goal, false))}</div>
        </>
      )}
      <div className="dialog-actions">
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}

/** The value of a time box: it has no 24:00. */
const timeValue = (minutes?: number) => (minutes === undefined ? '' : timeLabel(minutes % DAY_MINUTES))

function GoalForm({ goal, onCancel, onSave }: { goal: Goal | null; onCancel: () => void; onSave: (goal: Goal) => void }) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [date, setDate] = useState(goal?.date ?? '')
  const [highPriority, setHighPriority] = useState(goal?.highPriority ?? false)
  const [from, setFrom] = useState(timeValue(goal?.start))
  const [to, setTo] = useState(timeValue(goal?.end))
  // A time box has no 24:00, so 00:00 at the end is the end of the day.
  const start = parseTime(from)
  const end = parseTime(to) || (to ? DAY_MINUTES : null)
  const timesOk = from === '' && to === '' ? true : start !== null && end !== null && end > start
  const ready = title.trim() !== '' && date !== '' && timesOk

  return (
    <form
      className="lesson-edit"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        onSave({ id: goal?.id ?? crypto.randomUUID(), title: title.trim(), date, highPriority, ...(start !== null && end !== null && { start, end }) })
        setTitle('')
        setDate('')
        setHighPriority(false)
        setFrom('')
        setTo('')
      }}
    >
      <div className="block-fields">
        <label className="lesson-field lesson-field-title">
          <span className="field-label">Goal</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Such as Matura" />
        </label>
        <label className="lesson-field">
          <span className="field-label">Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
      </div>
      <div className="block-fields">
        <label className="lesson-field">
          <span className="field-label">From (optional)</span>
          <input className="input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="lesson-field">
          <span className="field-label">To (optional)</span>
          <input className="input" type="time" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <p className="helper">{timesOk ? 'With times, it shows on the calendar as an alert.' : 'Set both times, with the end after the start, or neither.'}</p>
      <div className="goal-form-end">
        <label className="check-row">
          <input type="checkbox" checked={highPriority} onChange={(e) => setHighPriority(e.target.checked)} />
          High priority
        </label>
        {goal && (
          <button className="btn" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button className="btn btn-primary" type="submit" disabled={!ready}>
          {goal ? 'Save goal' : 'Add goal'}
        </button>
      </div>
    </form>
  )
}
