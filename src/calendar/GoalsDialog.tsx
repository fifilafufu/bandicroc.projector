import { useState } from 'react'
import { DAY_MINUTES, parseTime, timeBoxValue } from '../../shared/blocks'
import { daysLeftText, goalTimeText, passedGoals, upcomingGoals } from '../../shared/goals'
import { dayLabel } from '../../shared/lessons'
import type { Goal } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { CloseIcon, FileIcon, PencilIcon, TrashIcon } from '../components/icons'
import { fileName, useGoalFile } from './files'

/** The goals with their days left. Unless `readOnly`, adds, changes and deletes them, which applies straight away. */
export function GoalsDialog({
  goals,
  today,
  readOnly,
  blocksEndingAt,
  onSave,
  onDelete,
  onImport,
  onClearAll,
  onClose
}: {
  goals: Goal[]
  today: string
  readOnly: boolean
  /** How many blocks end at a goal. */
  blocksEndingAt: (goal: Goal) => number
  onSave: (goal: Goal) => void
  onDelete: (goal: Goal) => void
  /** Goals from a file, in place of mine or added to them. */
  onImport: (goals: Goal[], mode: 'replace' | 'add') => void
  onClearAll: () => void
  onClose: () => void
}) {
  const [editing, setEditing] = useState<Goal | null>(null)
  const [deleting, setDeleting] = useState<Goal | null>(null)
  // Goals read from a file, waiting for Replace or Add.
  const [importing, setImporting] = useState<Goal[] | null>(null)
  const [clearing, setClearing] = useState(false)
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null)
  const goalFile = useGoalFile()

  async function exportGoals() {
    try {
      const name = await window.api.exportGoals(goals)
      if (name) setNote({ text: `Saved as ${name}.` })
    } catch {
      setNote({ text: 'Couldn’t save the goals file.', error: true })
    }
  }

  async function importGoals() {
    const picked = await window.api.pickGoals()
    if (picked === 'unreadable') setNote({ text: 'That file isn’t a Bandicroc goals file. Nothing was changed.', error: true })
    else if (picked && picked.length === 0) setNote({ text: 'That goals file is empty. Nothing was changed.', error: true })
    else if (picked) setImporting(picked)
  }

  if (clearing) {
    const ending = goals.reduce((sum, goal) => sum + blocksEndingAt(goal), 0)
    return (
      <Dialog title="Delete all goals?" onClose={() => setClearing(false)}>
        <p className="helper">
          {goals.length === 1 ? 'Your goal will be removed, with its countdown.' : `All ${goals.length} goals will be removed, with their countdowns.`} This can’t be undone.
          {ending > 0 && ` ${ending === 1 ? '1 block ends' : `${ending} blocks end`} at a goal and will keep ending on its date.`}
        </p>
        <div className="dialog-actions">
          <button className="btn" onClick={() => setClearing(false)}>
            Cancel
          </button>
          <button
            className="btn btn-danger"
            autoFocus
            onClick={() => {
              onClearAll()
              setEditing(null)
              setClearing(false)
              setNote({ text: 'All goals were deleted.' })
            }}
          >
            Delete all
          </button>
        </div>
      </Dialog>
    )
  }

  if (importing) {
    const apply = (mode: 'replace' | 'add') => {
      onImport(importing, mode)
      setImporting(null)
      setNote({ text: mode === 'replace' ? 'Your goals were replaced.' : 'The goals were added.' })
    }
    const has = goals.length > 0
    return (
      <Dialog title="Import goals" onClose={() => setImporting(null)}>
        <p className="helper">This file has {importing.length === 1 ? '1 goal' : `${importing.length} goals`}:</p>
        <div className="goal-list">
          {importing.map((goal) => (
            <div key={goal.id} className="goal-row">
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
            </div>
          ))}
        </div>
        {has && <p className="helper">Replace swaps your goals for these; Add keeps yours and adds the ones you don’t have. Blocks that end at a goal that goes keep their end date.</p>}
        <div className="dialog-actions">
          <button className="btn" onClick={() => setImporting(null)}>
            Cancel
          </button>
          {has && (
            <button className="btn" onClick={() => apply('replace')}>
              Replace mine
            </button>
          )}
          <button className="btn btn-primary" autoFocus onClick={() => apply('add')}>
            {has ? 'Add to mine' : 'Import'}
          </button>
        </div>
      </Dialog>
    )
  }
  const clock = new Date()
  const minuteNow = clock.getHours() * 60 + clock.getMinutes()
  const upcoming = upcomingGoals(goals, today, minuteNow)
  const passed = passedGoals(goals, today, minuteNow)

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
        {goal.file && (
          <span className="helper goal-file" title={goal.file}>
            <FileIcon /> {goalFile.missing === fileName(goal.file) ? <span className="error">File not found</span> : <span className="goal-file-name">{fileName(goal.file)}</span>}
          </span>
        )}
      </div>
      {goal.file && (
        <button className="btn btn-small btn-primary" onClick={() => goalFile.open(goal)}>
          Open
        </button>
      )}
      {countdown && <span className="goal-days">{daysLeftText(goal, today, minuteNow)}</span>}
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
      {note && <p className={`helper${note.error ? ' error' : ''}`}>{note.text}</p>}
      <div className="dialog-actions">
        {!readOnly && (
          <button className="btn" onClick={importGoals}>
            Import…
          </button>
        )}
        <button className="btn" onClick={exportGoals} disabled={goals.length === 0}>
          Export…
        </button>
        {!readOnly && (
          <button className="btn btn-danger" onClick={() => setClearing(true)} disabled={goals.length === 0}>
            Clear all
          </button>
        )}
        <span className="dialog-spacer" />
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}

function GoalForm({ goal, onCancel, onSave }: { goal: Goal | null; onCancel: () => void; onSave: (goal: Goal) => void }) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [date, setDate] = useState(goal?.date ?? '')
  const [highPriority, setHighPriority] = useState(goal?.highPriority ?? false)
  const [from, setFrom] = useState(timeBoxValue(goal?.start))
  const [to, setTo] = useState(timeBoxValue(goal?.end))
  const [file, setFile] = useState(goal?.file)
  const [fileNote, setFileNote] = useState<string | null>(null)

  async function attach() {
    const picked = await window.api.pickFile({ title: 'Choose the file that goes with this goal', defaultPath: file })
    setFileNote(picked === 'outside' ? 'Pick a PDF, PNG, JPG or Word file inside one of your main folders (they’re on Home; add one there).' : null)
    if (picked && picked !== 'outside') setFile(picked)
  }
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
        onSave({ id: goal?.id ?? crypto.randomUUID(), title: title.trim(), date, highPriority, ...(start !== null && end !== null && { start, end }), ...(file && { file }) })
        setTitle('')
        setDate('')
        setHighPriority(false)
        setFrom('')
        setTo('')
        setFile(undefined)
        setFileNote(null)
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
      <div className="goal-file-row">
        <span className="field-label">File (optional)</span>
        {file ? (
          <span className="goal-file" title={file}>
            <FileIcon /> <span className="goal-file-name">{fileName(file)}</span>
            <button className="icon-btn icon-btn-small" type="button" onClick={() => setFile(undefined)} title="Take the file off" aria-label="Take the file off">
              <CloseIcon />
            </button>
          </span>
        ) : (
          <span className="helper">Such as a homework worksheet: the goal then opens it.</span>
        )}
        <button className="btn btn-small" type="button" onClick={() => void attach()}>
          {file ? 'Change…' : 'Attach a file…'}
        </button>
      </div>
      {fileNote && <p className="helper error">{fileNote}</p>}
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
