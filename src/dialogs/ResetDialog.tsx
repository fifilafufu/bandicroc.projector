import { useState } from 'react'
import { Dialog } from '../components/Dialog'

const WORD = 'RESET'

/** Says what a hard reset deletes, and only does it after RESET is typed. The app then restarts as a new install. */
export function ResetDialog({ onClose }: { onClose: () => void }) {
  const [typed, setTyped] = useState('')
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const ready = typed.trim() === WORD && !working

  async function reset() {
    if (!ready) return
    setWorking(true)
    setProblem(null)
    try {
      // The app restarts from here, so this only comes back when something went wrong.
      await window.api.hardReset()
    } catch {
      setProblem('Couldn’t move “My notes” to the Recycle Bin: a file in it may be open in another program. Close it and try again. Your settings, calendar and goals were not deleted.')
      setWorking(false)
    }
  }

  return (
    <Dialog title="Reset everything?" onClose={() => !working && onClose()}>
      <p className="helper">This deletes:</p>
      <ul className="reset-list">
        <li>your settings, themes and keyboard shortcuts</li>
        <li>your calendar: blocks, presets, topics, done marks and goals</li>
        <li>the “My notes” and “Import-export notes” folders with all your marks, filled-in worksheets and exported copies (they go to the Recycle Bin, so you can still get them back from there); “Import-export settings” stays</li>
      </ul>
      <p className="helper">Your original files in the main folder are not touched. The app then starts again like a new install. To keep a copy first, use Plan file in Edit calendar, and Export… for goals and themes.</p>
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
