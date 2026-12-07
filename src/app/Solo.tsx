import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { applyClock } from '../../shared/clock'
import { cleanShortcuts } from '../../shared/shortcuts'
import type { FileEntry, Popout, Settings } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { TopBar } from '../components/TopBar'
import { Viewer } from '../screens/Viewer'
import { pressed, setShortcutMap } from './shortcuts'
import { dialogOpen, isTyping, useWindowKeys } from './keys'
import { turned } from '../viewer/rotation'
import { cleanThemeMode, shownThemeId, themeCss, themeFor, type Theme } from '../../shared/theme'
import { documentTheme, type DocColors } from '../../shared/docTheme'
import { cleanLatitude } from '../../shared/sun'
import { useDayMinute } from './dayClock'
import { useWindowsDark } from './useWindowsDark'
import { CopyMenu } from './CopyMenu'

/**
 * A file pulled out of the tabs into a window of its own: only the file, with Back to tabs and the pin that keeps the
 * window on top. It wears the theme as the main window does, and follows every change made there.
 */
export function Solo() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [rec, setRec] = useState<Popout | null>(null)
  const [file, setFile] = useState<FileEntry | null | 'gone'>(null)
  const leaveGuard = useRef<LeaveGuard | null>(null)
  const [themes, setThemes] = useState<Theme[] | null>(null)
  // Theme follows the document: this file's colours, once read.
  const [docColors, setDocColors] = useState<DocColors | null>(null)
  // The top-bar key (T unless changed) hides the top bar here too.
  const [barOff, setBarOff] = useState(false)
  useWindowKeys((e) => {
    if (pressed(e, 'topBar') && !isTyping(e) && !dialogOpen()) {
      e.preventDefault()
      setBarOff((off) => !off)
    }
  })

  // Changes made in the main window (theme, Mode, interface size, keys, time format...) show here at once.
  useEffect(() => window.api.onSettingsChanged((patch) => setSettings((s) => s && { ...s, ...patch })), [])
  useEffect(() => {
    void window.api.getThemes().then(setThemes)
    return window.api.onThemesChanged(() => void window.api.getThemes().then(setThemes))
  }, [])

  // Back to tabs (or let go over the main window's tab row) asks about unsaved work first: the tab opens the saved file.
  const dock = () => {
    const go = () => void window.api.popoutDock()
    if (!leaveGuard.current?.(go)) go()
  }
  const dockRef = useRef(dock)
  dockRef.current = dock
  useEffect(() => window.api.onDockRequest(() => dockRef.current()), [])

  // The theme as the main window shows it (never the zen scene's: this window shows a file), following the time of day.
  const minute = useDayMinute(cleanLatitude(settings?.latitude))
  const windowsDark = useWindowsDark()
  // Only the settings the theme depends on redraw it (the main window saves its place often).
  const look = settings && [settings.themeId, settings.themeMode, settings.blockPalette, settings.zenScene, settings.zenNights, settings.zenTheme, settings.aeroGloss, settings.docTheme, settings.latitude].join('|')
  useLayoutEffect(() => {
    if (!settings || !themes) return
    let style = document.getElementById('live-theme')
    if (!style) {
      style = document.createElement('style')
      style.id = 'live-theme'
      document.head.appendChild(style)
      document.querySelector('link[href^="cmtheme:"]')?.remove()
    }
    const themeId = shownThemeId(settings.themeId, themes, settings.zenTheme, false, settings.zenScene)
    const fixed = settings.docTheme && docColors ? documentTheme(themeFor(themeId, themes, 'light'), docColors) : null
    style.textContent = themeCss({ themeId, saved: themes, palette: settings.blockPalette, minute, scene: settings.zenScene, nights: settings.zenNights, mode: cleanThemeMode(settings.themeMode), windowsDark, fixed, gloss: settings.aeroGloss })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look, themes, minute, windowsDark, docColors])

  useEffect(() => {
    void Promise.all([window.api.getSettings(), window.api.popoutInfo()]).then(async ([s, r]) => {
      setSettings(s)
      setRec(r)
      if (!r) return setFile('gone')
      const level = await window.api.listFolder(r.path.replace(/[\\/][^\\/]*$/, '')).catch(() => null)
      const found = level?.files.find((f) => f.path.toLowerCase() === r.path.toLowerCase()) ?? (await window.api.answerSheetEntry(r.path).catch(() => null))
      setFile(found ?? 'gone')
    })
  }, [])
  useEffect(() => {
    if (file && file !== 'gone') document.title = file.name
  }, [file])

  if (!settings || !rec || !file) return null
  applyClock(settings)
  setShortcutMap(cleanShortcuts(settings.shortcuts))
  const save = (patch: Partial<Settings>) => {
    setSettings((s) => s && { ...s, ...patch })
    return window.api.updateSettings(patch)
  }
  const setPinned = (pinned: boolean) => {
    setRec({ ...rec, pinned })
    void window.api.popoutPin(pinned)
  }

  return (
    <div className="app app-solo">
      {!barOff && <TopBar
        kind="file"
        title={file === 'gone' ? 'File not found' : `${file.name}${rec.notes ? ' (notes)' : ''}`}
        back={{ label: 'Back to tabs', onClick: dock }}
        stat={
          <button className={`btn btn-small${rec.pinned ? ' btn-selected' : ''}`} onClick={() => setPinned(!rec.pinned)} title={rec.pinned ? 'Stays on top of every other window. Click to let it go behind.' : 'Keep this window on top of every other window'} aria-pressed={rec.pinned}>
            {rec.pinned ? 'Pinned on top' : 'Pin on top'}
          </button>
        }
      />}
      <div className="app-body">
        {file === 'gone' ? (
          <div className="empty-back">
            <p className="helper">This file is no longer in your folders.</p>
          </div>
        ) : (
          <Viewer file={file} notes={rec.notes} leaveGuard={leaveGuard} onColors={settings.docTheme ? setDocColors : undefined} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={(pdfSidebar) => void save({ pdfSidebar })} pdfOnePage={settings.pdfOnePage} onPdfOnePageChange={(pdfOnePage) => void save({ pdfOnePage })} notesBar={{ place: settings.notesBar, onChange: (notesBar) => void save({ notesBar }) }} onAnswerWord={(answerWord) => void save({ answerWord })} fillGrows={settings.fillGrows} onFillGrowsChange={(fillGrows) => void save({ fillGrows })} ownerName={settings.ownerName} signWork={settings.signWork} onOwnerName={(ownerName) => save({ ownerName })} resume={{ startAt: rec.at, onPosition: (at) => void window.api.popoutPlace(at) }} rotation={settings.imageRotation[file.path.toLowerCase()]} onRotate={(turn) => void save({ imageRotation: turned(settings.imageRotation, file.path, turn) })} onNotesSaved={rec.notes ? undefined : () => void window.api.popoutNotesSaved()} />
        )}
      </div>
      <CopyMenu />
    </div>
  )
}
