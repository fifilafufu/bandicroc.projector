import { useContext, useEffect, useState } from 'react'
import { DAY_MINUTES, firstCharacter, parseTime, timeBoxValue } from '../../shared/blocks'
import { addDays, extraWeeks, isWebLink, numberedTopic, scheduleText, type CalendarClass, type TopicEdit } from '../../shared/classes'
import { upcomingGoals } from '../../shared/goals'
import { dayKey, dayLabel } from '../../shared/lessons'
import type { BlockSchedule, ClassRecord, Goal, TimeBlock } from '../../shared/types'
import { weekdayOf } from '../../shared/week'
import { Dialog } from '../components/Dialog'
import { Tour, TourContext } from '../tour/Tour'
import { DialogSection, useSections } from './DialogSection'
import { clearFiles, fileName, ownerOf, shownPath, startingLayout, upcomingClasses, type ClassSlot, type FolderLayout } from '../../shared/folders'
import { FolderFilesDialog } from './FolderFilesDialog'
import { EmojiChooser } from './EmojiChooser'
import { CalendarFiles, folderFiles } from './files'
import { LENGTHS, lengthLabel } from './PresetDialog'
import { WeekdayPicker } from './WeekdayPicker'
import { DatesPicker } from './DatesPicker'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A block being added (no id yet) or edited. */
export type BlockDraft = Omit<TimeBlock, 'id'> & { id?: string }

type Repeat = 'weekly' | 'every' | 'weeks' | 'once' | 'dates'

const REPEATS: { value: Repeat; label: string }[] = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'every', label: 'Every few days' },
  { value: 'weeks', label: 'Every few weeks' },
  { value: 'once', label: 'One time' },
  { value: 'dates', label: 'Custom' }
]

export function BlockDialog({
  draft,
  item,
  tagged,
  weekDates,
  daysOff,
  goals,
  reach,
  run,
  onClose,
  onSave,
  onDelete,
  onCancelClass,
  onMoveClass,
  onPutBack,
  blocks,
  records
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
  /** How many blocks after the clicked one carry its topic now and whether they count up, and how many carry its link. */
  run: { following: number; numbered: boolean; link: number }
  onClose: () => void
  /** `gap`: the weeks on top of the usual gap after this class, if there's a choice. */
  /** `files`: how the pinned folder's files go on the classes, when set in the Files dialog; `classFiles`: the files of the clicked class, when changed. */
  onSave: (block: BlockDraft, asPreset: boolean, topics: TopicEdit[], gap?: number, files?: { layout?: FolderLayout; classFiles?: string[] }) => void
  onDelete: () => void
  onCancelClass: (cancelled: boolean) => void
  onMoveClass: () => void
  onPutBack: () => void
  /** All blocks and class records, to show which classes get which files. */
  blocks: TimeBlock[]
  records: ClassRecord[]
}) {
  const [block, setBlock] = useState(draft)
  const [asPreset, setAsPreset] = useState(false)
  const [topic, setTopic] = useState(item?.topic ?? '')
  const [following, setFollowing] = useState(run.following)
  const [numbered, setNumbered] = useState(run.numbered)
  const [linkFollowing, setLinkFollowing] = useState(run.link)
  const [linkLabel, setLinkLabel] = useState(item?.link?.label ?? '')
  const [linkUrl, setLinkUrl] = useState(item?.link?.url ?? '')
  const set = (patch: Partial<BlockDraft>) => setBlock((b) => ({ ...b, ...patch }))
  const { mainFolders } = useContext(CalendarFiles)
  const tours = useContext(TourContext)
  const hasFolders = mainFolders.length > 0
  const [folderNote, setFolderNote] = useState<string | null>(null)
  // The pinned folder's files (null while reading, 'missing' when it can't be read).
  const [folderList, setFolderList] = useState<string[] | 'missing' | null>(null)
  useEffect(() => {
    let current = true
    setFolderList(null)
    if (block.folder) folderFiles(block.folder).then((files) => current && setFolderList(files ?? 'missing'))
    return () => void (current = false)
  }, [block.folder])
  // How the files go on the classes, once set in the Files dialog.
  const [layout, setLayout] = useState<FolderLayout | undefined>(undefined)
  // The Files dialog, open with the layout it starts from.
  const [arranging, setArranging] = useState<{ folder: string; initial: FolderLayout; classes: ClassSlot[] } | null>(null)
  // The files of the clicked class, as changed here.
  const [classFiles, setClassFiles] = useState(item?.files ?? [])
  const classFilesChanged = classFiles.join('|') !== (item?.files ?? []).join('|')

  /** Opens the Files dialog for `folder` with the block as set now. `fresh`: a folder just picked, which starts clean. */
  async function arrange(folder: string, fresh: boolean) {
    const files = await folderFiles(folder)
    if (!files) return setFolderNote('This folder can’t be read.')
    const today = dayKey(new Date())
    const now = { ...result(), id: draft.id ?? 'new', folder, ...(fresh && { folderStart: undefined, leftOut: undefined }) } as TimeBlock
    // The files on classes from today on are the old folder's.
    const current = fresh ? clearFiles(blocks, records, now, today) : records
    const initial = layout && !fresh ? layout : startingLayout(blocks, current, daysOff, now, files, today)
    const classes = upcomingClasses(blocks, current, daysOff, now, today, files.length * 2 + 20).filter((c) => !c.topic)
    setArranging({ folder, initial, classes })
  }

  async function pinFolder() {
    if (!hasFolders) return
    const picked = await window.api.pickFolder({ title: 'Choose a folder to pin to this block', defaultPath: block.folder ?? mainFolders[0] })
    if (!picked) return
    const inside = ownerOf(mainFolders, picked) !== null
    setFolderNote(inside ? null : 'Pick a folder inside one of your main folders (they’re on Home; add one there).')
    if (inside) await arrange(picked, picked.toLowerCase() !== block.folder?.toLowerCase())
  }

  const saved = draft.schedule
  const clickedDate = item?.shownOn ?? weekDates[draft.weekday]
  const [repeat, setRepeat] = useState<Repeat>(draft.date ? 'once' : saved?.kind === 'every' || saved?.kind === 'weeks' || saved?.kind === 'dates' ? saved.kind : 'weekly')
  const [date, setDate] = useState(draft.date ?? clickedDate)
  const [weekdays, setWeekdays] = useState(saved?.kind === 'weekdays' ? saved.weekdays : [draft.weekday])
  const [pickedDates, setPickedDates] = useState(saved?.kind === 'dates' ? saved.dates : [draft.date ?? clickedDate])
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
    repeat === 'dates'
      ? { kind: 'dates', dates: pickedDates }
      : repeat === 'every'
      ? { kind: 'every', days: everyDays, from: startDate, ...period }
      : repeat === 'weeks'
      ? { kind: 'weeks', weeks: everyWeeks, from: startDate, ...period, ...(saved?.kind === 'weeks' && saved.gaps && { gaps: saved.gaps }) }
      : repeat === 'weekly' && (weekdays.length !== 1 || from || until)
        ? { kind: 'weekdays', weekdays, ...(from && { from }), ...period }
        : undefined

  const periodOk = repeat === 'once' || repeat === 'dates' || !until || until >= (counted ? startDate : from)
  const whenOk = repeat === 'once' ? date !== '' : repeat === 'dates' ? pickedDates.length > 0 : repeat === 'every' ? everyDays >= 1 : repeat === 'weeks' ? everyWeeks >= 1 : weekdays.length > 0
  // A link needs an http(s) address; "What it says" alone isn't one.
  const linkProblem = !linkUrl.trim() ? (linkLabel.trim() ? 'Add the link itself under Your link.' : null) : isWebLink(linkUrl) ? null : 'The link must start with http:// or https://.'
  const ready = block.title.trim() !== '' && block.end > block.start && whenOk && periodOk && linkProblem === null

  /** The block as set here. Only what belongs to its way of repeating is kept. */
  function result(): BlockDraft {
    const { date: _date, schedule: _schedule, note: _note, folder: _folder, folderStart, perClass, leftOut, ...rest } = block
    const title = block.title.trim()
    const note = block.note?.trim()
    const pinned = block.folder && repeat !== 'once' ? { folder: block.folder, ...(folderStart && { folderStart }), ...(perClass && perClass > 1 && { perClass }), ...(leftOut?.length && { leftOut }) } : {}
    const details = { ...(note && { note }), ...pinned }
    if (repeat === 'once') return { ...rest, ...details, title, date, weekday: weekdayOf(date) }
    const weekday = repeat === 'weekly' ? weekdays[0] : repeat === 'dates' ? weekdayOf(pickedDates[0]) : weekdayOf(startDate)
    return { ...rest, ...details, title, weekday, ...(schedule && { schedule }) }
  }

  const linkNow = linkUrl.trim() ? { label: linkLabel.trim(), url: linkUrl.trim() } : null
  const topicChanged = topic.trim() !== (item?.topic ?? '')
  const linkChanged = (linkNow?.label ?? '') !== (item?.link?.label ?? '') || (linkNow?.url ?? '') !== (item?.link?.url ?? '')

  /** "X on 4 blocks, up to Friday…", for a topic or link put on this block and `count` more, `before` having had it. */
  function spreadText(what: (shown: number) => string, count: number, before: number): string {
    const dates = reach(count + 1)
    const last = dayLabel(dates[dates.length - 1], new Date())
    const left = dates.length <= count ? ` That’s all that’s left of this block.` : ''
    const dropped = before > count ? (before - count === 1 ? ' The block after that loses it.' : ` The ${before - count} blocks after that lose it.`) : ''
    return `${what(dates.length)} on ${dates.length === 1 ? '1 block' : `${dates.length} blocks`}, up to ${last}.${left}${dropped}`.replace(/^./, (c) => c.toUpperCase())
  }
  const topicText = () => {
    const name = topic.trim()
    return spreadText((shown) => (name ? (numbered && shown > 1 ? `${numberedTopic(name, 0)} to ${numberedTopic(name, shown - 1)}` : name) : 'No topic'), following, run.following)
  }
  const linkText = () => spreadText(() => (linkNow ? `The link “${linkNow.label || linkNow.url}”` : 'No link'), linkFollowing, run.link)

  /** What was done to the topic and to the link, each with its own "Repeat for". */
  const topicEdits = (): TopicEdit[] => {
    if (!item) return []
    const edits: TopicEdit[] = []
    if (topicChanged || following !== run.following || numbered !== run.numbered) edits.push({ text: topic, following, before: run.following, numbered: numbered && following > 0 })
    if (linkChanged || linkFollowing !== run.link) edits.push({ link: linkNow, following: linkFollowing, before: run.link, numbered: false })
    return edits
  }

  function repeatsText(): string {
    if (repeat === 'once') return 'Shows on this date only.'
    if (!whenOk) return 'Pick at least one day.'
    if (!periodOk) return 'The end must be after the start.'
    return schedule ? scheduleText(schedule, daysOff, dayKey(new Date()), block.end) : 'Repeats every week.'
  }

  const showDay = item && !item.block.date ? item : null
  const tourPending = tours !== null && !tours.seen.includes('blockEdit')
  const { isOpen, toggle } = useSections({ day: true, time: true, details: false, links: false }, tourPending)
  const timeSummary = `${REPEATS.find((r) => r.value === repeat)?.label ?? ''} · ${timeBoxValue(block.start)}–${timeBoxValue(block.end)}`
  const detailsSummary = [block.note?.trim() && 'note', showDay && topic.trim() && 'topic', block.countsAsLesson ? 'tickable' : 'not tickable', asPreset && 'saved as a preset'].filter(Boolean).join(', ')
  const linksSummary = [showDay && linkUrl.trim() && 'link', block.folder && 'folder'].filter(Boolean).join(', ') || 'Nothing set'

  return (
    <Dialog title={draft.id ? 'Edit block' : 'New block'} onClose={onClose}>
      <form
        className="lesson-edit"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) onSave(result(), asPreset, topicEdits(), gapShown ? gap : undefined, { layout, classFiles: classFilesChanged ? classFiles : undefined })
        }}
      >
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
        {item && showDay && (
          <DialogSection title={`This block · ${dayLabel(item.shownOn, new Date())}${item.cancelled ? ' (cancelled)' : ''}`} open={isOpen('day')} onToggle={() => toggle('day')} tour={'block-class'}>
            <div className="class-actions-row">
              <button className="btn btn-small" type="button" onClick={() => onCancelClass(!item.cancelled)}>
                {item.cancelled ? 'Bring back' : 'Cancel this block'}
              </button>
              <button className="btn btn-small" type="button" onClick={onMoveClass}>
                Move this block
              </button>
              {item.moved && (
                <button className="btn btn-small" type="button" onClick={onPutBack}>
                  Put back on {dayLabel(item.date, new Date())}
                </button>
              )}
            </div>
            <p className="helper">{item.cancelled ? 'Cancelled blocks stay crossed out. With another block over them, they hide outside Edit calendar.' : 'A cancelled block stays crossed out. To use its time for something else, put another block over it: it then hides by itself, no need to delete anything.'}</p>
            {gapShown && (
              <>
                <hr className="section-divider" />
                <label className="lesson-field">
                  <span className="field-label">Extra weeks after this block</span>
                  <input className="input every-days" type="number" min={0} value={gap} onChange={(e) => setGap(Math.max(0, Math.floor(Number(e.target.value))))} />
                </label>
                {gap > 0 && (
                  <p className="helper">
                    {everyWeeks + gap} weeks until the next block, on {dayLabel(addDays(item.date, 7 * (everyWeeks + gap)), new Date())}. Every block after that moves along.
                  </p>
                )}
              </>
            )}
          </DialogSection>
        )}
        <DialogSection title="Time" summary={timeSummary} open={isOpen('time')} onToggle={() => toggle('time')}>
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
          {repeat === 'dates' && <DatesPicker picked={pickedDates} onChange={setPickedDates} />}
          {repeat !== 'once' && repeat !== 'dates' && (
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
          <hr className="section-divider" />
          <div className="block-fields" data-tour="block-time">
            {repeat === 'once' && (
              <label className="lesson-field lesson-field-title">
                <span className="field-label">Date</span>
                <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
            )}
            <label className="lesson-field">
              <span className="field-label">From</span>
              <input className="input" type="time" value={timeBoxValue(block.start)} onChange={(e) => set({ start: parseTime(e.target.value) ?? block.start })} />
            </label>
            <label className="lesson-field">
              <span className="field-label">To</span>
              <input className="input" type="time" value={timeBoxValue(block.end)} onChange={(e) => set({ end: parseTime(e.target.value) || DAY_MINUTES })} />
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
        </DialogSection>
        <DialogSection title="Details" summary={detailsSummary} open={isOpen('details')} onToggle={() => toggle('details')}>
          <label className="lesson-field" data-tour="block-details">
            <span className="field-label">Note</span>
            <textarea className="input block-note" rows={2} value={block.note ?? ''} onChange={(e) => set({ note: e.target.value })} placeholder="Such as the room or the teacher" />
          </label>
          {showDay && (
            <>
              <hr className="section-divider" />
              <div className="block-fields">
                <label className="lesson-field lesson-field-title">
                  <span className="field-label">Topic of this block</span>
                  <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Such as Mini test" />
                </label>
                <label className="lesson-field">
                  <span className="field-label">Repeat for</span>
                  <span className="inline-count">
                    <input className="input every-days" type="number" min={0} value={following} onChange={(e) => setFollowing(Math.max(0, Math.floor(Number(e.target.value))))} aria-label="How many more blocks get this topic" />
                    more {following === 1 ? 'block' : 'blocks'}
                  </span>
                </label>
              </div>
              {(following > 0 || run.following > 0) && (
                <>
                  <label className="check-row">
                    <input type="checkbox" checked={numbered} onChange={(e) => setNumbered(e.target.checked)} />
                    Number them
                  </label>
                  <p className="helper">{topicText()}</p>
                </>
              )}
            </>
          )}
          <hr className="section-divider" />
          <label className="check-row" data-tour="block-lesson">
            <input type="checkbox" checked={block.countsAsLesson === true} onChange={(e) => set({ countsAsLesson: e.target.checked })} />
            Counts as tickable
          </label>
          {!tagged && (
            <label className="check-row">
              <input type="checkbox" checked={asPreset} onChange={(e) => setAsPreset(e.target.checked)} />
              Also save as a preset
            </label>
          )}
        </DialogSection>
        <DialogSection title="Links and files" summary={linksSummary} open={isOpen('links')} onToggle={() => toggle('links')}>
          {showDay && (
            <>
              <span className="section-label">Web link</span>
              <div className="block-fields" data-tour="block-link">
                <label className="lesson-field">
                  <span className="field-label">What it says</span>
                  <input className="input" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} placeholder="Such as Join Zoom" />
                </label>
                <label className="lesson-field lesson-field-title">
                  <span className="field-label">Your link</span>
                  <input className="input" inputMode="url" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://…" spellCheck={false} />
                </label>
                <label className="lesson-field">
                  <span className="field-label">Repeat for</span>
                  <span className="inline-count">
                    <input className="input every-days" type="number" min={0} value={linkFollowing} onChange={(e) => setLinkFollowing(Math.max(0, Math.floor(Number(e.target.value))))} aria-label="How many more blocks get this link" />
                    more
                  </span>
                </label>
              </div>
              {linkProblem && <p className="helper error">{linkProblem}</p>}
              {(linkFollowing > 0 || run.link > 0) && <p className="helper">{linkText()}</p>}
            </>
          )}
          {repeat !== 'once' && (
            <>
              {showDay && <hr className="section-divider" />}
              <span className="section-label" data-tour="block-folder">Pinned folder</span>
            </>
          )}
          {repeat !== 'once' && (
            <div className="block-folder">
              <span className="block-folder-name">{block.folder ? `📁 ${shownPath(mainFolders, block.folder)}` : 'No folder pinned'}</span>
              {block.folder && (
                <button className="btn btn-small" type="button" onClick={() => void arrange(block.folder!, false)} disabled={!Array.isArray(folderList)}>
                  Files…
                </button>
              )}
              <button className="btn btn-small" type="button" onClick={() => void pinFolder()} disabled={!hasFolders}>
                {block.folder ? 'Change…' : 'Pin a folder…'}
              </button>
              {block.folder && (
                <button
                  className="btn btn-small btn-ghost"
                  type="button"
                  onClick={() => {
                    set({ folder: undefined, folderStart: undefined, perClass: undefined, leftOut: undefined })
                    setLayout(undefined)
                    setClassFiles(item?.files ?? [])
                  }}
                >
                  Unpin
                </button>
              )}
            </div>
          )}
          {repeat !== 'once' && (
            <p className="helper">
              {folderNote ??
                (!hasFolders
                  ? 'Pick a main folder first to pin one of its folders here.'
                  : !block.folder
                    ? 'Its files go on the blocks one by one, in name order, as their topics.'
                    : folderList === 'missing'
                      ? 'This folder can’t be found. It may have been moved or renamed.'
                      : `${folderList === null ? 'Its files go' : folderList.length === 1 ? 'Its 1 file goes' : `Its ${folderList.length} files go`} on the blocks, ${(block.perClass ?? 1) === 1 ? 'one' : block.perClass} per block${layout ? ', as set in Files… once you Save' : ''}. Files… picks which ones, their order and the first block. Files added later join at the end.`)}
            </p>
          )}
          {item && showDay && (
            <>
              {block.folder && Array.isArray(folderList) && (
                <div className="lesson-field" data-tour="block-class-files">
                  <span className="field-label">Files of this block</span>
                  {classFiles.map((file) => (
                    <div key={file} className="block-folder">
                      <span className="block-folder-name" title={file}>
                        📄 {fileName(file)}
                      </span>
                      <button
                        className="icon-btn icon-btn-small"
                        type="button"
                        title="Take it off this block"
                        aria-label={`Take ${fileName(file)} off this block`}
                        onClick={() => {
                          setClassFiles(classFiles.filter((f) => f !== file))
                          // Taken off by hand, it doesn't come back by itself.
                          set({ leftOut: [...new Set([...(block.leftOut ?? []), file])] })
                        }}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <select
                    className="input"
                    value=""
                    onChange={(e) => {
                      const file = e.target.value
                      if (!file) return
                      setClassFiles([...classFiles, file])
                      set({ leftOut: (block.leftOut ?? []).filter((f) => f !== file) })
                    }}
                    aria-label="Add a file from the folder"
                  >
                    <option value="">Add from the folder…</option>
                    {folderList
                      .filter((f) => !classFiles.includes(f))
                      .map((f) => (
                        <option key={f} value={f}>
                          {fileName(f)}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </>
          )}
        </DialogSection>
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
      {arranging && (
        <FolderFilesDialog
          folder={shownPath(mainFolders, arranging.folder)}
          initial={arranging.initial}
          classes={arranging.classes}
          onClose={() => setArranging(null)}
          onSave={(next) => {
            set({ folder: arranging.folder, folderStart: next.start, perClass: next.perClass, leftOut: next.leftOut })
            setLayout(next)
            setArranging(null)
          }}
        />
      )}
    </Dialog>
  )
}
