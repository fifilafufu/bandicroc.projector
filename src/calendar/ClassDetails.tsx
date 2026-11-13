import { durationLabel, timeLabel } from '../../shared/blocks'
import { minutesLeft, scheduleText, type CalendarClass } from '../../shared/classes'
import { dayKey, dayLabel, progressState, type ProgressState } from '../../shared/lessons'
import { useContext, useEffect, useState } from 'react'
import { fileName, shownTopic } from '../../shared/folders'
import { Dialog } from '../components/Dialog'
import { CalendarFiles } from './files'
import { LinkIcon } from '../components/icons'
import type { ClassLink } from '../../shared/types'

const STATES: Record<ProgressState, string> = { 'not-started': 'Not started', started: 'Started', done: 'Done' }

/** What the calendar knows about one class, to read only. */
export function ClassDetails({ item, title, daysOff, marked, now, onClose }: { item: CalendarClass; title: string; daysOff: number[]; marked: boolean; now: Date; onClose: () => void }) {
  const { block } = item
  const repeats = block.date ? 'One time' : block.schedule ? scheduleText(block.schedule, daysOff, dayKey(now), block.end) : 'Every week'
  const left = item.cancelled ? null : minutesLeft(item.shownOn, item.start, item.end, dayKey(now), now.getHours() * 60 + now.getMinutes())
  const note = item.cancelled ? 'Cancelled' : item.moved ? `Moved from ${dayLabel(item.date, now)}` : null
  const topic = shownTopic(item)

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="class-details">
        {topic && <p className="block-tag">{topic}</p>}
        <p>
          {dayLabel(item.shownOn, now)}, {timeLabel(item.start)}–{timeLabel(item.end)} · {durationLabel(item.end - item.start)}
          {left !== null && ` · ${durationLabel(left)} left`}
        </p>
        {note && <p>{note}</p>}
        {item.cancelled && <p className="helper">To bring it back, click Edit calendar, select it and press the bring-back arrow (or open it and choose Bring back).</p>}
        {block.note && <p className="class-note">{block.note}</p>}
        {item.link && <ClassLinkButton link={item.link} />}
        {item.files?.map((path) => <ClassFile key={path} path={path} onOpened={onClose} />)}
        <p className="helper">{repeats}</p>
        {marked && !item.cancelled && <p className="helper">{STATES[progressState(item)]}</p>}
      </div>
    </Dialog>
  )
}

/** One file of a class, with Open, or "File not found" when it was moved or deleted. */
export function ClassFile({ path, onOpened }: { path: string; onOpened: () => void }) {
  const { openFile } = useContext(CalendarFiles)
  // Whether the file is still there: null while checking.
  const [found, setFound] = useState<boolean | null>(null)
  useEffect(() => {
    let current = true
    window.api.checkFolder(path).then((check) => current && setFound(check === 'not-a-folder'))
    return () => void (current = false)
  }, [path])

  return (
    <div className="class-file">
      <span className="class-file-name" title={path}>
        📄 {fileName(path)}
      </span>
      {found === false ? (
        <span className="helper">File not found</span>
      ) : (
        <button
          className="btn btn-small btn-primary"
          disabled={found === null}
          onClick={() => {
            void openFile(path).then((opened) => (opened ? onOpened() : setFound(false)))
          }}
        >
          Open
        </button>
      )}
    </div>
  )
}

/** A class's link: opens in the default browser only when clicked (Zoom and the like then open their app). */
function ClassLinkButton({ link }: { link: ClassLink }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="class-file class-link">
      <button className="btn btn-primary" title={link.url} onClick={() => void window.api.openLink(link.url).then((opened) => setFailed(!opened), () => setFailed(true))}>
        <LinkIcon /> {link.label || link.url}
      </button>
      {failed && <span className="helper error">Couldn’t open this link.</span>}
    </div>
  )
}
