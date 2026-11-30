import { useEffect, useRef, useState } from 'react'
import { applyClock } from '../../shared/clock'
import { cleanShortcuts } from '../../shared/shortcuts'
import type { FileEntry, Popout, Settings } from '../../shared/types'
import type { LeaveGuard } from '../annotate/useSaveCopy'
import { TopBar } from '../components/TopBar'
import { Viewer } from '../screens/Viewer'
import { setShortcutMap } from './shortcuts'

/**
 * A file pulled out of the tabs into a window of its own: only the file, with Back to tabs and the pin that keeps the
 * window on top. Its colours are the theme's as served when it opened.
 */
export function Solo() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [rec, setRec] = useState<Popout | null>(null)
  const [file, setFile] = useState<FileEntry | null | 'gone'>(null)
  const leaveGuard = useRef<LeaveGuard | null>(null)

  useEffect(() => {
    void Promise.all([window.api.getSettings(), window.api.popoutInfo()]).then(async ([s, r]) => {
      setSettings(s)
      setRec(r)
      if (!r) return setFile('gone')
      const level = await window.api.listFolder(r.path.replace(/[\\/][^\\/]*$/, '')).catch(() => null)
      setFile(level?.files.find((f) => f.path.toLowerCase() === r.path.toLowerCase()) ?? 'gone')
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
  // Back to tabs asks about unsaved work first: the tab opens the saved file.
  const dock = () => {
    const go = () => void window.api.popoutDock()
    if (!leaveGuard.current?.(go)) go()
  }

  return (
    <div className="app">
      <TopBar
        kind="file"
        title={file === 'gone' ? 'File not found' : `${file.name}${rec.notes ? ' (notes)' : ''}`}
        back={{ label: 'Back to tabs', onClick: dock }}
        stat={
          <button className={`btn btn-small${rec.pinned ? ' btn-selected' : ''}`} onClick={() => setPinned(!rec.pinned)} title={rec.pinned ? 'Stays on top of every other window. Click to let it go behind.' : 'Keep this window on top of every other window'} aria-pressed={rec.pinned}>
            {rec.pinned ? 'Pinned on top' : 'Pin on top'}
          </button>
        }
      />
      <div className="app-body">
        {file === 'gone' ? (
          <div className="empty-back">
            <p className="helper">This file is no longer in your folders.</p>
          </div>
        ) : (
          <Viewer file={file} notes={rec.notes} leaveGuard={leaveGuard} pdfSidebar={settings.pdfSidebar} onPdfSidebarChange={(pdfSidebar) => void save({ pdfSidebar })} fillGrows={settings.fillGrows} onFillGrowsChange={(fillGrows) => void save({ fillGrows })} ownerName={settings.ownerName} onOwnerName={(ownerName) => save({ ownerName })} resume={{ startAt: rec.at, onPosition: (at) => void window.api.popoutPlace(at) }} />
        )}
      </div>
    </div>
  )
}
