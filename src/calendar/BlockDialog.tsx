import { useContext, useEffect, useState } from 'react'
import { DAY_MINUTES, firstCharacter, parseTime, timeLabel } from '../../shared/blocks'
import { addDays, extraWeeks, scheduleText, type CalendarClass, type TopicEdit } from '../../shared/classes'
import { upcomingGoals } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { BlockSchedule, Goal, TimeBlock } from '../../shared/types'
import { weekdayOf } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { Tour } from '../tour/Tour'
import { fullPath, insideMainFolder } from '../../shared/folders'
import { EmojiChooser } from './EmojiChooser'
import { CalendarFiles, folderFiles } from './files'
import { LENGTHS, lengthLabel } from './PresetDialog'
import { WeekdayPicker } from './WeekdayPicker'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A block being added (no id yet) or edited. */
export type BlockDraft = Omit<TimeBlock, 'id'> & { id?: string }

/** The value of a time box: it has no 24:00, so the end of the day is 00:00. */
const timeValue = (minutes: number) => timeLabel(minutes % DAY_MINUTES)

type Repeat = 'weekly' | 'every' | 'weeks' | 'once'

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'every', label: 'Every few days' },
  { value: 'weeks', label: 'Every few weeks' },
  { value: 'once', label: 'One time' }
]

export function BlockDialog({
  draft,
  item,
  tagged,
  weekDates,
  daysOff,
  goals,
  reach,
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
  /** The block has a preset, which holds its name and emoji. */
  tagged: boolean
  /** The dates of the week on screen, Monday first. */
  weekDates: string[]
  daysOff: number[]
  goals: Goal[]
  /** The dates of this many classes, starting with the one that was clicked. */
  reach: (count: number) => string[]
  onClose: () => void
  /** `gap`: the weeks on top of the usual gap after this class, if there's a choice. */
  onSave: (block: BlockDraft, asPreset: boolean, topic?: TopicEdit, gap?: number) => void
  onDelete: () => void
  onCancelClass: (cancelled: boolean) => void
  onMoveClass: () => void
  onPutBack: () => void
}) {
  const [block, setBlock] = useState(draft)
  const [asPreset, setAsPreset] = useState(false)
  const [topic, setTopic] = useState(item?.topic ?? '')
  const [following, setFollowing] = useState(0)
  const [numbered, setNumbered] = useState(false)
  const set = (patch: Partial<BlockDraft>) => setBlock((b) => ({ ...b, ...patch }))
  const { mainFolder } = useContext(CalendarFiles)
  const [folderNote, setFolderNote] = useState<string | null>(null)
  // How many files the pinned folder has, or null when it can't be read.
  const [fileCount, setFileCount] = useState<number | null>(null)
  useEffect(() => {
    let current = true
    setFileCount(null)
    if (mainFolder && block.folder) folderFiles(mainFolder, block.folder).then((files) => current && setFileCount(files?.length ?? -1))
    return () => void (current = false)
  }, [mainFolder, block.folder])

  async function pinFolder() {
    if (!mainFolder) return
    const picked = await window.api.pickFolder({ title: 'Choose a folder to pin to this block', defaultPath: block.folder ? fullPath(mainFolder, block.folder) : mainFolder })
    if (!picked) return
    const folder = insideMainFolder(mainFolder, picked)
    setFolderNote(folder ? null : 'Pick a folder inside your main folder.')
    if (folder) set({ folder })
  }

  const saved = draft.schedule
  const clickedDate = item?.shownOn ?? weekDates[draft.weekday]
  const [repeat, setRepeat] = useState<Repeat>(draft.date ? 'once' : saved?.kind === 'every' || saved?.kind === 'weeks' ? saved.kind : 'weekly')
  const [date, setDate] = useState(draft.date ?? clickedDate)
  const [weekdays, setWeekdays] = useState(saved?.kind === 'weekdays' ? saved.weekdays : [draft.weekday])
  const [everyDays, setEveryDays] = useState(saved?.kind === 'every' ? saved.days : 2)
  const [everyWeeks, setEveryWeeks] = useState(saved?.kind === 'weeks' ? saved.weeks : 4)
  const [gap, setGap] = useState(saved && item ? extraWeeks(saved, item.date) : 0)
  const [from, setFrom] = useState(saved?.from ?? '')
  const [until, setUntil] = useState(saved?.until ?? '')
  const [endGoal, setEndGoal] = useState(saved?.untilGoal ?? '')
  // A goal that has passed stays on the list for the block already ending at it.
  const goalChoices = goals.filter((g) => g.id === endGoal || upcomingGoals(goals, dayKey(new Date())).includes(g))

  const startDate = from || clickedDate
  /** These need a start to count from. */
  const counted = repeat === 'every' || repeat === 'weeks'
  const gapShown = item !== undefined && saved?.kind === 'weeks' && repeat === 'weeks'
  const goalStart = goals.find((g) => g.id === endGoal)?.start
  const period = { ...(until && { until }), ...(endGoal && { untilGoal: endGoal }), ...(goalStart !== undefined && { untilStart: goalStart }) }
  const schedule: BlockSchedule | undefined =
    repeat === 'every'
      ? { kind: 'every', days: everyDays, from: startDate, ...period }
      : repeat === 'weeks'
      ? { kind: 'weeks', weeks: everyWeeks, from: startDate, ...period, ...(saved?.kind === 'weeks' && saved.gaps && { gaps: saved.gaps }) }
      : repeat === 'weekly' && (weekdays.length !== 1 || from || until)
        ? { kind: 'weekdays', weekdays, ...(from && { from }), ...period }
        : undefined

  const periodOk = repeat === 'once' || !until || until >= (counted ? startDate : from)
  const whenOk = repeat === 'once' ? date !== '' : repeat === 'every' ? everyDays >= 1 : repeat === 'weeks' ? everyWeeks >= 1 : weekdays.length > 0
  const ready = block.title.trim() !== '' && block.end > block.start && whenOk && periodOk

  /** The block as set here. Only what belongs to its way of repeating is kept. */
  function result(): BlockDraft {
    const { date: _date, schedule: _schedule, note: _note, folder: _folder, ...rest } = block
    const title = block.title.trim()
    const note = block.note?.trim()
    const details = { ...(note && { note }), ...(block.folder && repeat !== 'once' && { folder: block.folder }) }
    if (repeat === 'once') return { ...rest, ...details, title, date, weekday: weekdayOf(date) }
    const weekday = repeat === 'weekly' ? weekdays[0] : weekdayOf(startDate)
    return { ...rest, ...details, title, weekday, ...(schedule && { schedule }) }
  }

  function topicText(): string {
    const dates = reach(following + 1)
    const last = dayLabel(dates[dates.length - 1], new Date())
    const left = dates.length <= following ? ` That’s all that’s left of this block.` : ''
    const name = topic.trim()
    if (!name) return `Takes the topic off ${dates.length} classes, up to ${last}.${left}`
    return `${numbered ? `${name} 1 to ${name} ${dates.length}` : name} on ${dates.length} classes, up to ${last}.${left}`
  }

  /** What was done to the topic, if anything. */
  const topicEdit = (): TopicEdit | undefined => (item && (topic.trim() !== (item.topic ?? '') || following > 0) ? { text: topic, following, numbered: numbered && following > 0 } : undefined)

  function repeatsText(): string {
    if (repeat === 'once') return 'Shows on this date only.'
    if (!whenOk) return 'Pick at least one day.'
    if (!periodOk) return 'The end must be after the start.'
    return schedule ? scheduleText(schedule, daysOff, dayKey(new Date()), block.end) : 'Repeats every week.'
  }

  return (
    <Dialog title={draft.id ? 'Edit block' : 'New block'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onSave(result(), asPreset, topicEdit(), gapShown ? gap : undefined)
        }}
      >
        {item && !item.block.date && (
          <div className="class-actions" data-tour="block-class">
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
            <p className="helper">{item.cancelled ? 'Cancelled classes stay crossed out. With another block over them, they hide outside Edit calendar.' : 'A cancelled class stays crossed out. To use its time for something else, put another block over it: it then hides by itself, no need to delete anything.'}</p>
            <div className="block-fields">
              <label className="lesson-field lesson-field-title">
                <span className="field-label">Topic of this class</span>
                <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Such as Mini test" />
              </label>
              <label className="lesson-field">
                <span className="field-label">Also the next</span>
                <input className="input every-days" type="number" min={0} value={following} onChange={(e) => setFollowing(Math.max(0, Math.floor(Number(e.target.value))))} aria-label="How many of the next classes get this topic" />
              </label>
            </div>
            {gapShown && (
              <>
                <label className="lesson-field">
                  <span className="field-label">Extra weeks after this class</span>
                  <input className="input every-days" type="number" min={0} value={gap} onChange={(e) => setGap(Math.max(0, Math.floor(Number(e.target.value))))} />
                </label>
                {gap > 0 && (
                  <p className="helper">
                    {everyWeeks + gap} weeks until the next class, on {dayLabel(addDays(item.date, 7 * (everyWeeks + gap)), new Date())}. Every class after that moves along.
                  </p>
                )}
              </>
            )}
            {following > 0 && (
              <>
                <label className="check-row">
                  <input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} />
                  Number them
                </label>
                <p className="helper">{topicText()}</p>
              </>
            )}
          </div>
        )}
        {tagged ? (
          <div data-tour="block-name">
            <p className="block-tag">
              {block.emoji} {block.title}
            </p>
            <p className="helper">Double-click this preset above the calendar to change its name, emoji or colour.</p>
          </div>
        ) : (
          <>
            <div className="block-fields" data-tour="block-name">
              <label className="lesson-field block-emoji">
                <span className="field-label">Emoji</span>
                <input className="input" value={block.emoji} onChange={(e) => set({ emoji: firstCharacter(e.target.value) })} aria-label="Emoji" />
              </label>
              <label className="lesson-field lesson-field-title">
                <span className="field-label">Name</span>
                <input className="input" value={block.title} onChange={(e) => set({ title: e.target.value })} autoFocus={!draft.id} />
              </label>
            </div>
            <EmojiChooser value={block.emoji} onChange={(emoji) => set({ emoji })} />
            {draft.id && <p className="helper">Changing these changes every block named {draft.title}.</p>}
          </>
        )}
        <div className="lesson-field" data-tour="block-repeat">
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
          <div className="block-fields" data-tour="block-repeat">
            {repeat === 'weeks' && (
              <label className="lesson-field">
                <span className="field-label">Every (weeks)</span>
                <input className="input every-days" type="number" min={1} value={everyWeeks} onChange={(e) => setEveryWeeks(Math.floor(Number(e.target.value)))} />
              </label>
            )}
            {repeat === 'every' && (
              <label className="lesson-field">
                <span className="field-label">Every (days)</span>
                <input className="input every-days" type="number" min={1} value={everyDays} onChange={(e) => setEveryDays(Math.floor(Number(e.target.value)))} />
              </label>
            )}
            <label className="lesson-field lesson-field-title">
              <span className="field-label">{counted ? 'Starts' : 'Starts (optional)'}</span>
              <input className="input" type="date" value={counted ? startDate : from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className="lesson-field lesson-field-title">
              <span className="field-label">Ends (optional)</span>
              <input className="input" type="date" value={until} disabled={endGoal !== ''} onChange={(e) => setUntil(e.target.value)} />
            </label>
            {goalChoices.length > 0 && (
              <label className="lesson-field lesson-field-title">
                <span className="field-label">Or end at a goal</span>
                <select
                  className="input"
                  value={endGoal}
                  onChange={(e) => {
                    setEndGoal(e.target.value)
                    const goal = goals.find((g) => g.id === e.target.value)
                    if (goal) setUntil(goal.date)
                  }}
                >
                  <option value="">No goal</option>
                  {goalChoices.map((goal) => (
                    <option key={goal.id} value={goal.id}>
                      {goal.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        <div className="block-fields" data-tour="block-time">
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
          <label className="lesson-field">
            <span className="field-label">How long</span>
            <select className="input" value={block.end - block.start} onChange={(e) => set({ end: Math.min(block.start + Number(e.target.value), DAY_MINUTES) })}>
              {[...new Set([...LENGTHS, block.end - block.start])]
                .filter((length) => length > 0)
                .sort((a, b) => a - b)
                .map((length) => (
                  <option key={length} value={length} disabled={block.start + length > DAY_MINUTES}>
                    {lengthLabel(length)}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <p className="helper">
          {repeatsText()}
          {block.end <= block.start ? ' The block must end after it starts.' : ''}
        </p>
        <div className="lesson-field" data-tour="block-details">
          <span className="field-label">Details</span>
          <textarea className="input block-note" rows={2} value={block.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Note, such as the room or the teacher" aria-label="Note" />
          {repeat !== 'once' && (
            <div className="block-folder">
              <span className="block-folder-name">{block.folder ? `📁 ${block.folder}` : 'No folder pinned'}</span>
              <button className="btn btn-small" type="button" onClick={() => void pinFolder()} disabled={!mainFolder}>
                {block.folder ? 'Change…' : 'Pin a folder…'}
              </button>
              {block.folder && (
                <button className="btn btn-small btn-ghost" type="button" onClick={() => set({ folder: undefined })}>
                  Unpin
                </button>
              )}
            </div>
          )}
          {repeat !== 'once' && (
            <p className="helper">
              {folderNote ??
                (!mainFolder
                  ? 'Pick a main folder first to pin one of its folders here.'
                  : !block.folder
                    ? 'Its files go on the classes one by one, in name order, as their topics.'
                    : fileCount === -1
                      ? 'This folder can’t be found. It may have been moved or renamed.'
                      : `${fileCount === null ? 'Its files go' : fileCount === 1 ? 'Its 1 file goes' : `Its ${fileCount} files go`} on the classes from the next one on, one each. Files added later join at the end; a class with a typed topic, such as a test, is skipped.`)}
            </p>
          )}
        </div>
        <label className="check-row" data-tour="block-lesson">
          <input type="checkbox" checked={block.countsAsLesson === true} onChange={(e) => set({ countsAsLesson: e.target.checked })} />
          Counts as a lesson
        </label>
        {!tagged && (
          <label className="check-row">
            <input type="checkbox" checked={asPreset} onChange={(e) => setAsPreset(e.target.checked)} />
            Also save as a preset
          </label>
        )}
        <div className="dialog-actions" data-tour="block-save">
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
      <Tour id="blockEdit" inDialog />
    </Dialog>
  )
}
