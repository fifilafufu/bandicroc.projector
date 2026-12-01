import { breaksIn, timeLabel } from '../../shared/blocks'
import { didTimes, minutesLeft, minutesUntil, untilText, type CalendarClass } from '../../shared/classes'
import { actualMinutes } from '../../shared/timeSpent'
import { dayKey, dayLabel, progressState, type ProgressState } from '../../shared/lessons'
import { useContext, useEffect, useRef, useState } from 'react'
import { fileName, shownTopic } from '../../shared/folders'
import { Dialog } from '../components/Dialog'
import { CalendarFiles } from './files'
import { FileIcon, LinkIcon, PencilIcon } from '../components/icons'
import { DidTimes } from './DidTimes'
import { LateMenu, lateMenuPlace, type Late } from './ProgressCircle'
import type { LateChoice } from '../../shared/classes'
import type { ClassLink } from '../../shared/types'

const STATES: Record<ProgressState, string> = { 'not-started': 'Not started', started: 'Started', done: 'Done' }
/** What a click on the state pill does, as the tick circle. */
const NEXT: Record<ProgressState, string> = { 'not-started': 'Click to mark it started', started: 'Click to mark it done', done: 'Click to set it back to not started' }

/** 2h 45 min, 1h, 30 min. */
function lengthLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return [h > 0 && `${h}h`, m > 0 && `${m} min`].filter(Boolean).join(' ')
}

/** What the calendar knows about one class, to read only. */
export function ClassDetails({
  item,
  title,
  marked,
  now,
  onClose,
  onTimes,
  onBringBack,
  onAdvance,
  late,
  onLate,
  inside = []
}: {
  item: CalendarClass
  /** Blocks shown as a break inside this one: their time is left out of its length, like its own breaks. */
  inside?: { start: number; end: number }[]
  title: string
  marked: boolean
  now: Date
  onClose: () => void
  /** Started and done times changed on the Did line. */
  onTimes?: (from: number, to: number) => void
  /** Takes back the cancelling of a cancelled block. */
  onBringBack?: () => void
  /** The state pill as the tick circle: not started, started, done, and back. */
  onAdvance?: () => void
  /** The block is over: its planned times, for the choice the state pill then asks instead of moving on. */
  late?: Late
  /** What was picked: done as planned, done at other times, or it didn't happen. */
  onLate?: (choice: LateChoice) => void
}) {
  const [changing, setChanging] = useState(false)
  const pill = useRef<HTMLButtonElement>(null)
  const [asking, setAsking] = useState<{ left: number; top: number } | null>(null)
  const did = marked && !item.cancelled ? didTimes(item) : null
  const { block } = item
  const left = item.cancelled ? null : minutesLeft(item.shownOn, item.start, item.end, dayKey(now), now.getHours() * 60 + now.getMinutes())
  const topic = shownTopic(item)
  const until = item.cancelled ? null : minutesUntil(item.shownOn, item.start, now)
  const state = item.cancelled ? 'cancelled' : marked ? progressState(item) : null
  const hasMaterials = item.link !== undefined || (item.files?.length ?? 0) > 0
  // Blocks shown as breaks inside this one count as its breaks, as in Time per block.
  const withInside = { ...item, block: { ...block, breaks: [...(block.breaks ?? []), ...inside.map((b) => ({ title: '', start: b.start - item.start, minutes: b.end - b.start }))] } }
  const didMinutes = did ? actualMinutes(withInside) : 0
  const didPaused = did ? Math.max(0, did.to - did.from - didMinutes) : 0
  const asks = !!late && !!onLate && (state === 'not-started' || state === 'started')
  const paused = item.cancelled ? 0 : [...breaksIn(block.breaks, item.start, item.end), ...inside].reduce((sum, b) => sum + b.end - b.start, 0)

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="class-details">
        {(topic || state) && (
          <div className="class-head">
            {topic && <p className="class-topic">{topic}</p>}
            {state === 'cancelled' && <span className="class-state cancelled">Cancelled</span>}
            {state && state !== 'cancelled' && (onAdvance ? (
              <button
                ref={pill}
                type="button"
                className={`class-state ${state}`}
                // Over and not done: ask how it went, as the tick circle does, instead of stamping now.
                onClick={(e) => (asks ? setAsking(asking ? null : lateMenuPlace(e.currentTarget)) : onAdvance())}
                title={asks ? 'It’s over: click to say how it went' : NEXT[state]}
                aria-haspopup={asks ? 'menu' : undefined}
                aria-expanded={asks ? !!asking : undefined}
              >
                {STATES[state]}
              </button>
            ) : (
              <span className={`class-state ${state}`}>{STATES[state]}</span>
            ))}
          </div>
        )}

        <dl className="class-facts">
          <dt>When</dt>
          <dd>
            {dayLabel(item.shownOn, now)}
            <span className="class-time">
              {timeLabel(item.start)}–{timeLabel(item.end)} · {lengthLabel(Math.max(0, item.end - item.start - paused)) || '0 min'}
              {paused > 0 && ` (${lengthLabel(paused)} of breaks left out)`}
              {left !== null && <strong> · {lengthLabel(left)} left</strong>}
              {until !== null && <strong> · starts in {untilText(until)}</strong>}
            </span>
          </dd>
          {did && (
            <>
              <dt>Did</dt>
              <dd>
                {changing && onTimes ? (
                  <DidTimes
                    from={did.from}
                    to={did.to}
                    onCancel={() => setChanging(false)}
                    onSave={(from, to) => {
                      onTimes(from, to)
                      setChanging(false)
                    }}
                  />
                ) : (
                  <span className="class-time">
                    {timeLabel(did.from)}–{timeLabel(did.to)} · {lengthLabel(didMinutes) || '0 min'}
                    {didPaused > 0 && ` (${lengthLabel(didPaused)} of breaks left out)`}
                    {onTimes && (
                      <button className="btn btn-small btn-ghost class-did-change" type="button" onClick={() => setChanging(true)} title="Change when it really started and was done">
                        <PencilIcon /> Change
                      </button>
                    )}
                  </span>
                )}
              </dd>
            </>
          )}
        </dl>

        {block.note && <p className="class-note">{block.note}</p>}

        {hasMaterials && (
          <div className="class-materials">
            {item.link && <ClassLinkButton link={item.link} />}
            {item.files?.map((path) => <ClassFile key={path} path={path} classOf={{ blockId: block.id, date: item.date }} onOpened={onClose} />)}
          </div>
        )}

        {item.cancelled &&
          (onBringBack ? (
            <div className="class-bring-back">
              <button className="btn btn-small" type="button" onClick={onBringBack}>
                Bring back
              </button>
              <span className="helper">It shows again as planned, not crossed out.</span>
            </div>
          ) : (
            <p className="helper">To bring it back, click Edit calendar, select it and press the bring-back arrow (or open it and choose Bring back).</p>
          ))}
      </div>
      {asking && asks && (
        <LateMenu
          name={title}
          late={late!}
          at={asking}
          anchor={pill}
          onChoose={(choice) => {
            setAsking(null)
            onLate!(choice)
          }}
          onClose={() => setAsking(null)}
        />
      )}
    </Dialog>
  )
}

/** One file of a class, with Open, or "File not found" when it was moved or deleted. */
/** `classOf`: the day's block it belongs to, which Done at the end of the file ticks. */
export function ClassFile({ path, classOf, onOpened }: { path: string; classOf?: { blockId: string; date: string }; onOpened: () => void }) {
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
        <FileIcon /> {fileName(path)}
      </span>
      {found === false ? (
        <span className="helper">File not found</span>
      ) : (
        <button
          className="btn btn-small btn-primary"
          disabled={found === null}
          onClick={() => {
            void openFile(path, { classOf }).then((opened) => (opened ? onOpened() : setFound(false)))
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
      <span className="class-file-name" title={link.url}>
        <LinkIcon /> {failed ? <span className="error">Couldn’t open this link.</span> : link.label || link.url}
      </span>
      <button className="btn btn-small btn-primary" title={link.url} onClick={() => void window.api.openLink(link.url).then((opened) => setFailed(!opened), () => setFailed(true))}>
        {link.label ? 'Open' : 'Open link'}
      </button>
    </div>
  )
}
