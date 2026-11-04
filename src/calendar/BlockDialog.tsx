import { useState } from 'react'
import { BLOCK_COLORS, BUILT_IN_PRESETS, DAY_MINUTES, firstCharacter, parseTime, timeLabel } from '../../shared/blocks'
import { scheduleText, type CalendarClass } from '../../shared/classes'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { BlockSchedule, TimeBlock } from '../../shared/types'
import { weekdayOf } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { WeekdayPicker } from './WeekdayPicker'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A block being added (no id yet) or edited. */
export type BlockDraft = Omit<TimeBlock, 'id'> & { id?: string }

const EMOJIS = [...new Set([...BUILT_IN_PRESETS.map((p) => p.emoji), '📚', '✏️', '🧪', '🎵', '🏃', '😴', '⭐'])]

/** The value of a time box: it has no 24:00, so the end of the day is 00:00. */
const timeValue = (minutes: number) => timeLabel(minutes % DAY_MINUTES)

type Repeat = 'weekly' | 'every' | 'once'

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'every', label: 'Every few days' },
  { value: 'once', label: 'One time' }
]

export function BlockDialog({
  draft,
  item,
  weekDates,
  daysOff,
  onClose,
  onSave,
  onDelete,
  onCancelClass,
  onMoveClass,
  onPutBack
}: {
  draft: BlockDraft
  /** The class that was clicked to get here. */
  item?: CalendarClass
  /** The dates of the week on screen, Monday first. */
  weekDates: string[]
  daysOff: number[]
  onClose: () => void
  onSave: (block: BlockDraft, asPreset: boolean) => void
  onDelete: () => void
  onCancelClass: (cancelled: boolean) => void
  onMoveClass: () => void
  onPutBack: () => void
}) {
  const [block, setBlock] = useState(draft)
  const [asPreset, setAsPreset] = useState(false)
  const set = (patch: Partial<BlockDraft>) => setBlock((b) => ({ ...b, ...patch }))

  const saved = draft.schedule
  const clickedDate = item?.shownOn ?? weekDates[draft.weekday]
  const [repeat, setRepeat] = useState<Repeat>(draft.date ? 'once' : saved?.kind === 'every' ? 'every' : 'weekly')
  const [date, setDate] = useState(draft.date ?? clickedDate)
  const [weekdays, setWeekdays] = useState(saved?.kind === 'weekdays' ? saved.weekdays : [draft.weekday])
  const [everyDays, setEveryDays] = useState(saved?.kind === 'every' ? saved.days : 2)
  const [from, setFrom] = useState(saved?.from ?? '')
  const [until, setUntil] = useState(saved?.until ?? '')

  const startDate = from || clickedDate
  const period = { ...(until && { until }) }
  const schedule: BlockSchedule | undefined =
    repeat === 'every'
      ? { kind: 'every', days: everyDays, from: startDate, ...period }
      : repeat === 'weekly' && (weekdays.length !== 1 || from || until)
        ? { kind: 'weekdays', weekdays, ...(from && { from }), ...period }
        : undefined

  const periodOk = repeat === 'once' || !until || until >= (repeat === 'every' ? startDate : from)
  const whenOk = repeat === 'once' ? date !== '' : repeat === 'every' ? everyDays >= 1 : weekdays.length > 0
  const ready = block.title.trim() !== '' && block.end > block.start && whenOk && periodOk

  /** The block as set here. Only what belongs to its way of repeating is kept. */
  function result(): BlockDraft {
    const { date: _date, schedule: _schedule, ...rest } = block
    const title = block.title.trim()
    if (repeat === 'once') return { ...rest, title, date, weekday: weekdayOf(date) }
    const weekday = repeat === 'weekly' ? weekdays[0] : weekdayOf(startDate)
    return { ...rest, title, weekday, ...(schedule && { schedule }) }
  }

  function repeatsText(): string {
    if (repeat === 'once') return 'Shows on this date only.'
    if (!whenOk) return 'Pick at least one day.'
    if (!periodOk) return 'The end must be after the start.'
    return schedule ? scheduleText(schedule, daysOff, dayKey(new Date())) : 'Repeats every week.'
  }

  const colorButton = (color: string) => (
    <button
      key={color}
      type="button"
      className={`color-btn${block.color === color ? ' picked' : ''}`}
      style={{ background: color }}
      onClick={() => set({ color })}
      aria-label={`Colour ${color}`}
      aria-pressed={block.color === color}
    />
  )

  return (
    <Dialog title={draft.id ? 'Edit block' : 'New block'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onSave(result(), asPreset)
        }}
      >
        {item && !item.block.date && (
          <div className="class-actions">
            <span className="field-label">
              This class: {dayLabel(item.shownOn, new Date())}
              {item.cancelled ? ' (cancelled)' : item.moved ? ' (moved)' : ''}
            </span>
            <div className="class-actions-row">
              <button className="btn btn-small" type="button" onClick={() => onCancelClass(!item.cancelled)}>
                {item.cancelled ? 'Bring back' : 'Cancel this class'}
              </button>
              <button className="btn btn-small" type="button" onClick={onMoveClass}>
                Move this class
              </button>
              {item.moved && (
                <button className="btn btn-small" type="button" onClick={onPutBack}>
                  Put back on {dayLabel(item.date, new Date())}
                </button>
              )}
            </div>
          </div>
        )}
        <div className="block-fields">
          <label className="lesson-field block-emoji">
            <span className="field-label">Emoji</span>
            <input className="input" value={block.emoji} onChange={(e) => set({ emoji: firstCharacter(e.target.value) })} aria-label="Emoji" />
          </label>
          <label className="lesson-field lesson-field-title">
            <span className="field-label">Name</span>
            <input className="input" value={block.title} onChange={(e) => set({ title: e.target.value })} autoFocus={!draft.id} />
          </label>
        </div>
        <div className="emoji-row">
          {EMOJIS.map((emoji) => (
            <button key={emoji} type="button" className={`emoji-btn${block.emoji === emoji ? ' picked' : ''}`} onClick={() => set({ emoji })} aria-label={`Emoji ${emoji}`}>
              {emoji}
            </button>
          ))}
        </div>
        <div className="lesson-field">
          <span className="field-label">Colourful</span>
          <div className="color-row">{BLOCK_COLORS.colourful.map(colorButton)}</div>
        </div>
        <div className="lesson-field">
          <span className="field-label">Muted</span>
          <div className="color-row">{BLOCK_COLORS.muted.map(colorButton)}</div>
        </div>
        <div className="lesson-field">
          <span className="field-label">Repeats</span>
          <div>
            <div className="segmented">
              {REPEATS.map(({ value, label }) => (
                <button key={value} type="button" className={repeat === value ? 'active' : ''} onClick={() => setRepeat(value)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
        {repeat === 'weekly' && <WeekdayPicker picked={weekdays} onChange={setWeekdays} />}
        {repeat !== 'once' && (
          <div className="block-fields">
            {repeat === 'every' && (
              <label className="lesson-field">
                <span className="field-label">Every (days)</span>
                <input className="input every-days" type="number" min={1} value={everyDays} onChange={(e) => setEveryDays(Math.floor(Number(e.target.value)))} />
              </label>
            )}
            <label className="lesson-field lesson-field-title">
              <span className="field-label">{repeat === 'every' ? 'Starts' : 'Starts (optional)'}</span>
              <input className="input" type="date" value={repeat === 'every' ? startDate : from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="lesson-field lesson-field-title">
              <span className="field-label">Ends (optional)</span>
              <input className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
            </label>
          </div>
        )}
        <div className="block-fields">
          {repeat === 'once' && (
            <label className="lesson-field lesson-field-title">
              <span className="field-label">Date</span>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
          <label className="lesson-field">
            <span className="field-label">From</span>
            <input className="input" type="time" value={timeValue(block.start)} onChange={(e) => set({ start: parseTime(e.target.value) ?? block.start })} />
          </label>
          <label className="lesson-field">
            <span className="field-label">To</span>
            <input className="input" type="time" value={timeValue(block.end)} onChange={(e) => set({ end: parseTime(e.target.value) || DAY_MINUTES })} />
          </label>
        </div>
        <p className="helper">
          {repeatsText()}
          {block.end <= block.start ? ' The block must end after it starts.' : ''}
        </p>
        <label className="check-row">
          <input type="checkbox" checked={asPreset} onChange={(e) => setAsPreset(e.target.checked)} />
          Also save as a preset
        </label>
        <div className="dialog-actions">
          {draft.id && (
            <button className="btn dialog-action-left" type="button" onClick={onDelete}>
              Delete
            </button>
          )}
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
