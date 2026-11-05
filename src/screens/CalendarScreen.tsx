import { useEffect, useRef, useState } from 'react'
import { advanceLesson, dayKey, dayLabel, lessonsByDay, newLesson } from '../../shared/lessons'
import type { Lesson } from '../../shared/types'
import { ProgressCircle } from '../calendar/ProgressCircle'
import { WeekGrid, type TimeRange } from '../calendar/WeekGrid'
import { Dialog } from '../components/Dialog'
import { PencilIcon, TrashIcon } from '../components/icons'
import { Toast } from '../components/Toast'

/** The weekly calendar, and the lessons with adding, editing and deleting. */
export function CalendarScreen({
  range,
  onRangeChange,
  daysOff,
  onDaysOffChange,
  palette,
  onPaletteChange
}: {
  range: TimeRange
  onRangeChange: (range: TimeRange) => void
  daysOff: number[]
  onDaysOffChange: (daysOff: number[]) => void
  palette: string
  onPaletteChange: (palette: string) => void
}) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null)
  const [editing, setEditing] = useState<Lesson | null>(null)
  const [deleting, setDeleting] = useState<Lesson | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    window.api.getLessons().then(setLessons)
  }, [])

  if (!lessons) return null

  function change(next: Lesson[]) {
    setLessons(next)
    window.api.saveLessons(next).then(() => setError(false), () => setError(true))
  }

  const today = new Date()

  return (
    <>
      <WeekGrid range={range} onRangeChange={onRangeChange} daysOff={daysOff} onDaysOffChange={onDaysOffChange} palette={palette} onPaletteChange={onPaletteChange} />
      <AddLesson onAdd={(title, date) => change([...lessons, newLesson(crypto.randomUUID(), title, date)])} />
      {lessons.length === 0 ? (
        <section className="card">
          <h2>No lessons yet</h2>
          <p className="helper">Add your first lesson above. A day can have several lessons.</p>
        </section>
      ) : (
        lessonsByDay(lessons).map((day) => (
          <section key={day.date} className="file-section">
            <h3 className="section-title">{dayLabel(day.date, today)}</h3>
            <div className="file-list">
              {day.lessons.map((lesson) => (
                <div key={lesson.id} className={`lesson-row${lesson.done ? ' done' : ''}`}>
                  <ProgressCircle progress={lesson} name={lesson.title} onClick={() => change(lessons.map((l) => (l.id === lesson.id ? advanceLesson(l, new Date().toISOString()) : l)))} />
                  <span className="lesson-title" title={lesson.title}>
                    {lesson.title}
                  </span>
                  <button className="icon-btn icon-btn-small" onClick={() => setEditing(lesson)} title="Edit lesson" aria-label={`Edit ${lesson.title}`}>
                    <PencilIcon />
                  </button>
                  <button className="icon-btn icon-btn-small" onClick={() => setDeleting(lesson)} title="Delete lesson" aria-label={`Delete ${lesson.title}`}>
                    <TrashIcon />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
      {editing && (
        <EditLesson
          lesson={editing}
          onClose={() => setEditing(null)}
          onSave={(title, date) => {
            change(lessons.map((l) => (l.id === editing.id ? { ...l, title: title.trim(), date } : l)))
            setEditing(null)
          }}
        />
      )}
      {deleting && (
        <Dialog title="Delete this lesson?" onClose={() => setDeleting(null)}>
          <p className="helper">
            “{deleting.title}” on {dayLabel(deleting.date, today)} will be removed. This can’t be undone.
          </p>
          <div className="dialog-actions">
            <button className="btn" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                change(lessons.filter((l) => l.id !== deleting.id))
                setDeleting(null)
              }}
            >
              Delete
            </button>
          </div>
        </Dialog>
      )}
      {error && <Toast text="Couldn’t save your lessons" error />}
    </>
  )
}

/** The form above the list. Keeps the date after adding, so several lessons of one day go quickly. */
function AddLesson({ onAdd }: { onAdd: (title: string, date: string) => void }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => dayKey(new Date()))
  const titleInput = useRef<HTMLInputElement>(null)

  return (
    <form
      className="card lesson-add"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim() || !date) return
        onAdd(title, date)
        setTitle('')
        titleInput.current?.focus()
      }}
    >
      <label className="lesson-field lesson-field-title">
        <span className="field-label">Lesson</span>
        <input ref={titleInput} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What will you study?" />
      </label>
      <label className="lesson-field">
        <span className="field-label">Date</span>
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      <button className="btn btn-primary" type="submit" disabled={!title.trim() || !date}>
        Add lesson
      </button>
    </form>
  )
}

function EditLesson({ lesson, onClose, onSave }: { lesson: Lesson; onClose: () => void; onSave: (title: string, date: string) => void }) {
  const [title, setTitle] = useState(lesson.title)
  const [date, setDate] = useState(lesson.date)
  const ready = title.trim() !== '' && date !== ''

  return (
    <Dialog title="Edit lesson" onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onSave(title, date)
        }}
      >
        <label className="lesson-field">
          <span className="field-label">Lesson</span>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </label>
        <label className="lesson-field">
          <span className="field-label">Date</span>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" type="submit" disabled={!ready}>
            Save
          </button>
        </div>
      </form>
    </Dialog>
  )
}
