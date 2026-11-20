import { useState } from 'react'
import { BACKUP_PARTS, type BackupFile, type BackupPart } from '../../shared/backup'
import { Dialog } from '../components/Dialog'

const ALL = BACKUP_PARTS.map((p) => p.part)

/** One file with everything the app keeps: export it, or bring it in whole or part by part. The app restarts after. */
export function BackupDialog({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<BackupFile | null>(null)
  const [mode, setMode] = useState<'all' | 'pick'>('all')
  const [parts, setParts] = useState<BackupPart[]>(ALL)
  const [saved, setSaved] = useState<string | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const [working, setWorking] = useState(false)

  async function exportAll() {
    setProblem(null)
    setSaved(null)
    try {
      setSaved(await window.api.exportBackup())
    } catch {
      setProblem('Couldn’t save the file. Try another place.')
    }
  }

  async function pick() {
    setProblem(null)
    setSaved(null)
    const picked = await window.api.pickBackup()
    if (picked === 'unreadable') setProblem('That file isn’t a Bandicroc all-settings file. Nothing was changed.')
    else if (picked) {
      setFile(picked)
      setMode('all')
      setParts(ALL)
    }
  }

  async function apply() {
    if (!file) return
    setWorking(true)
    setProblem(null)
    try {
      // The app restarts from here, so this only comes back when something went wrong.
      await window.api.applyBackup(file, mode === 'all' ? ALL : parts)
    } catch {
      setProblem('Couldn’t bring the file in. Nothing was restarted; check the app and try again.')
      setWorking(false)
    }
  }

  const toggle = (part: BackupPart) => setParts(parts.includes(part) ? parts.filter((p) => p !== part) : [...parts, part])
  const chosen = mode === 'all' ? ALL : parts

  if (file) {
    return (
      <Dialog title="Bring in all settings?" onClose={() => !working && setFile(null)}>
        <p className="helper">
          What you bring in replaces what is here now, then the app restarts. This can’t be undone: to keep what’s here, cancel and export it first. Main folders that aren’t on this PC are left out. Your notes on files aren’t in the file.
        </p>
        <div className="segmented" role="group" aria-label="What to bring in">
          {(
            [
              ['all', 'Everything'],
              ['pick', 'Pick parts']
            ] as const
          ).map(([m, label]) => (
            <button key={m} type="button" className={mode === m ? 'active' : ''} aria-pressed={mode === m} onClick={() => setMode(m)} disabled={working}>
              {label}
            </button>
          ))}
        </div>
        {mode === 'pick' && (
          <div className="reset-folders">
            {BACKUP_PARTS.map((p) => (
              <label key={p.part} className="check-row">
                <input type="checkbox" checked={parts.includes(p.part)} disabled={working} onChange={() => toggle(p.part)} />
                <span>
                  {p.name} <span className="muted">· {p.holds}</span>
                </span>
              </label>
            ))}
          </div>
        )}
        {problem && (
          <p className="helper error" role="alert">
            {problem}
          </p>
        )}
        <div className="dialog-actions">
          <button className="btn" onClick={() => setFile(null)} disabled={working}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={() => void apply()} disabled={working || chosen.length === 0}>
            {working ? 'Bringing in…' : mode === 'all' ? 'Replace everything' : `Bring in ${chosen.length === 1 ? '1 part' : `${chosen.length} parts`}`}
          </button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog title="All settings" onClose={onClose}>
      <p className="helper">
        Export saves everything the app keeps as one file: appearance and your own themes, keyboard shortcuts, the whole calendar, goals, main folders with tile names and eyes, where the app folder is, your name and notifications. Import that file
        here or on another PC to get it all back, whole or part by part. Your notes on files aren’t in it; they stay in the app folder.
      </p>
      {saved && <p className="helper">Saved as {saved}.</p>}
      {problem && <p className="helper error">{problem}</p>}
      <div className="dialog-actions">
        <button className="btn" onClick={() => void pick()}>
          Import…
        </button>
        <button className="btn btn-primary" onClick={() => void exportAll()}>
          Export…
        </button>
      </div>
    </Dialog>
  )
}
