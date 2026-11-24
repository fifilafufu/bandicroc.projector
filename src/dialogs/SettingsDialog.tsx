import { useEffect, useRef, useState } from 'react'
import { cleanOwnerName } from '../../shared/docx'
import type { ShortcutMap } from '../../shared/shortcuts'
import { cleanLatitude, LATITUDE_MAX, sunTimes } from '../../shared/sun'
import { timeLabel } from '../../shared/blocks'
import type { ZenNights } from '../../shared/types'
import { Dialog } from '../components/Dialog'
import { BackupDialog } from './BackupDialog'
import { ResetDialog } from './ResetDialog'
import { ShortcutsEditor } from './ShortcutsEditor'
import { errorText } from '../app/errorText'

/** A part of Settings in its own window; closing it goes back to Settings. */
type Page = 'calendar' | 'shortcuts' | 'reset' | 'backup'

/** Settings: one row per part, each opened from its own button. */
/** Typed in Settings, they turn dev mode (the Test time and Test date panel) on and off. */
const DEV_ON = 'DEV.MODE.NOW'
const DEV_OFF = 'DEV.MODE.GONE'
const DEV_LONGEST = Math.max(DEV_ON.length, DEV_OFF.length)

export function SettingsDialog({
  ownerName,
  onOwnerNameChange,
  mainFolders,
  notifications,
  breakNotifications,
  latitude,
  onLatitudeChange,
  nights,
  onNightsChange,
  shortcuts,
  onAddFolder,
  onNotificationsChange,
  onBreakNotificationsChange,
  onShortcutsChange,
  onOpenAppearance,
  toursSeen,
  onShowTours,
  onDevModeChange,
  onClose
}: {
  /** My name, at the start of the file name of a filled-in worksheet. */
  ownerName: string
  onOwnerNameChange: (name: string) => void
  mainFolders: string[]
  notifications: boolean
  breakNotifications: boolean
  latitude: number
  onLatitudeChange: (latitude: number) => void
  nights: ZenNights
  onNightsChange: (nights: ZenNights) => void
  shortcuts: ShortcutMap
  onAddFolder: () => void
  onNotificationsChange: (on: boolean) => void
  onBreakNotificationsChange: (on: boolean) => void
  onShortcutsChange: (shortcuts: ShortcutMap) => void
  onOpenAppearance: () => void
  /** Some tour was seen already, so there is something to show again. */
  toursSeen: boolean
  onShowTours: () => void
  /** The hidden dev mode switch, typed in Settings. */
  onDevModeChange: (on: boolean) => void
  onClose: () => void
}) {
  const [page, setPage] = useState<Page | null>(null)
  const [devNote, setDevNote] = useState<string | null>(null)
  // A hidden switch: typing DEV.MODE.NOW anywhere in Settings turns dev mode on, DEV.MODE.GONE turns it off.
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

  if (page === 'reset') return <ResetDialog onClose={back} />
  if (page === 'backup') return <BackupDialog onClose={back} />
  if (page === 'calendar') return <CalendarSettings latitude={latitude} onLatitudeChange={onLatitudeChange} nights={nights} onNightsChange={onNightsChange} notifications={notifications} onNotificationsChange={onNotificationsChange} breakNotifications={breakNotifications} onBreakNotificationsChange={onBreakNotificationsChange} onClose={back} />
  if (page === 'shortcuts')
    return (
      <Dialog title="Keyboard shortcuts" onClose={back} className="dialog-settings">
        <ShortcutsEditor shortcuts={shortcuts} onChange={onShortcutsChange} />
      </Dialog>
    )

  return (
    <Dialog title="Settings" onClose={onClose} className="dialog-settings">
      <section className="settings-section">
        <Row title="Appearance" text="Theme, colours, fonts, corner roundness and interface size.">
          <button className="btn btn-small" onClick={onOpenAppearance}>
            Open…
          </button>
        </Row>
        <Row title="Calendar" text="Latitude for the zen scenes and day themes, zen nights, and notifications.">
          <button className="btn btn-small" onClick={() => setPage('calendar')}>
            Open…
          </button>
        </Row>
        <Row title="Keyboard shortcuts" text="Change the keys for going back, zoom, undo, redo, saving notes and more.">
          <button className="btn btn-small" onClick={() => setPage('shortcuts')}>
            Open…
          </button>
        </Row>
        <Row title="Tours" text={toursSeen ? 'Each screen shows its short tour again the next time it opens.' : 'Each screen shows its tour the next time it opens.'}>
          <button className="btn btn-small" onClick={onShowTours} disabled={!toursSeen}>
            Show again
          </button>
        </Row>
        <Row title="My name" text="Starts the file name of every Word worksheet you fill in, such as “Ada Lovelace Worksheet 3.docx”.">
          <input
            className="input"
            value={nameText}
            placeholder="Full name"
            aria-label="My name"
            maxLength={60}
            onChange={(e) => {
              setNameText(e.target.value)
              onOwnerNameChange(cleanOwnerName(e.target.value))
            }}
            onBlur={() => setNameText(cleanOwnerName(nameText))}
          />
        </Row>
        <Row title="Main folders" text={mainFolders.length === 0 ? <code className="path">Not chosen yet</code> : `${mainFolders.length === 1 ? '1 folder' : `${mainFolders.length} folders`} on Home. Change or remove them there with Edit.`}>
          <button className="btn btn-small" onClick={onAddFolder}>
            Add…
          </button>
        </Row>
      </section>
      <section className="settings-section">
        <div className="section-title">
          <span>Files</span>
        </div>
        <AppFolderRow />
        <Row title="All settings" text="Everything the app keeps in one file, to back it up or bring it to another PC: appearance, shortcuts, calendar, key dates, folders and more.">
          <button className="btn btn-small" onClick={() => setPage('backup')}>
            Open…
          </button>
        </Row>
      </section>
      <section className="settings-section">
        <div className="section-title">
          <span>Reset</span>
        </div>
        <Row title="Reset everything" text="Deletes all settings, themes, the calendar and key dates, and the app folders you tick, and starts again like a new install. Your original files stay.">
          <button className="btn btn-small btn-danger" onClick={() => setPage('reset')}>
            Reset…
          </button>
        </Row>
      </section>
      {devNote && (
        <p className="helper" role="status">
          {devNote}
        </p>
      )}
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
    <Row
      title="App folder"
      text={
        <>
          My notes, Import-export notes and Import-export settings are kept in <code className="path">{folder ?? '…'}</code>. Change… moves it, with everything in it.
          {problem && <span className="error"> {problem}</span>}
        </>
      }
    >
      <div className="setting-buttons">
        <button className="btn btn-small" onClick={() => void window.api.openAppFolder()}>
          Open
        </button>
        <button className="btn btn-small" onClick={() => void change()} disabled={moving}>
          {moving ? 'Moving…' : 'Change…'}
        </button>
      </div>
    </Row>
  )
}

function Row({ title, text, children }: { title: string; text: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="setting-row">
      <div className="setting-text">
        <div className="field-label">{title}</div>
        <div className="helper">{text}</div>
      </div>
      <div className="setting-control">{children}</div>
    </div>
  )
}

/** Latitude, zen nights and notifications. */
function CalendarSettings({
  latitude,
  onLatitudeChange,
  nights,
  onNightsChange,
  notifications,
  breakNotifications,
  onNotificationsChange,
  onBreakNotificationsChange,
  onClose
}: {
  latitude: number
  onLatitudeChange: (latitude: number) => void
  nights: ZenNights
  onNightsChange: (nights: ZenNights) => void
  notifications: boolean
  breakNotifications: boolean
  onNotificationsChange: (on: boolean) => void
  onBreakNotificationsChange: (on: boolean) => void
  onClose: () => void
}) {
  // Typed freely, saved when it's a whole number in range.
  const [latText, setLatText] = useState(String(latitude))
  const sun = sunTimes(new Date(), latitude)
  return (
    <Dialog title="Calendar settings" onClose={onClose} className="dialog-settings">
      <section className="settings-section">
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Latitude</div>
            <div className="helper">
              When evening comes in the zen scenes and day themes. Today: sunrise {timeLabel(sun.sunrise)}, sunset {timeLabel(sun.sunset)}.
            </div>
          </div>
          <div className="setting-control">
            <input
              className="input"
              type="number"
              min={-LATITUDE_MAX}
              max={LATITUDE_MAX}
              step={1}
              value={latText}
              aria-label="Latitude in degrees, negative for south"
              title="Degrees north; negative for south"
              onChange={(e) => {
                setLatText(e.target.value)
                const value = Number(e.target.value)
                if (e.target.value.trim() !== '' && Number.isInteger(value) && cleanLatitude(value) === value) onLatitudeChange(value)
              }}
              onBlur={() => setLatText(String(latitude))}
            />
            <span className="setting-unit">°N</span>
          </div>
        </label>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Zen nights</div>
            <div className="helper">How the zen scenes look after sunset. Crisp: cool, deep blue nights. Balmy: warmer, a violet dusk and turquoise water.</div>
          </div>
          <div className="setting-control">
            <select className="input" value={nights} onChange={(e) => onNightsChange(e.target.value as ZenNights)}>
              <option value="crisp">Crisp (cool blue)</option>
              <option value="balmy">Balmy (warm violet)</option>
            </select>
          </div>
        </label>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Notifications</div>
            <div className="helper">5 minutes before a block with a tick circle, while the app is open.</div>
          </div>
          <div className="setting-control">
            <input type="checkbox" checked={notifications} onChange={(e) => onNotificationsChange(e.target.checked)} />
          </div>
        </label>
        <label className="setting-row">
          <div className="setting-text">
            <div className="field-label">Break notifications</div>
            <div className="helper">When a break inside a block starts and when it ends, while the app is open.</div>
          </div>
          <div className="setting-control">
            <input type="checkbox" checked={breakNotifications} onChange={(e) => onBreakNotificationsChange(e.target.checked)} />
          </div>
        </label>
      </section>
    </Dialog>
  )
}
