import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import type { ResetFolders } from '../../shared/types'

const WORD = 'RESET'

const FOLDERS: { key: keyof ResetFolders; name: string; holds: string }[] = [
  { key: 'notes', name: 'My notes', holds: 'your marks, filled-in worksheets and answer sheets' },
  { key: 'notesIo', name: 'Import-export notes', holds: 'exported copies with their notes' },
  { key: 'settingsIo', name: 'Import-export settings', holds: 'plan, presets, key dates and theme files you exported' },
]

/** Says what a hard reset deletes, lets me tick which app folders go, and only does it after RESET is typed. The app then restarts as a new install. */
export function ResetDialog({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState('')
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [remove, setRemove] = useState<ResetFolders>({ notes: true, notesIo: true, settingsIo: false })
  const all = remove.notes && remove.notesIo && remove.settingsIo
  const ready = typed.trim() === WORD && !working

  async function reset() {
    if (!ready) return
    setWorking(true)
    setProblem(null)
    try {
      // The app restarts from here, so this only comes back when something went wrong.
      await window.api.hardReset(remove)
    } catch {
      setProblem('Couldn’t move a folder to the Recycle Bin: a file in it may be open in another program. Close it and try again. Your settings, calendar and key dates were not deleted.')
      setWorking(false)
    }
  }

  return (
    <Dialog title="Reset everything?" onClose={() => !working && onClose()}>
      <p className="helper">This deletes:</p>
      <ul className="reset-list">
        <li>your settings, themes and keyboard shortcuts</li>
        <li>your calendar: blocks, presets, topics, done marks and key dates</li>
      </ul>
      <p className="helper">And these folders in the Bandicroc Projector folder, as ticked (they go to the Recycle Bin, so you can still get them back from there):</p>
      <div className="reset-folders">
        {FOLDERS.map((f) => (
          <label key={f.key} className="check-row">
            <input type="checkbox" checked={remove[f.key]} disabled={working} onChange={(e) => setRemove({ ...remove, [f.key]: e.target.checked })} />
            <span>
              {f.name} <span className="muted">· {f.holds}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="helper">{all ? 'With all three ticked, the Bandicroc Projector folder goes too when nothing else is in it.' : 'Unticked folders stay as they are and the app uses them again after the restart.'}</p>
      <p className="helper">Your original files in the main folders are not touched. The app then starts again like a new install. To keep a copy first, use Plan file in Edit calendar, and Export… for goals and themes.</p>
      <form
        className="reset-confirm"
        onSubmit={(e) => {
          e.preventDefault()
          void reset()
        }}
      >
        <label className="lesson-field">
          <span className="field-label">Type {WORD} to confirm</span>
          <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoFocus spellCheck={false} autoComplete="off" disabled={working} />
        </label>
        {problem && (
          <p className="helper error" role="alert">
            {problem}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose} disabled={working}>
            Cancel
          </button>
          <button type="submit" className="btn btn-danger" disabled={!ready}>
            {working ? 'Resetting…' : 'Reset everything'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
