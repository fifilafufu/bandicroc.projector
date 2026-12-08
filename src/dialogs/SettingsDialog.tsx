import { useEffect, useRef, useState } from 'react'
import { cleanOwnerName } from '../../shared/docx'
import type { ShortcutMap } from '../../shared/shortcuts'
import { cleanLatitude, LATITUDE_MAX, sunTimes } from '../../shared/sun'
import { timeLabel } from '../../shared/blocks'
import type { ZenNights } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { Help } from '../components/Help'
import { BackupDialog } from './BackupDialog'
import { ResetDialog } from './ResetDialog'
import { ShortcutsEditor } from './ShortcutsEditor'
import { errorText } from '../app/errorText'
import { clockNow, TIME_FORMATS, WEEK_STARTS, type ClockSettings } from '../../shared/clock'
import { ZonePicker } from '../components/ZonePicker'
import { playChime } from '../app/chime'

/** A long path as its last two folders, so the part that tells folders apart shows: "…\lekcje\Maths". */
export function shortPath(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean)
  return parts.length > 3 ? `…\\${parts.slice(-2).join('\\')}` : path
}

/** A part of Settings in its own window; closing it goes back to Settings. */
type Page = 'shortcuts' | 'reset' | 'backup'

/** Typed in Settings, they turn dev mode (the Test time and Test date panel) on and off. */
const DEV_ON = 'DEV.NOW'
const DEV_OFF = 'DEV.GONE'
const DEV_LONGEST = Math.max(DEV_ON.length, DEV_OFF.length)

export function SettingsDialog({
  ownerName,
  onOwnerNameChange,
  signWork,
  onSignWorkChange,
  mainFolders,
  notifications,
  breakNotifications,
  notificationSound,
  onNotificationSoundChange,
  latitude,
  onLatitudeChange,
  nights,
  onNightsChange,
  shortcuts,
  onAddFolder,
  onRemoveFolder,
  onNotificationsChange,
  onBreakNotificationsChange,
  onShortcutsChange,
  onOpenAppearance,
  toursSeen,
  toursOn,
  onToursOnChange,
  onShowTours,
  onDevModeChange,
  clock,
  onClockChange,
  onClose
}: {
  /** My name, at the start of the file name of a filled-in worksheet. */
  ownerName: string
  onOwnerNameChange: (name: string) => void
  /** Sign my work: my name in file names and on pages. */
  signWork: boolean
  onSignWorkChange: (on: boolean) => void
  mainFolders: string[]
  notifications: boolean
  breakNotifications: boolean
  notificationSound: boolean
  onNotificationSoundChange: (on: boolean) => void
  latitude: number
  onLatitudeChange: (latitude: number) => void
  nights: ZenNights
  onNightsChange: (nights: ZenNights) => void
  shortcuts: ShortcutMap
  onAddFolder: () => void
  /** Takes a main folder off Home; nothing on disk changes. */
  onRemoveFolder: (index: number) => void
  onNotificationsChange: (on: boolean) => void
  onBreakNotificationsChange: (on: boolean) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
  onOpenAppearance: () => void
  /** Some tour was seen already, so there is something to show again. */
  toursSeen: boolean
  toursOn: boolean
  onToursOnChange: (on: boolean) => void
  onShowTours: () => void
  /** The hidden dev mode switch, typed in Settings. */
  onDevModeChange: (on: boolean) => void
  /** 12/24-hour, time zone and first day of the week. */
  clock: ClockSettings
  onClockChange: (patch: Partial<ClockSettings>) => void
  onClose: () => void
}) {
  const [page, setPage] = useState<Page | null>(null)
  const [devNote, setDevNote] = useState<string | null>(null)
  // A hidden switch: typing DEV.NOW anywhere in Settings turns dev mode on, DEV.GONE turns it off.
  const devChange = useRef(onDevModeChange)
  devChange.current = onDevModeChange
  useEffect(() => {
    let typed = ''
    const onKey = (e: KeyboardEvent) => {
      if (e.key.length !== 1) return
      typed = (typed + e.key.toUpperCase()).slice(-DEV_LONGEST)
      const on = typed.endsWith(DEV_ON) ? true : typed.endsWith(DEV_OFF) ? false : null
      if (on === null) return
      typed = ''
      devChange.current(on)
      setDevNote(on ? 'Dev mode is on: Test time and Test date show on the Calendar.' : 'Dev mode is off.')
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  const back = () => setPage(null)
  const [nameText, setNameText] = useState(ownerName)
  const [backupNote, setBackupNote] = useState<{ text: string; error?: boolean } | null>(null)

  if (page === 'reset') return <ResetDialog onClose={back} />
  if (page === 'backup') return <BackupDialog onClose={back} />
  if (page === 'shortcuts')
    return (
      <Dialog title="Keyboard shortcuts" onClose={back} className="dialog-settings">
        <ShortcutsEditor shortcuts={shortcuts} onChange={onShortcutsChange} />
      </Dialog>
    )

  async function exportAll() {
    setBackupNote(null)
    try {
      const saved = await window.api.exportBackup()
      if (saved) setBackupNote({ text: `Saved as ${saved}.` })
    } catch (error) {
      setBackupNote({ text: `Couldn’t save it: ${errorText(error)}`, error: true })
    }
  }

  return (
    <Dialog title="Settings" onClose={onClose} className="dialog-bands dialog-settings-bands" steady>
      <div className="wide-body">
        <div className="wide-col">
          <section className="wide-section">
            <h3 className="wide-label">You and the app</h3>
            <div className="setting-line">
              <span className="field-label">
                Appearance<Help>Theme, colours, fonts, corner roundness and interface size.</Help>
              </span>
              <button className="btn btn-small" onClick={onOpenAppearance}>
                Open…
              </button>
            </div>
            <label className="setting-line">
              <span className="field-label">
                My name<Help>Used by Put my name on my work, below.</Help>
              </span>
              <input
                className="input setting-line-input"
                value={nameText}
                placeholder="Full name"
                maxLength={60}
                onChange={(e) => {
                  setNameText(e.target.value)
                  onOwnerNameChange(cleanOwnerName(e.target.value))
                }}
                onBlur={() => setNameText(cleanOwnerName(nameText))}
              />
            </label>
            <label className="check-row">
              <input type="checkbox" checked={signWork} onChange={(e) => onSignWorkChange(e.target.checked)} />
              Put my name on my work
              <Help>On: your name starts the file name of filled-in Word worksheets (“Ada Lovelace Worksheet 3.docx”) and snips, and is the first line of Word copies and answer sheets, a small line on top of exported PDFs and on answer pictures. Off: your name is nowhere. Also in the pop-up after a snip.</Help>
            </label>
            <div className="setting-line">
              <span className="field-label">
                Keyboard shortcuts<Help>The keys for going back, zoom, undo, redo, saving notes and more.</Help>
              </span>
              <button className="btn btn-small" onClick={() => setPage('shortcuts')}>
                Change…
              </button>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={toursOn} onChange={(e) => onToursOnChange(e.target.checked)} />
              Tours
              <Help>
                {!toursOn
                  ? 'Off: no screen shows its tour. Turn on to see them again where they were left.'
                  : toursSeen
                    ? 'A short tour the first time each screen opens. Show again shows every tour the next time its screen opens.'
                    : 'A short tour the first time each screen opens.'}
              </Help>
              <button
                type="button"
                className="btn btn-small check-row-preview"
                disabled={!toursOn || !toursSeen}
                onClick={(e) => {
                  e.preventDefault()
                  onShowTours()
                }}
              >
                Show again
              </button>
            </label>
          </section>
          <CalendarSettings
            latitude={latitude}
            onLatitudeChange={onLatitudeChange}
            nights={nights}
            onNightsChange={onNightsChange}
            notifications={notifications}
            onNotificationsChange={onNotificationsChange}
            breakNotifications={breakNotifications}
            onBreakNotificationsChange={onBreakNotificationsChange}
            notificationSound={notificationSound}
            onNotificationSoundChange={onNotificationSoundChange}
            clock={clock}
            onClockChange={onClockChange}
          />
        </div>
        <div className="wide-col">
          <section className="wide-section">
            <h3 className="wide-label">Folders</h3>
            <div className="lesson-field">
              <span className="field-label">
                Main folders<Help>Their folders are the tiles on Home. Remove takes one off Home; nothing on disk changes.</Help>
              </span>
              {mainFolders.length === 0 && <p className="helper">Not chosen yet.</p>}
              {mainFolders.map((folder, index) => (
                <div key={folder} className="setting-folder">
                  <code className="path" title={folder}>
                    {shortPath(folder)}
                  </code>
                  <button className="btn btn-small btn-ghost" onClick={() => onRemoveFolder(index)}>
                    Remove
                  </button>
                </div>
              ))}
              <div>
                <button className="btn btn-small" onClick={onAddFolder}>
                  Add a folder…
                </button>
              </div>
            </div>
            <AppFolderRow />
            <ScreenshotsRow />
          </section>
          <section className="wide-section">
            <h3 className="wide-label">Backup</h3>
            <div className="setting-line">
              <span className="field-label">
                All settings<Help>Everything the app keeps in one file, to back it up or bring it to another PC: appearance, shortcuts, calendar, key dates, folders and more. Import brings it back whole or by part.</Help>
              </span>
              <span className="setting-buttons">
                <button className="btn btn-small" onClick={() => void exportAll()}>
                  Export…
                </button>
                <button className="btn btn-small" onClick={() => setPage('backup')}>
                  Import…
                </button>
              </span>
            </div>
            {backupNote && <p className={`helper${backupNote.error ? ' error' : ''}`}>{backupNote.text}</p>}
            <div className="setting-line">
              <span className="field-label">
                Reset everything<Help>Deletes all settings, themes, the calendar and key dates, and the app folders you tick, and starts again like a new install. Your original files stay.</Help>
              </span>
              <button className="btn btn-small btn-danger" onClick={() => setPage('reset')}>
                Reset…
              </button>
            </div>
          </section>
          {devNote && (
            <p className="helper" role="status">
              {devNote}
            </p>
          )}
        </div>
      </div>
      <div className="dialog-actions">
        <button className="btn btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </Dialog>
  )
}

/** Where the app folder is, a button to open it in Explorer, and Change… to move it. */
function AppFolderRow() {
  const [folder, setFolder] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [moving, setMoving] = useState(false)
  useEffect(() => {
    window.api.appFolder().then(setFolder, () => setFolder(null))
  }, [])
  async function change() {
    setProblem(null)
    setMoving(true)
    try {
      const moved = await window.api.chooseAppFolder()
      if (moved) setFolder(moved)
    } catch (error) {
      const message = errorText(error)
      setProblem(/EBUSY|EPERM/.test(message) ? 'A file in it is open in another program. Close it and try again.' : message)
    } finally {
      setMoving(false)
    }
  }
  return (
    <div className="lesson-field">
      <span className="field-label">
        App folder<Help>My notes, Import-export notes and Import-export settings are kept here. Change… moves it, with everything in it.</Help>
      </span>
      <div className="setting-folder">
        <code className="path" title={folder ?? ''}>
          {folder ? shortPath(folder) : '…'}
        </code>
        <span className="setting-buttons">
          <button className="btn btn-small" onClick={() => void window.api.openAppFolder()}>
            Open
          </button>
          <button className="btn btn-small" onClick={() => void change()} disabled={moving}>
            {moving ? 'Moving…' : 'Change…'}
          </button>
        </span>
      </div>
      {problem && <p className="helper error">{problem}</p>}
    </div>
  )
}

/** Where snips are saved (Screenshots in the app folder unless another folder is picked), with Open, Change… and Default. */
function ScreenshotsRow() {
  const [folder, setFolder] = useState<string | null>(null)
  const [chosen, setChosen] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  useEffect(() => {
    window.api.screenshotFolder().then(setFolder, () => setFolder(null))
    window.api.getSettings().then((s) => setChosen(s.screenshotFolder !== null), () => {})
  }, [])
  async function change() {
    setProblem(null)
    try {
      const picked = await window.api.chooseScreenshotFolder()
      if (picked) {
        setFolder(picked)
        setChosen(true)
      }
    } catch (error) {
      setProblem(errorText(error))
    }
  }
  async function toDefault() {
    setProblem(null)
    setFolder(await window.api.defaultScreenshotFolder())
    setChosen(false)
  }
  return (
    <div className="lesson-field">
      <span className="field-label">
        Screenshots<Help>Where snips are saved, as soon as the box is let go. Snip with the snip key (Ctrl+Shift+S unless changed under Keyboard shortcuts) over any program while the app is open.</Help>
      </span>
      <div className="setting-folder">
        <code className="path" title={folder ?? ''}>
          {folder ? shortPath(folder) : '…'}
        </code>
        <span className="setting-buttons">
          <button className="btn btn-small" onClick={() => void window.api.openScreenshotFolder()}>
            Open
          </button>
          <button className="btn btn-small" onClick={() => void change()}>
            Change…
          </button>
          {chosen && (
            <button className="btn btn-small btn-ghost" onClick={() => void toDefault()}>
              Default
            </button>
          )}
        </span>
      </div>
      {problem && <p className="helper error">{problem}</p>}
    </div>
  )
}

/** Time format, time zone, first day of the week, latitude, zen nights and notifications. */
function CalendarSettings({
  clock,
  onClockChange,
  latitude,
  onLatitudeChange,
  nights,
  onNightsChange,
  notifications,
  breakNotifications,
  notificationSound,
  onNotificationSoundChange,
  onNotificationsChange,
  onBreakNotificationsChange
}: {
  latitude: number
  onLatitudeChange: (latitude: number) => void
  nights: ZenNights
  onNightsChange: (nights: ZenNights) => void
  notifications: boolean
  breakNotifications: boolean
  notificationSound: boolean
  onNotificationSoundChange: (on: boolean) => void
  onNotificationsChange: (on: boolean) => void
  onBreakNotificationsChange: (on: boolean) => void
  clock: ClockSettings
  onClockChange: (patch: Partial<ClockSettings>) => void
}) {
  // Typed freely, saved when it's a whole number in range.
  const [latText, setLatText] = useState(String(latitude))
  const sun = sunTimes(clockNow(), latitude)
  return (
    <section className="wide-section">
      <h3 className="wide-label">Calendar</h3>
      <div className="setting-line">
        <span className="field-label">
          Time<Help>How every time in the app shows: the calendar, Zen, the block dialog, key dates and notifications.</Help>
        </span>
        <div className="segmented" role="group" aria-label="Time">
          {TIME_FORMATS.map((format) => (
            <button key={format} type="button" className={clock.timeFormat === format ? 'active' : ''} aria-pressed={clock.timeFormat === format} onClick={() => onClockChange({ timeFormat: format })}>
              {timeLabel(13 * 60, format)}
            </button>
          ))}
        </div>
      </div>
      <div className="setting-line">
        <span className="field-label">
          My time zone
          <Help>
            The clock the calendar lives on: now, today, the now line, Zen’s time of day and notifications. Blocks keep their times. Pick another to live on its time, such as UTC−5 for New York in winter on a PC in Poland. The zones go from UTC−12 to UTC+12, each with well-known places on it in winter, and don’t change for summer time (Berlin is UTC+2 in summer).
          </Help>
        </span>
        <ZonePicker value={clock.timeZone} onChange={(timeZone) => onClockChange({ timeZone })} />
      </div>
      <div className="setting-line">
        <span className="field-label">
          Week starts<Help>The first day of the week in the Week, Month and Year views, the month calendars and Time per block. Any day can start it. Your blocks keep their days.</Help>
        </span>
        <div className="segmented week-start" role="group" aria-label="Week starts">
          {WEEK_STARTS.map((start) => (
            <button key={start} type="button" className={clock.weekStart === start ? 'active' : ''} aria-pressed={clock.weekStart === start} title={start[0].toUpperCase() + start.slice(1)} onClick={() => onClockChange({ weekStart: start })}>
              {start[0].toUpperCase() + start.slice(1, 3)}
            </button>
          ))}
        </div>
      </div>
      <label className="setting-line">
        <span className="field-label">
          Latitude
          <Help>
            When evening comes in the zen scenes and day themes, in degrees north (negative for south). Today: sunrise {timeLabel(sun.sunrise)}, sunset {timeLabel(sun.sunset)}.
          </Help>
        </span>
        <span className="setting-unit-box">
          <input
            className="input setting-number"
            type="number"
            min={-LATITUDE_MAX}
            max={LATITUDE_MAX}
            step={1}
            value={latText}
            aria-label="Latitude in degrees, negative for south"
            onChange={(e) => {
              setLatText(e.target.value)
              const value = Number(e.target.value)
              if (e.target.value.trim() !== '' && Number.isInteger(value) && cleanLatitude(value) === value) onLatitudeChange(value)
            }}
            onBlur={() => setLatText(String(latitude))}
          />
          <span className="setting-unit">°N</span>
        </span>
      </label>
      <div className="setting-line">
        <span className="field-label">
          Zen nights<Help>How the zen scenes look after sunset. Crisp: cool, deep blue nights. Balmy: warmer, a violet dusk and turquoise water.</Help>
        </span>
        <div className="segmented" role="group" aria-label="Zen nights">
          {(
            [
              ['crisp', 'Crisp'],
              ['balmy', 'Balmy']
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" className={nights === value ? 'active' : ''} aria-pressed={nights === value} onClick={() => onNightsChange(value)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <label className="check-row">
        <input type="checkbox" checked={notifications} onChange={(e) => onNotificationsChange(e.target.checked)} />
        Notifications
        <Help>5 minutes before a block with a tick circle, while the app is open.</Help>
        <PreviewButton label="Show a sample notification" onClick={() => void window.api.previewNotification('block')} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={breakNotifications} onChange={(e) => onBreakNotificationsChange(e.target.checked)} />
        Break notifications
        <Help>When a break inside a block starts and when it ends, while the app is open.</Help>
        <PreviewButton label="Show a sample break notification" onClick={() => void window.api.previewNotification('break')} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={notificationSound} disabled={!notifications && !breakNotifications} onChange={(e) => onNotificationSoundChange(e.target.checked)} />
        Play a sound
        <Help>The app chimes with each notification. You hear it even in a full-screen game, where Windows Focus assist hides notifications and keeps them quiet (they wait in the Action Center).</Help>
        <PreviewButton label="Play the chime" onClick={playChime} />
      </label>
    </section>
  )
}

/** A small Preview button at the end of a setting row; it never ticks the row's box. */
function PreviewButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="btn btn-small check-row-preview"
      title={label}
      onClick={(e) => {
        e.preventDefault()
        onClick()
      }}
    >
      Preview
    </button>
  )
}
